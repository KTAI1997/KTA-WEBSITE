-- Manual cash / bank transfer payment verification and unified confirmation guard.
alter table public.bookings
  add column if not exists payment_method text not null default 'unknown',
  add column if not exists payment_status text not null default 'pending',
  add column if not exists payment_verified_at timestamptz,
  add column if not exists payment_verified_by text,
  add column if not exists payment_full_amount boolean not null default false;

alter table public.bookings drop constraint if exists bookings_payment_method_check;
alter table public.bookings add constraint bookings_payment_method_check
  check (payment_method in ('unknown','card','cash','bank_transfer'));
alter table public.bookings drop constraint if exists bookings_payment_status_check;
alter table public.bookings add constraint bookings_payment_status_check
  check (payment_status in ('pending','verified','rejected'));
alter table public.bookings drop constraint if exists bookings_payment_currency_check;
alter table public.bookings add constraint bookings_payment_currency_check
  check (payment_currency is null or payment_currency in ('USD','EUR','ILS'));

update public.bookings
   set payment_method = 'card',
       payment_status = case when payment_note = 'Approved, amount matches' and payment_reported_at is not null then 'verified' else 'pending' end,
       payment_verified_at = case when payment_note = 'Approved, amount matches' and payment_reported_at is not null then payment_reported_at else null end,
       payment_verified_by = case when payment_note = 'Approved, amount matches' and payment_reported_at is not null then 'tranzila-notify' else null end,
       payment_full_amount = (payment_note = 'Approved, amount matches' and payment_reported_at is not null)
 where payment_started_at is not null;

update public.bookings
   set payment_status = 'pending', payment_verified_at = null, payment_verified_by = null, payment_full_amount = false
 where payment_method = 'unknown';

create table if not exists public.booking_payment_verifications (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  payment_method text not null check (payment_method in ('cash','bank_transfer')),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null check (currency in ('USD','EUR','ILS')),
  reference text,
  note text,
  verified_by text not null,
  verified_at timestamptz not null default now()
);
create index if not exists booking_payment_verifications_booking_id_idx
  on public.booking_payment_verifications(booking_id, verified_at desc);
alter table public.booking_payment_verifications enable row level security;
revoke all on public.booking_payment_verifications from anon, authenticated;
grant select, insert on public.booking_payment_verifications to service_role;

create or replace function public.verify_booking_payment(
  p_booking_id uuid, p_payment_method text, p_amount numeric, p_currency text,
  p_reference text, p_note text, p_verified_by text, p_full_payment boolean
) returns void
language plpgsql security definer set search_path = ''
as $function$
declare v_status text;
begin
  if p_payment_method not in ('cash','bank_transfer') then raise exception 'Manual verification is only available for cash or bank transfer.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Received amount must be greater than zero.'; end if;
  if coalesce(length(trim(p_currency)), 0) < 3 or upper(trim(p_currency)) not in ('USD','EUR','ILS') then raise exception 'Currency must be USD, EUR or ILS.'; end if;
  if p_full_payment is not true then raise exception 'Full payment must be received before verification.'; end if;
  if coalesce(trim(p_verified_by), '') = '' then raise exception 'Verifier identity is required.'; end if;
  select status into v_status from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'Booking not found.'; end if;
  if v_status <> 'pending' then raise exception 'Only pending bookings can have payment verified.'; end if;
  update public.bookings set
    payment_method = p_payment_method, payment_status = 'verified', payment_amount = p_amount,
    payment_currency = upper(trim(p_currency)), payment_ref = nullif(trim(coalesce(p_reference, '')), ''),
    payment_note = nullif(trim(coalesce(p_note, '')), ''), payment_full_amount = true,
    payment_verified_at = now(), payment_verified_by = p_verified_by, payment_reported_at = now()
  where id = p_booking_id;
  insert into public.booking_payment_verifications
    (booking_id, payment_method, amount, currency, reference, note, verified_by)
  values (p_booking_id, p_payment_method, p_amount, upper(trim(p_currency)),
    nullif(trim(coalesce(p_reference, '')), ''), nullif(trim(coalesce(p_note, '')), ''), p_verified_by);
end;
$function$;
revoke all on function public.verify_booking_payment(uuid,text,numeric,text,text,text,text,boolean) from public, anon, authenticated;
grant execute on function public.verify_booking_payment(uuid,text,numeric,text,text,text,text,boolean) to service_role;

