import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://ktai1997.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function reply(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  if (req.headers.get("origin") !== "https://ktai1997.github.io") return reply({ error: "Origin not allowed" }, 403);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return reply({ error: "Server configuration is incomplete" }, 500);

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply({ error: "Authentication required" }, 401);

  const token = authorization.slice(7);
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return reply({ error: "Invalid session" }, 401);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: caller, error: callerError } = await admin
    .from("profiles").select("role,is_active").eq("id", authData.user.id).single();
  if (callerError || caller?.role !== "admin" || caller?.is_active === false) {
    return reply({ error: "Only active administrators can manage staff" }, 403);
  }

  let body: { userId?: string; active?: boolean; jobTitle?: string | null };
  try { body = await req.json(); }
  catch { return reply({ error: "Invalid request body" }, 400); }

  const userId = String(body.userId || "");
  const active = body.active;
  const hasJobTitle = Object.prototype.hasOwnProperty.call(body, "jobTitle");
  const allowedJobTitles = [
    "reservations_specialist", "ticketing_officer", "flight_operations_officer",
    "customer_support_specialist", "finance_officer", "sales_representative",
    "supervisor", "administration_officer"
  ];
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId) ||
      (typeof active !== "boolean" && !hasJobTitle)) {
    return reply({ error: "A valid user and an account action are required" }, 400);
  }
  if (hasJobTitle && body.jobTitle !== null && !allowedJobTitles.includes(String(body.jobTitle))) {
    return reply({ error: "Invalid staff job title" }, 400);
  }
  if (userId === authData.user.id) return reply({ error: "You cannot deactivate your own account" }, 400);

  const { data: target, error: targetError } = await admin
    .from("profiles").select("id,role,is_active").eq("id", userId).single();
  if (targetError || !target || !["admin", "agent"].includes(target.role)) {
    return reply({ error: "Staff account not found" }, 404);
  }
  if (hasJobTitle) {
    const { error: titleError } = await admin.from("profiles")
      .update({ job_title: body.jobTitle, updated_at: new Date().toISOString() })
      .eq("id", userId);
    if (titleError) return reply({ error: "Could not update staff job title: " + titleError.message }, 500);
    if (typeof active !== "boolean") return reply({ success: true, jobTitle: body.jobTitle });
  }
  if (target.is_active === active) return reply({ success: true, active });

  if (!active && target.role === "admin") {
    const { count, error: countError } = await admin
      .from("profiles").select("id", { count: "exact", head: true })
      .eq("role", "admin").eq("is_active", true);
    if (countError) return reply({ error: "Unable to verify administrator accounts" }, 500);
    if ((count || 0) <= 1) return reply({ error: "The last active administrator cannot be deactivated" }, 400);
  }

  if (!active) {
    const { error: profileError } = await admin.from("profiles")
      .update({ is_active: false, updated_at: new Date().toISOString() }).eq("id", userId);
    if (profileError) return reply({ error: "Could not deactivate staff profile" }, 500);

    const { error: banError } = await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
    if (banError) {
      await admin.from("profiles").update({ is_active: true, updated_at: new Date().toISOString() }).eq("id", userId);
      return reply({ error: "Profile was restored because authentication access could not be blocked: " + banError.message }, 500);
    }
  } else {
    const { error: unbanError } = await admin.auth.admin.updateUserById(userId, { ban_duration: "none" });
    if (unbanError) return reply({ error: "Could not restore authentication access: " + unbanError.message }, 500);
    const { error: profileError } = await admin.from("profiles")
      .update({ is_active: true, updated_at: new Date().toISOString() }).eq("id", userId);
    if (profileError) {
      await admin.auth.admin.updateUserById(userId, { ban_duration: "876000h" });
      return reply({ error: "Could not activate staff profile; authentication access was blocked again." }, 500);
    }
  }

  return reply({ success: true, active });
});
