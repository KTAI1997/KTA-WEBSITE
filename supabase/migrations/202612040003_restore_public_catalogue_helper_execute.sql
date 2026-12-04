-- Restore the minimum EXECUTE grants required by public flight-catalogue RLS policies.
-- Both helpers return only a boolean and evaluate auth.uid(); anonymous callers
-- receive false because auth.uid() is null. This does not grant admin or staff access.
grant execute on function public.is_kta_admin() to anon, authenticated;
grant execute on function public.is_kta_flight_operations() to anon, authenticated;