create or replace function public.confirm_booking(p_booking_id uuid, p_pnr text, p_ticket_no text)
returns void language plpgsql security definer set search_path = ''
as $function$
declare
  v_snapshot jsonb; v_return_snapshot jsonb; v_flight_id text; v_return_flight_id text;
  v_depart_date date; v_return_date date; v_seats integer; v_updated integer;
  v_assigned integer; v_primary_instance uuid; v_return_instance uuid;
begin
  if not (select public.is_kta_booking_operator()) then raise exception 'Your job title does not have permission to confirm bookings or issue PNR details'; end if;
  if coalesce(trim(p_pnr), '') = '' then raise exception 'PNR is required'; end if;
  select flight_snapshot, return_flight_snapshot, depart_date, return_date,
    (select count(*) from jsonb_array_elements(passenger_data) p where coalesce(p->>'type', 'Adult') <> 'Infant')
    into v_snapshot, v_return_snapshot, v_depart_date, v_return_date, v_seats
    from public.bookings where id = p_booking_id and status = 'pending' for update;
  if not found then raise exception 'Booking not found or not pending'; end if;
  if not exists (select 1 from public.bookings where id = p_booking_id and payment_status = 'verified'
    and payment_method in ('card','cash','bank_transfer') and payment_verified_at is not null and payment_full_amount is true)
  then raise exception 'Full payment has not been verified. Do not confirm this booking.'; end if;
  v_flight_id := v_snapshot->>'id';
  if v_flight_id is null or v_depart_date is null then raise exception 'Booking is missing its outbound flight or departure date'; end if;
  select id into v_primary_instance from public.flight_instances
   where flight_id = v_flight_id and service_date = v_depart_date and is_active = true for update;
  if v_primary_instance is null then raise exception 'No active outbound flight inventory exists for this departure date'; end if;
  select count(*) into v_assigned from public.flight_seat_assignments
   where booking_id = p_booking_id and flight_instance_id = v_primary_instance;
  if v_assigned > 0 and (v_assigned <> v_seats or exists (
    select 1 from public.flight_seat_assignments where booking_id = p_booking_id and flight_instance_id = v_primary_instance
      and (status <> 'reserved' or created_at <= now() - interval '20 minutes')
  )) then raise exception 'Outbound seat reservation has expired or is incomplete. Please resolve seats before confirming.'; end if;
  update public.flight_instances set seats_available = seats_available - v_seats, updated_at = now()
   where id = v_primary_instance and seats_available >= v_seats;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then raise exception 'Not enough outbound seats available on this departure date (% needed)', v_seats; end if;
  v_return_flight_id := v_return_snapshot->>'id';
  if v_return_flight_id is not null then
    if v_return_date is null or v_return_date <= v_depart_date then raise exception 'Return booking is missing a valid return date'; end if;
    select id into v_return_instance from public.flight_instances
     where flight_id = v_return_flight_id and service_date = v_return_date and is_active = true for update;
    if v_return_instance is null then raise exception 'No active return flight inventory exists for this date'; end if;
    select count(*) into v_assigned from public.flight_seat_assignments where booking_id = p_booking_id and flight_instance_id = v_return_instance;
    if v_assigned <> v_seats or exists (
      select 1 from public.flight_seat_assignments where booking_id = p_booking_id and flight_instance_id = v_return_instance
        and (status <> 'reserved' or created_at <= now() - interval '20 minutes')
    ) then raise exception 'Return seat reservation has expired or is incomplete. Please resolve seats before confirming.'; end if;
    update public.flight_instances set seats_available = seats_available - v_seats, updated_at = now()
     where id = v_return_instance and seats_available >= v_seats;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then raise exception 'Not enough return seats available on this departure date (% needed)', v_seats; end if;
  end if;
  update public.flight_seat_assignments set status = 'sold'
   where booking_id = p_booking_id and status = 'reserved' and created_at > now() - interval '20 minutes';
  update public.bookings set status = 'confirmed', pnr = trim(p_pnr),
    ticket_no = nullif(trim(coalesce(p_ticket_no, '')), '') where id = p_booking_id;
  insert into public.audit_events (actor_id, event_type, details)
  values ((select auth.uid()), 'booking_confirmed', jsonb_build_object('booking_id', p_booking_id,
    'flight_id', v_flight_id, 'service_date', v_depart_date, 'return_flight_id', v_return_flight_id,
    'return_date', v_return_date, 'pnr', trim(p_pnr), 'seats_taken_per_leg', v_seats));
end;
$function$;
revoke all on function public.confirm_booking(uuid,text,text) from public, anon, authenticated;
grant execute on function public.confirm_booking(uuid,text,text) to service_role;
notify pgrst, 'reload schema';
