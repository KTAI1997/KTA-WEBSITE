// Sends booking e-mails through Resend.
//  type "request"   : the booking owner triggers a notice to K.T.A staff (once per booking)
//  type "confirmed" : staff trigger the PNR / e-ticket e-mail to the customer (once per booking)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE_ORIGIN = Deno.env.get("SITE_ORIGIN") ?? "https://ktai1997.github.io";
const STAFF_EMAIL = Deno.env.get("STAFF_NOTIFY_EMAIL") ?? "service@ktair.net";
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? "K.T.A International <onboarding@resend.dev>";

const cors = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

async function sendEmail(to: string, subject: string, html: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("RESEND_API_KEY is not set");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}: ${await res.text()}`);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  if (req.headers.get("origin") !== SITE_ORIGIN) return reply({ error: "Origin not allowed" }, 403);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);
  const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(authorization.slice(7));
  if (authError || !authData.user) return reply({ error: "Invalid session" }, 401);

  let input: { type?: string; bookingId?: string };
  try { input = await req.json(); } catch { return reply({ error: "Invalid request body" }, 400); }
  const type = String(input.type || "");
  const bookingId = String(input.bookingId || "");
  if (!["request", "confirmed"].includes(type) || !/^[0-9a-f-]{36}$/i.test(bookingId)) {
    return reply({ error: "Invalid request" }, 400);
  }

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: booking, error: bookingError } = await admin.from("bookings").select("*").eq("id", bookingId).maybeSingle();
  if (bookingError || !booking) return reply({ error: "Booking not found" }, 404);

  const { data: caller } = await admin.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
  const isStaff = caller?.role === "admin" || caller?.role === "agent";

  const snap = booking.flight_snapshot || {};
  const pax = (Array.isArray(booking.passenger_data) ? booking.passenger_data : [])
    .map((p: { firstName?: string; lastName?: string }) => `${esc(p.firstName)} ${esc(p.lastName)}`).join(", ");
  const ref = String(booking.id).slice(0, 8).toUpperCase();
  const route = `${esc(snap.from)} → ${esc(snap.to)} (${esc(snap.flightNo)})`;

  try {
    if (type === "request") {
      if (booking.user_id !== authData.user.id) return reply({ error: "Booking not found" }, 404);
      if (booking.request_email_sent_at) return reply({ success: true, skipped: true });
      await sendEmail(STAFF_EMAIL, `New booking request ${ref}`, `
        <h2>New booking request ${ref}</h2>
        <p><strong>Route:</strong> ${route}<br>
        <strong>Departure date:</strong> ${esc(booking.depart_date || "-")}<br>
        <strong>Passengers:</strong> ${pax}<br>
        <strong>Contact:</strong> ${esc(booking.contact_email)} / ${esc(booking.contact_phone || "-")}<br>
        <strong>Total (USD):</strong> ${esc(booking.total_usd)}</p>
        <p>Open the Admin Panel → PNR Bookings to review.</p>`);
      await admin.from("bookings").update({ request_email_sent_at: new Date().toISOString() }).eq("id", bookingId);
    } else {
      if (!isStaff) return reply({ error: "Not allowed" }, 403);
      if (booking.status !== "confirmed") return reply({ error: "Booking is not confirmed" }, 409);
      if (booking.confirmed_email_sent_at) return reply({ success: true, skipped: true });
      await sendEmail(booking.contact_email, `Your booking is confirmed – PNR ${esc(booking.pnr)}`, `
        <h2>Your booking is confirmed</h2>
        <p><strong>PNR:</strong> ${esc(booking.pnr)}<br>
        ${booking.ticket_no ? `<strong>E-ticket:</strong> ${esc(booking.ticket_no)}<br>` : ""}
        <strong>Route:</strong> ${route}<br>
        <strong>Departure date:</strong> ${esc(booking.depart_date || "-")}<br>
        <strong>Passengers:</strong> ${pax}<br>
        <strong>Reference:</strong> ${ref}</p>
        <p>Thank you for choosing K.T.A International. Questions? +972 3 510 05 99 or service@ktair.net.</p>`);
      await admin.from("bookings").update({ confirmed_email_sent_at: new Date().toISOString() }).eq("id", bookingId);
    }
  } catch (err) {
    console.error("Email failed:", (err as Error).message);
    return reply({ error: "Email could not be sent" }, 502);
  }
  return reply({ success: true });
});
