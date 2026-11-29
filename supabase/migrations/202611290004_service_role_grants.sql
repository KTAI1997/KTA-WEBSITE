-- Server-side functions (Edge Functions) use the service_role. Give it only what it needs.
grant usage on schema public to service_role;
grant select, insert, update on public.bookings to service_role;
grant select on public.flights to service_role;
grant select, update on public.profiles to service_role;
grant select, insert on public.audit_events to service_role;
grant usage, select on all sequences in schema public to service_role;
