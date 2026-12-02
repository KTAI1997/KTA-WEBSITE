-- Default every aircraft cabin to 180 seats while preserving the current per-date availability.
-- The catalogue "seats" field remains the number of seats offered as available on a new date.
update public.flight_instances
   set seats_total = 180,
       seats_available = least(180, seats_available),
       updated_at = now()
 where seats_total <> 180;

create or replace function public.sync_flight_instances()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_service_date date;
  v_available integer;
begin
  v_available := greatest(0, least(180, coalesce(new.seats, 0)));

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
    values (new.id, v_service_date, 180, v_available, true)
    on conflict (flight_id, service_date) do update
      set seats_total = 180,
          seats_available = least(
            greatest(0, 180 - (public.flight_instances.seats_total - public.flight_instances.seats_available)),
            v_available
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
      values (new.id, v_service_date, 180, v_available, true)
      on conflict (flight_id, service_date) do update
        set seats_total = 180,
            seats_available = least(
              greatest(0, 180 - (public.flight_instances.seats_total - public.flight_instances.seats_available)),
              v_available
            ),
            is_active = true,
            updated_at = now();
    end loop;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_flight_instances() from public, anon, authenticated;

-- Keep the booking inventory consistent for any dates created by a future backfill.
create or replace function public.sync_flight_instances_for_backfill(p_flight_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.flights%rowtype;
  v_service_date date;
  v_available integer;
begin
  select * into f from public.flights where id = p_flight_id;
  if not found then return; end if;

  update public.flight_instances
     set is_active = false, updated_at = now()
   where flight_id = f.id;

  if not f.is_active then return; end if;
  v_available := greatest(0, least(180, coalesce(f.seats, 0)));

  if f.schedule_type = 'single' and f.service_date is not null then
    insert into public.flight_instances (flight_id, service_date, seats_total, seats_available)
    values (f.id, f.service_date, 180, v_available)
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
      values (f.id, v_service_date, 180, v_available)
      on conflict (flight_id, service_date) do nothing;
    end loop;
  end if;
end;
$$;

revoke all on function public.sync_flight_instances_for_backfill(text) from public, anon, authenticated;
