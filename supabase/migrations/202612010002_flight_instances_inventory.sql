-- Per-service-date seat inventory.
-- A catalogue flight can operate on many dates; each date gets independent capacity.

create table if not exists public.flight_instances (
  id uuid primary key default gen_random_uuid(),
  flight_id text not null references public.flights(id) on delete restrict,
  service_date date not null,
  seats_total integer not null check (seats_total >= 0),
  seats_available integer not null check (seats_available >= 0 and seats_available <= seats_total),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (flight_id, service_date)
);

create index if not exists flight_instances_date_active_idx
  on public.flight_instances (service_date, is_active);

create index if not exists flight_instances_flight_date_idx
  on public.flight_instances (flight_id, service_date);

alter table public.flight_instances enable row level security;

drop policy if exists "flight_instances_public_read_available" on public.flight_instances;
create policy "flight_instances_public_read_available"
  on public.flight_instances for select to anon
  using (
    is_active
    and service_date >= current_date
    and exists (
      select 1 from public.flights f
      where f.id = flight_id and f.is_active = true
    )
  );

drop policy if exists "flight_instances_authenticated_read" on public.flight_instances;
create policy "flight_instances_authenticated_read"
  on public.flight_instances for select to authenticated
  using (
    (
      is_active
      and service_date >= current_date
      and exists (
        select 1 from public.flights f
        where f.id = flight_id and f.is_active = true
      )
    )
    or (select public.is_kta_admin())
    or (select public.is_kta_flight_operations())
  );

grant select on public.flight_instances to anon, authenticated;
revoke insert, update, delete on public.flight_instances from anon, authenticated;

-- Synchronize scheduled dates whenever a catalogue flight is created or edited.
-- Existing sold seats are preserved when the catalogue capacity is adjusted.
create or replace function public.sync_flight_instances()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_service_date date;
  v_sold integer;
begin
  update public.flight_instances
     set is_active = false,
         updated_at = now()
   where flight_id = new.id;

  if new.is_active = false then
    return new;
  end if;

  if new.schedule_type = 'single' and new.service_date is not null then
    v_service_date := new.service_date;
    insert into public.flight_instances (
      flight_id, service_date, seats_total, seats_available, is_active
    )
    values (new.id, v_service_date, new.seats, new.seats, true)
    on conflict (flight_id, service_date) do update
      set seats_total = excluded.seats_total,
          seats_available = greatest(
            0,
            excluded.seats_total -
              (public.flight_instances.seats_total - public.flight_instances.seats_available)
          ),
          is_active = true,
          updated_at = now();

  elsif new.schedule_type = 'recurring'
    and new.service_start_date is not null
    and new.service_end_date is not null
    and cardinality(new.operating_days) > 0 then

    for v_service_date in
      select d::date
        from generate_series(
          new.service_start_date::timestamp,
          new.service_end_date::timestamp,
          interval '1 day'
        ) as d
       where extract(isodow from d)::integer = any(new.operating_days)
    loop
      insert into public.flight_instances (
        flight_id, service_date, seats_total, seats_available, is_active
      )
      values (new.id, v_service_date, new.seats, new.seats, true)
      on conflict (flight_id, service_date) do update
        set seats_total = excluded.seats_total,
            seats_available = greatest(
              0,
              excluded.seats_total -
                (public.flight_instances.seats_total - public.flight_instances.seats_available)
            ),
            is_active = true,
            updated_at = now();
    end loop;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_flight_instances on public.flights;
create trigger trg_sync_flight_instances
  after insert or update of
    schedule_type, service_date, service_start_date, service_end_date,
    operating_days, seats, is_active
  on public.flights
  for each row execute function public.sync_flight_instances();

-- Backfill one independent inventory row for each scheduled service date.
do $$
declare
  f record;
begin
  for f in select * from public.flights loop
    perform public.sync_flight_instances_for_backfill(f.id);
  end loop;
end;
$$;

-- Helper used only by the one-time backfill block above.
create or replace function public.sync_flight_instances_for_backfill(p_flight_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.flights%rowtype;
  v_service_date date;
begin
  select * into f from public.flights where id = p_flight_id;
  if not found then return; end if;

  update public.flight_instances
     set is_active = false, updated_at = now()
   where flight_id = f.id;

  if not f.is_active then return; end if;

  if f.schedule_type = 'single' and f.service_date is not null then
    insert into public.flight_instances (flight_id, service_date, seats_total, seats_available)
    values (f.id, f.service_date, f.seats, f.seats)
    on conflict (flight_id, service_date) do nothing;
  elsif f.schedule_type = 'recurring'
    and f.service_start_date is not null
    and f.service_end_date is not null then
    for v_service_date in
      select d::date
        from generate_series(f.service_start_date::timestamp, f.service_end_date::timestamp, interval '1 day') as d
       where extract(isodow from d)::integer = any(f.operating_days)
    loop
      insert into public.flight_instances (flight_id, service_date, seats_total, seats_available)
      values (f.id, v_service_date, f.seats, f.seats)
      on conflict (flight_id, service_date) do nothing;
    end loop;
  end if;
end;
$$;

revoke all on function public.sync_flight_instances() from public, anon, authenticated;
revoke all on function public.sync_flight_instances_for_backfill(text) from public, anon, authenticated;

-- Confirm a booking against the inventory for its exact departure date.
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
