-- Allow administrators to set a different seat capacity for each dated flight instance.
-- Existing date-specific capacities are preserved when a recurring flight is edited.

create or replace function public.sync_flight_instances()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_service_date date;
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
      set is_active = true,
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
        set is_active = true,
            updated_at = now();
    end loop;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_flight_instances() from public, anon, authenticated;

create or replace function public.admin_set_flight_instance_capacity(
  p_instance_id uuid,
  p_seats_total integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sold integer;
  v_updated integer;
begin
  if not (select public.is_kta_admin()) then
    raise exception 'Only active administrators can change flight seat capacity';
  end if;

  if p_seats_total is null or p_seats_total < 0 then
    raise exception 'Seat capacity must be zero or greater';
  end if;

  update public.flight_instances
     set seats_total = p_seats_total,
         seats_available = p_seats_total - (seats_total - seats_available),
         updated_at = now()
   where id = p_instance_id
     and is_active = true
     and (seats_total - seats_available) <= p_seats_total;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    if exists (select 1 from public.flight_instances where id = p_instance_id and is_active = true) then
      raise exception 'New capacity cannot be lower than seats already sold';
    end if;
    raise exception 'Active flight date was not found';
  end if;
end;
$$;

revoke all on function public.admin_set_flight_instance_capacity(uuid, integer) from public, anon;
grant execute on function public.admin_set_flight_instance_capacity(uuid, integer) to authenticated;
