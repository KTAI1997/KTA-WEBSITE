// Admin-only: lists registered accounts (customers and staff) including e-mail addresses.
// E-mails live in auth.users, which the browser can never read directly.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE_ORIGIN = Deno.env.get("SITE_ORIGIN") ?? "https://ktai1997.github.io";
const cors = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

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

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: caller, error: callerError } = await admin
    .from("profiles").select("role, is_active").eq("id", authData.user.id).single();
  if (callerError || caller?.role !== "admin" || caller?.is_active === false) {
    return reply({ error: "Only administrators can view accounts" }, 403);
  }

  const [{ data: users, error: usersError }, { data: profiles, error: profilesError }] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("profiles").select("id, first_name, last_name, phone, role, is_active"),
  ]);
  if (usersError || profilesError) {
    console.error("list-accounts failed:", usersError?.message, profilesError?.message);
    return reply({ error: "Could not load accounts" }, 500);
  }

  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
  const accounts = (users?.users ?? []).map((u) => {
    const p = byId.get(u.id);
    return {
      id: u.id,
      email: u.email ?? "",
      firstName: p?.first_name ?? "",
      lastName: p?.last_name ?? "",
      phone: p?.phone ?? "",
      role: p?.role ?? "customer",
      isActive: p?.is_active !== false,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at,
      confirmed: Boolean(u.email_confirmed_at || u.confirmed_at),
    };
  }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return reply({ accounts, truncated: (users?.users?.length ?? 0) >= 1000 });
});
