// Daily insurance expiry reminders. Invoked by Supabase Cron using the service-role JWT.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (v: unknown) => String(v ?? "—").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
function dayDifference(dateValue: string, todayValue: string) {
  const [y1,m1,d1] = dateValue.slice(0,10).split("-").map(Number);
  const [y2,m2,d2] = todayValue.split("-").map(Number);
  return Math.round((Date.UTC(y1,m1-1,d1) - Date.UTC(y2,m2-1,d2)) / 86400000);
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const authorization = req.headers.get("Authorization") || "";
  if (!serviceKey || authorization !== `Bearer ${serviceKey}`) return json({ error: "Unauthorized" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const resendKey = Deno.env.get("RESEND_API_KEY") || "";
  const emailFrom = Deno.env.get("EMAIL_FROM") || "K.T.A International <onboarding@resend.dev>";
  if (!resendKey) return json({ error: "RESEND_API_KEY is not configured" }, 500);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: settings, error: settingsError } = await admin.from("insurance_settings").select("*").eq("id",1).maybeSingle();
  if (settingsError) return json({ error: settingsError.message }, 500);
  if (!settings?.notification_email) return json({ success: true, skipped: "No reminder recipient configured", sent: 0 });
  const timezone = "Asia/Jerusalem";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const days = Array.isArray(settings.reminder_days) ? settings.reminder_days.map(Number) : [30,15,7,1,0];
  const { data: policies, error: policiesError } = await admin.from("insurance_policies").select("*").eq("status","active");
  if (policiesError) return json({ error: policiesError.message }, 500);
  let sent = 0, skipped = 0;
  const failures: string[] = [];
  for (const policy of policies || []) {
    const remaining = dayDifference(policy.end_date, today);
    if (!days.includes(remaining)) continue;
    const { data: prior, error: logReadError } = await admin.from("insurance_reminder_logs").select("id").eq("policy_id",policy.id).eq("policy_end_date",policy.end_date).eq("days_before_expiry",remaining).maybeSingle();
    if (logReadError) { failures.push(`${policy.id}: ${logReadError.message}`); continue; }
    if (prior) { skipped++; continue; }
    const subject = remaining === 0 ? `Insurance policy expires today: ${policy.policy_name}` : `Insurance policy expiry in ${remaining} days: ${policy.policy_name}`;
    const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#14283d"><h2 style="color:#0b4774">K.T.A Insurance Reminder</h2><p>This is an automatic reminder for a company insurance policy.</p><table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%"><tr><td><b>Policy</b></td><td>${esc(policy.policy_name)}</td></tr><tr><td><b>Type</b></td><td>${policy.insurance_type === "vehicle" ? "Vehicle" : "Office"}</td></tr><tr><td><b>Insurer</b></td><td>${esc(policy.insurer_name)}</td></tr><tr><td><b>Policy number</b></td><td>${esc(policy.policy_number)}</td></tr><tr><td><b>Insured item</b></td><td>${esc(policy.insured_item)}</td></tr><tr><td><b>Expiry date</b></td><td>${esc(policy.end_date)}</td></tr><tr><td><b>Time remaining</b></td><td>${remaining === 0 ? "Expires today" : remaining + " days"}</td></tr><tr><td><b>Premium</b></td><td>${esc(policy.currency)} ${esc(policy.premium_amount)}</td></tr></table><p>Please contact the insurer or broker to arrange renewal before coverage expires.</p></div>`;
    try {
      const response = await fetch("https://api.resend.com/emails", { method:"POST", headers:{ Authorization:`Bearer ${resendKey}`, "Content-Type":"application/json" }, body:JSON.stringify({ from:emailFrom, to:[settings.notification_email], subject, html }) });
      if (!response.ok) throw new Error(`Resend ${response.status}: ${await response.text()}`);
      const { error: logError } = await admin.from("insurance_reminder_logs").insert({ policy_id:policy.id, policy_end_date:policy.end_date, days_before_expiry:remaining, recipient_email:settings.notification_email });
      if (logError) throw logError;
      sent++;
    } catch (error) { failures.push(`${policy.policy_name}: ${(error as Error).message}`); }
  }
  return json({ success: failures.length === 0, sent, skipped, failures });
});
