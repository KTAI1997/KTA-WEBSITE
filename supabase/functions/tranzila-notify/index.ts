// Receives Tranzila's server-to-server payment notification.
// It NEVER confirms a booking. It marks payment verified only when Tranzila reports
// approval, the terminal matches, and the amount, currency and transaction reference match.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TERMINAL = Deno.env.get("TRANZILA_TERMINAL") ?? "tranz";
const CURRENCY_NAME: Record<string, string> = { "1": "ILS", "2": "USD", "978": "EUR", USD: "USD", EUR: "EUR" };

Deno.serve(async (req: Request) => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  const fields = new Map<string, string>();
  new URL(req.url).searchParams.forEach((v, k) => fields.set(k.toLowerCase(), v));
  if (req.method === "POST") {
    const text = await req.text();
    try {
      new URLSearchParams(text).forEach((v, k) => fields.set(k.toLowerCase(), v));
    } catch { /* ignore */ }
  }
  const get = (k: string) => (fields.get(k) ?? "").trim();

  const bookingId = get("pdesc");
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) return new Response("ok");

  const { data: booking } = await admin.from("bookings").select("*").eq("id", bookingId).maybeSingle();
  if (!booking || !booking.payment_started_at) return new Response("ok");

  const approved = get("response") === "000";
  const reportedSum = Number(get("sum"));
  const reportedCurrency = CURRENCY_NAME[get("currency")] ?? get("currency");
  const supplierOk = get("supplier") === TERMINAL;
  const amountOk = reportedSum === Number(booking.payment_amount) && reportedCurrency === booking.payment_currency;
  const ref = get("index") || get("transaction_id") || get("confirmationcode");
  const transactionRefOk = Boolean(ref);

  const notes: string[] = [];
  if (!approved) notes.push(`Declined (Response ${get("response") || "?"})`);
  if (!supplierOk) notes.push("Missing or unexpected terminal");
  if (!transactionRefOk) notes.push("Missing Tranzila transaction reference");
  if (approved && !amountOk) notes.push(`Amount mismatch: reported ${get("sum")} ${reportedCurrency}, expected ${booking.payment_amount} ${booking.payment_currency}`);

  const verified = approved && amountOk && supplierOk && transactionRefOk;
  const reportedAt = new Date().toISOString();
  await admin.from("bookings").update({
    payment_method: "card",
    payment_status: verified ? "verified" : approved ? "pending" : "rejected",
    payment_verified_at: verified ? reportedAt : null,
    payment_verified_by: verified ? "tranzila-notify" : null,
    payment_full_amount: verified,
    payment_reported_at: approved ? reportedAt : null,
    payment_ref: ref || null,
    payment_note: notes.length ? notes.join("; ") : "Approved, amount matches",
  }).eq("id", bookingId).eq("status", "pending");

  await admin.from("audit_events").insert({
    event_type: "tranzila_notify",
    details: { booking_id: bookingId, approved, amountOk, supplierOk, ref },
  });
  return new Response("ok");
});
