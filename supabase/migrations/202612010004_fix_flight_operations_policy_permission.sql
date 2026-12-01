-- Permit public flight-catalogue policies to evaluate the staff-role helper.
-- This only grants permission to call the boolean helper; it does not grant
-- Flight Operations access or expose staff data to anonymous users.
grant execute on function public.is_kta_flight_operations() to anon, authenticated;
