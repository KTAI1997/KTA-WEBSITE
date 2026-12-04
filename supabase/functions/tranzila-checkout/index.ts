// Creates the Tranzila payment-page URL for a customer's own pending booking.
// The amount is ALWAYS computed here from the database, never taken from the browser.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE_ORIGIN = Deno.env.get("SITE_ORIGIN") ?? "https://ktai1997.github.io";
const SITE_URL = Deno.env.get("SITE_URL") ?? "https://ktai1997.github.io/KTA-WEBSITE/";
const TERMINAL = Deno.env.get("TRANZILA_TERMINAL") ?? "tranz";
const USE_HANDSHAKE = (Deno.env.get("TRANZILA_HANDSHAKE") ?? "on") === "on";
const EUR_RATE = 0.92; // keep equal to EUR_RATE in assets/js/config.js
const CURRENCY_CODE: Record<string, string> = { USD: "2", EUR: "978" };

const cors = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

// Tranzila V2 auth: HMAC-SHA256(message = app key, key = secret + time + nonce), hex encoded.
async function tranzilaHeaders(appKey: string, secret: string) {
  const time = Math.floor(Date.now() / 1000).toString();
  const nonce = hex(crypto.getRandomValues(new Uint8Array(40)).buffer); // 80 hex chars
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret + time + nonce),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(appKey));
  return {
    "X-tranzila-api-app-key": appKey,
    "X-tranzila-api-request-time": time,
    "X-tranzila-api-nonce": nonce,
    "X-tranzila-api-access-token": hex(sig),
    "Content-Type": "application/json",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  if (req.headers.get("origin") !== SITE_ORIGIN) return reply({ error: "Origin not allowed" }, 403);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const appKey = Deno.env.get("TRANZILA_APP_KEY");
  const secret = Deno.env.get("TRANZILA_APP_SECRET");
  if (!url || !anon || !service) return reply({ error: "Server configuration is incomplete" }, 500);
  if (USE_HANDSHAKE && (!appKey || !secret)) return reply({ error: "Payment is not configured yet" }, 503);

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);
  const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(authorization.slice(7));
  if (authError || !authData.user) return reply({ error: "Invalid session" }, 401);

  let input: { bookingId?: string; currency?: string; promo?: string };
  try { input = await req.json(); } catch { return reply({ error: "Invalid request body" }, 400); }
  const currency = String(input.currency || "USD").toUpperCase();
  if (!(currency in CURRENCY_CODE)) return reply({ error: "Unsupported currency" }, 400);
  const bookingId = String(input.bookingId || "");
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) return reply({ error: "Invalid booking" }, 400);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: booking, error: bookingError } = await admin.from("bookings").select("*").eq("id", bookingId).maybeSingle();
  if (bookingError) {
    console.error("Booking lookup failed:", bookingError.code, bookingError.message);
    return reply({ error: "Server could not read the booking (check function logs)" }, 500);
  }
  if (!booking) {
    console.error("Booking not found for id", bookingId);
    return reply({ error: "Booking not found" }, 404);
  }
  if (booking.user_id !== authData.user.id) {
    console.error("Booking belongs to another user", bookingId);
    return reply({ error: "Booking not found" }, 404);
  }
  if (booking.status !== "pending") return reply({ error: "This booking is not awaiting payment" }, 409);

  const snap = booking.flight_snapshot || {};
  const { data: flight, error: flightError } = await admin.from("flights").select("price_usd, is_active").eq("id", snap.id).maybeSingle();
  if (flightError) console.error("Flight lookup failed:", flightError.code, flightError.message);
  if (!flight || !flight.is_active) return reply({ error: "This flight is no longer available" }, 409);

  // Same pricing rules as the website: 14% taxes, optional Vista Mare transfer, KTA10 promo.
  // Vista Mare room rates are currently 0 online (priced on vistamarecyprus.com).
  const pax: { type?: string }[] = Array.isArray(booking.passenger_data) ? booking.passenger_data : [];
  const adults = pax.filter((p) => p.type === "Adult").length;
  const kids = pax.filter((p) => p.type === "Child").length;
  const infants = pax.filter((p) => p.type === "Infant").length;
  const paxCount = Math.max(1, adults + kids + Math.ceil(infants * 0.2));
  const base = Number(flight.price_usd) * paxCount;
  const taxes = Math.round(base * 0.14);
  const transfer = snap.vistaStay && snap.vistaStay.transfer ? 45 : 0;
  const subtotal = base + taxes + transfer;
  const discount = String(input.promo || "").trim().toUpperCase() === "KTA10" ? Math.round(subtotal * 0.1) : 0;
  const totalUSD = Math.max(0, subtotal - discount);
  const sum = currency === "EUR" ? Math.round(totalUSD * EUR_RATE) : totalUSD;
  if (!(sum > 0)) return reply({ error: "Invalid amount" }, 400);
  const sumText = sum.toFixed(2);

  let thtk = "";
  if (USE_HANDSHAKE) {
    const res = await fetch("https://api.tranzila.com/v2/handshake/create", {
      method: "POST",
      headers: await tranzilaHeaders(appKey!, secret!),
      body: JSON.stringify({ terminal_name: TERMINAL, sum: sumText }),
    });
    const hs = await res.json().catch(() => ({}));
    if (!res.ok || Number(hs.error_code ?? 0) !== 0 || !hs.thtk) {
      console.error("Handshake failed", res.status, JSON.stringify(hs));
      return reply({ error: "Payment could not be started. Please try again." }, 502);
    }
    thtk = String(hs.thtk);
  }

  const { error: updateError } = await admin.from("bookings").update({
    payment_method: "card",
    payment_status: "pending",
    payment_verified_at: null,
    payment_verified_by: null,
    payment_full_amount: false,
    payment_currency: currency,
    payment_amount: sum,
    payment_started_at: new Date().toISOString(),
    payment_reported_at: null,
    payment_ref: null,
    payment_note: null,
  }).eq("id", bookingId);
  if (updateError) return reply({ error: "Could not prepare payment" }, 500);

  const params = new URLSearchParams({
    sum: sumText,
    currency: CURRENCY_CODE[currency],
    tranmode: "A",
    cred_type: "1",
    pdesc: bookingId,
    email: booking.contact_email || "",
    phone: booking.contact_phone || "",
    contact: [pax[0]?.firstName, pax[0]?.lastName].filter(Boolean).join(" "),
    success_url_address: `${SITE_URL}?payment=success`,
    fail_url_address: `${SITE_URL}?payment=failed`,
    notify_url_address: `${url}/functions/v1/tranzila-notify`,
  });
  if (thtk) params.set("thtk", thtk);

  return reply({
    iframeUrl: `https://directng.tranzila.com/${TERMINAL}/iframenew.php?${params.toString()}`,
    sum: sumText,
    currency,
  });
});
