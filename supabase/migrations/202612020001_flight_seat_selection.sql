-- Seat selection for each dated flight instance (standard 3-3 economy layout).
create table if not exists public.flight_seat_assignments (
  id uuid primary key default gen_random_uuid(),
  flight_instance_id uuid not null references public.flight_instances(id) on delete restrict,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  passenger_index integer not null check (passenger_index >= 0),
  seat_number text not null check (seat_number ~ '^[1-9][0-9]{0,1}[A-F]$'),
  status text not null default 'reserved' check (status in ('reserved','sold')),
  created_at timestamptz not null default now(),
  unique (flight_instance_id, seat_number),
  unique (booking_id, passenger_index)
);

create index if not exists flight_seat_assignments_booking_idx
  on public.flight_seat_assignments (booking_id);
create index if not exists flight_seat_assignments_instance_status_idx
  on public.flight_seat_assignments (flight_instance_id, status, created_at);

alter table public.flight_seat_assignments enable row level security;
drop policy if exists "flight_seats_read_occupied" on public.flight_seat_assignments;
drop policy if exists "flight_seats_read_occupied_public" on public.flight_seat_assignments;
drop policy if exists "flight_seats_read_occupied_staff" on public.flight_seat_assignments;
create policy "flight_seats_read_occupied_public"
  on public.flight_seat_assignments for select to anon
  using (status = 'sold' or (status = 'reserved' and created_at > now() - interval '20 minutes'));
create policy "flight_seats_read_occupied_staff"
  on public.flight_seat_assignments for select to authenticated
  using (
    status = 'sold'
    or (status = 'reserved' and created_at > now() - interval '20 minutes')
    or (select public.is_kta_admin())
    or (select public.is_kta_flight_operations())
  );

revoke all on public.flight_seat_assignments from anon, public, authenticated;
grant select (flight_instance_id, seat_number, status, created_at)
  on public.flight_seat_assignments to anon, authenticated;

