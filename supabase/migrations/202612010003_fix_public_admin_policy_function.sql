-- Allow anonymous flight-catalogue RLS policies to evaluate admin checks.
-- is_kta_admin() is SECURITY DEFINER and returns false when auth.uid() is null.
-- Granting EXECUTE does not grant anonymous users admin privileges.
grant execute on function public.is_kta_admin() to anon, authenticated;
