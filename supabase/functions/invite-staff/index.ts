import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://ktai1997.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function response(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ error: "Method not allowed" }, 405);

  const origin = req.headers.get("origin");
  if (origin !== "https://ktai1997.github.io") return response({ error: "Origin not allowed" }, 403);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response({ error: "Server configuration is incomplete" }, 500);
  }

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return response({ error: "Authentication required" }, 401);

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const token = authorization.slice(7);
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return response({ error: "Invalid session" }, 401);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: callerProfile, error: callerError } = await adminClient
    .from("profiles").select("role,is_active").eq("id", authData.user.id).single();
  if (callerError || callerProfile?.role !== "admin" || callerProfile?.is_active === false) {
    return response({ error: "Only administrators can invite staff" }, 403);
  }

  let input: { email?: string; firstName?: string; lastName?: string; role?: string; jobTitle?: string };
  try {
    input = await req.json();
  } catch {
    return response({ error: "Invalid request body" }, 400);
  }

  const email = String(input.email || "").trim().toLowerCase();
  const firstName = String(input.firstName || "").trim();
  const lastName = String(input.lastName || "").trim();
  const role = String(input.role || "agent");
  const jobTitle = String(input.jobTitle || "");
  const allowedJobTitles = [
    "reservations_specialist", "ticketing_officer", "flight_operations_officer",
    "customer_support_specialist", "finance_officer", "sales_representative",
    "supervisor", "administration_officer"
  ];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return response({ error: "Enter a valid email address" }, 400);
  }
  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80) {
    return response({ error: "First and last name are required" }, 400);
  }
  if (!["agent", "admin"].includes(role)) return response({ error: "Invalid staff role" }, 400);
  if (role === "agent" && !allowedJobTitles.includes(jobTitle)) return response({ error: "Select a valid staff job title" }, 400);
  if (role === "admin" && jobTitle && !allowedJobTitles.includes(jobTitle)) return response({ error: "Invalid job title" }, 400);

  const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    data: { first_name: firstName, last_name: lastName },
    redirectTo: "https://ktai1997.github.io/KTA-WEBSITE/"
  });
  if (inviteError || !inviteData.user) {
    return response({ error: inviteError?.message || "Unable to send invitation" }, 400);
  }

  const { error: profileError } = await adminClient
    .from("profiles")
    .update({ first_name: firstName, last_name: lastName, role, job_title: jobTitle || null, updated_at: new Date().toISOString() })
    .eq("id", inviteData.user.id);
  if (profileError) {
    return response({ error: "Invitation was created, but staff role assignment failed. Contact the administrator." }, 500);
  }

  return response({ success: true, email, role });
});