-- Reserve the complete seat selection atomically for the authenticated booking owner.
-- Temporary reservations expire after 20 minutes; sold seats remain blocked.
create or replace function public.reserve_booking_seats(
  p_booking_id uuid,
  p_instance_id uuid,
  p_seats jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.bookings%rowtype;
  v_instance public.flight_instances%rowtype;
  v_required integer;
  v_count integer;
  v_item jsonb;
  v_passenger_index integer;
  v_seat_number text;
begin
  select * into v_booking
    from public.bookings
   where id = p_booking_id
     and user_id = (select auth.uid())
   for update;
  if not found then
    raise exception 'Booking not found or not owned by the current user';
  end if;
  if v_booking.status <> 'pending' then
    raise exception 'Only pending bookings can reserve seats';
  end if;

  select * into v_instance
    from public.flight_instances
   where id = p_instance_id
     and is_active = true
     and service_date = v_booking.depart_date
     and flight_id = v_booking.flight_snapshot->>'id'
   for update;
  if not found then
    raise exception 'The selected flight inventory is no longer available';
  end if;

  select count(*) into v_required
    from jsonb_array_elements(coalesce(v_booking.passenger_data, '[]'::jsonb)) p
   where coalesce(p->>'type', 'Adult') <> 'Infant';

  if jsonb_typeof(p_seats) <> 'array' then
    raise exception 'Seat selection must be an array';
  end if;
  select count(*) into v_count from jsonb_array_elements(p_seats);
  if v_count <> v_required then
    raise exception 'Please select one seat for each passenger except infants';
  end if;

  -- Release stale temporary holds before checking uniqueness.
  delete from public.flight_seat_assignments
   where flight_instance_id = p_instance_id
     and status = 'reserved'
     and created_at <= now() - interval '20 minutes';

  if exists (
    select 1
      from jsonb_array_elements(p_seats) x
     group by x->>'seatNumber'
    having count(*) > 1
  ) or exists (
    select 1
      from jsonb_array_elements(p_seats) x
     group by (x->>'passengerIndex')::integer
    having count(*) > 1
  ) then
    raise exception 'A passenger or seat has been selected more than once';
  end if;

  for v_item in select value from jsonb_array_elements(p_seats)
  loop
    v_passenger_index := (v_item->>'passengerIndex')::integer;
    v_seat_number := upper(trim(v_item->>'seatNumber'));

    if v_seat_number !~ '^[1-9][0-9]{0,1}[A-F]$' then
      raise exception 'Invalid seat number: %', v_seat_number;
    end if;
    if v_passenger_index < 0 or v_passenger_index >= jsonb_array_length(v_booking.passenger_data) then
      raise exception 'Invalid passenger selection';
    end if;
    if coalesce(v_booking.passenger_data->v_passenger_index->>'type', 'Adult') = 'Infant' then
      raise exception 'Infants travelling on a lap do not receive a seat';
    end if;

    insert into public.flight_seat_assignments (
      flight_instance_id, booking_id, passenger_index, seat_number, status
    ) values (
      p_instance_id, p_booking_id, v_passenger_index, v_seat_number, 'reserved'
    );
  end loop;
exception
  when unique_violation then
    raise exception 'One or more selected seats have just been taken. Please choose different seats.';
end;
$$;

revoke all on function public.reserve_booking_seats(uuid, uuid, jsonb) from public, anon;
grant execute on function public.reserve_booking_seats(uuid, uuid, jsonb) to authenticated;

-- Create the pending booking and reserve its seats in one database transaction.
create or replace function public.create_booking_with_seats(
  p_flight_snapshot jsonb,
  p_passenger_data jsonb,
  p_contact_email text,
  p_contact_phone text,
  p_depart_date date,
  p_total_usd numeric,
  p_seats jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking_id uuid;
  v_instance_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Please log in before creating a booking';
  end if;
  if jsonb_typeof(p_passenger_data) <> 'array' or jsonb_array_length(p_passenger_data) = 0 then
    raise exception 'Passenger details are required';
  end if;

  v_instance_id := nullif(p_flight_snapshot->>'inventoryInstanceId', '')::uuid;
  if v_instance_id is null then
    raise exception 'Flight inventory reference is missing';
  end if;

  insert into public.bookings (
    user_id, status, flight_snapshot, passenger_data,
    contact_email, contact_phone, depart_date, total_usd
  ) values (
    (select auth.uid()), 'pending', p_flight_snapshot, p_passenger_data,
    trim(p_contact_email), nullif(trim(coalesce(p_contact_phone,'')), ''),
    p_depart_date, p_total_usd
  ) returning id into v_booking_id;

  perform public.reserve_booking_seats(v_booking_id, v_instance_id, p_seats);
  return v_booking_id;
end;
$$;

revoke all on function public.create_booking_with_seats(jsonb,jsonb,text,text,date,numeric,jsonb) from public, anon;
grant execute on function public.create_booking_with_seats(jsonb,jsonb,text,text,date,numeric,jsonb) to authenticated;

-- Keep seat assignments when a booking is confirmed.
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
declare
  v_snapshot jsonb;
  v_flight_id text;
  v_depart_date date;
  v_seats integer;
  v_updated integer;
  v_assigned integer;
begin
  if not (select public.is_kta_booking_operator()) then
    raise exception 'Your job title does not have permission to confirm bookings or issue PNR details';
  end if;
  if coalesce(trim(p_pnr), '') = '' then
    raise exception 'PNR is required';
  end if;

  select flight_snapshot, depart_date,
         (select count(*) from jsonb_array_elements(passenger_data) p
           where coalesce(p->>'type', 'Adult') <> 'Infant')
    into v_snapshot, v_depart_date, v_seats
    from public.bookings
   where id = p_booking_id and status = 'pending'
   for update;
  if not found then
    raise exception 'Booking not found or not pending';
  end if;

  v_flight_id := v_snapshot->>'id';
  if v_flight_id is null or v_depart_date is null then
    raise exception 'Booking is missing its flight or departure date';
  end if;

  select count(*) into v_assigned
    from public.flight_seat_assignments
   where booking_id = p_booking_id;
  if v_assigned > 0 and (
    v_assigned <> v_seats
    or exists (
      select 1 from public.flight_seat_assignments
       where booking_id = p_booking_id
         and (status <> 'reserved' or created_at <= now() - interval '20 minutes')
    )
  ) then
    raise exception 'The seat reservation has expired or is incomplete. Please resolve seats before confirming.';
  end if;

  update public.flight_instances
     set seats_available = seats_available - v_seats,
         updated_at = now()
   where flight_id = v_flight_id
     and service_date = v_depart_date
     and is_active = true
     and seats_available >= v_seats;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    if not exists (
      select 1 from public.flight_instances
       where flight_id = v_flight_id and service_date = v_depart_date and is_active = true
    ) then
      raise exception 'No active flight inventory exists for this departure date';
    else
      raise exception 'Not enough seats available on this departure date (% needed)', v_seats;
    end if;
  end if;

  update public.flight_seat_assignments
     set status = 'sold'
   where booking_id = p_booking_id
     and status = 'reserved'
     and created_at > now() - interval '20 minutes';

  update public.bookings
     set status = 'confirmed',
         pnr = trim(p_pnr),
         ticket_no = nullif(trim(coalesce(p_ticket_no, '')), '')
   where id = p_booking_id;

  insert into public.audit_events (actor_id, event_type, details)
  values ((select auth.uid()), 'booking_confirmed',
    jsonb_build_object(
      'booking_id', p_booking_id,
      'flight_id', v_flight_id,
      'service_date', v_depart_date,
      'pnr', trim(p_pnr),
      'seats_taken', v_seats
    ));
end;
$$;

revoke all on function public.confirm_booking(uuid, text, text) from public, anon;
grant execute on function public.confirm_booking(uuid, text, text) to authenticated;
