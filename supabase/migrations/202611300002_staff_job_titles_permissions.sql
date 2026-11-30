-- Job titles and least-privilege access for K.T.A staff.
alter table public.profiles
  add column if not exists job_title text;

alter table public.profiles
  drop constraint if exists profiles_job_title_check;
alter table public.profiles
  add constraint profiles_job_title_check
  check (job_title is null or job_title in (
    'reservations_specialist',
    'ticketing_officer',
    'flight_operations_officer',
    'customer_support_specialist',
    'finance_officer',
    'sales_representative',
    'supervisor',
    'administration_officer'
  ));

create or replace function public.is_kta_booking_reader()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('admin','agent')
      and p.is_active = true
      and (p.role = 'admin' or p.job_title in (
        'reservations_specialist','ticketing_officer',
        'customer_support_specialist','sales_representative','supervisor'
      ))
  );
$$;

create or replace function public.is_kta_booking_operator()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and (p.role = 'admin' or (p.role = 'agent' and p.job_title in (
        'reservations_specialist','ticketing_officer'
      )))
  );
$$;

create or replace function public.is_kta_flight_operations()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','agent')
      and (p.role = 'admin' or p.job_title in (
        'flight_operations_officer','supervisor'
      ))
  );
$$;

-- Staff can read only their own profile; administrators can manage the team.
drop policy if exists "profiles_read_self_or_staff" on public.profiles;
create policy "profiles_read_self_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_kta_admin()));

-- Booking records are restricted to the roles that need the booking workspace.
drop policy if exists "bookings_read_owner_or_staff" on public.bookings;
create policy "bookings_read_owner_or_authorized_staff"
  on public.bookings for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_kta_booking_reader())
  );

-- Only administrators may create, edit, delete, import, or deactivate flights.
drop policy if exists "flights_public_read_active" on public.flights;
create policy "flights_public_read_active"
  on public.flights for select to anon, authenticated
  using (
    is_active
    or (select public.is_kta_admin())
    or (select public.is_kta_flight_operations())
  );

drop policy if exists "flights_staff_insert" on public.flights;
create policy "flights_admin_insert" on public.flights for insert to authenticated
  with check ((select public.is_kta_admin()));

drop policy if exists "flights_staff_update" on public.flights;
create policy "flights_admin_update" on public.flights for update to authenticated
  using ((select public.is_kta_admin()))
  with check ((select public.is_kta_admin()));

drop policy if exists "flights_staff_delete" on public.flights;
create policy "flights_admin_delete" on public.flights for delete to authenticated
  using ((select public.is_kta_admin()));

-- Booking confirmation and ticket assignment are limited to admins and ticketing/reservations staff.
create or replace function public.confirm_booking(
  p_booking_id uuid,
  p_pnr text,
  p_ticket_no text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_kta_booking_operator()) then
    raise exception 'Your job title does not have permission to confirm bookings or issue PNR details';
  end if;
  if coalesce(trim(p_pnr), '') = '' then
    raise exception 'PNR is required';
  end if;
  update public.bookings
     set status = 'confirmed',
         pnr = trim(p_pnr),
         ticket_no = nullif(trim(coalesce(p_ticket_no, '')), '')
   where id = p_booking_id
     and status = 'pending';
  if not found then
    raise exception 'Booking not found or not pending';
  end if;
  insert into public.audit_events (actor_id, event_type, details)
  values ((select auth.uid()), 'booking_confirmed',
    jsonb_build_object('booking_id', p_booking_id, 'pnr', trim(p_pnr)));
end;
$$;

revoke all on function public.is_kta_booking_reader() from public, anon;
revoke all on function public.is_kta_booking_operator() from public, anon;
revoke all on function public.is_kta_flight_operations() from public, anon;
grant execute on function public.is_kta_booking_reader() to authenticated;
grant execute on function public.is_kta_booking_operator() to authenticated;
grant execute on function public.is_kta_flight_operations() to authenticated;
revoke all on function public.confirm_booking(uuid, text, text) from public, anon;
grant execute on function public.confirm_booking(uuid, text, text) to authenticated;
