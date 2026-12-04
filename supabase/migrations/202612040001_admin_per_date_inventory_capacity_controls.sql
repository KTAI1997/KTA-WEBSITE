-- Internal, server-only capacity update for a single dated flight instance.
-- The admin API authenticates the operator in the admin-auth project before
-- calling this function with the data project's service_role key.
create or replace function public.admin_set_flight_instance_capacity_internal(
  p_instance_id uuid,
  p_seats_total integer
)
returns table (
  instance_id uuid,
  seats_total integer,
  seats_available integer,
  cabin_capacity integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_instance public.flight_instances%rowtype;
  v_sold integer;
  v_reserved integer;
  v_occupied integer;
begin
  if p_seats_total is null or p_seats_total < 0 then
    raise exception 'Seat capacity must be zero or greater';
  end if;

  select *
    into v_instance
    from public.flight_instances
   where id = p_instance_id
     and is_active = true
   for update;

  if not found then
    raise exception 'Active flight date was not found';
  end if;

  if p_seats_total > v_instance.cabin_capacity then
    raise exception 'Sellable seats cannot exceed the aircraft cabin capacity (%)',
      v_instance.cabin_capacity;
  end if;

  select
    count(*) filter (where status = 'sold')::integer,
    count(*) filter (
      where status = 'reserved'
        and created_at > now() - interval '20 minutes'
    )::integer
    into v_sold, v_reserved
    from public.flight_seat_assignments
   where flight_instance_id = p_instance_id;

  v_sold := greatest(
    coalesce(v_sold, 0),
    v_instance.seats_total - v_instance.seats_available
  );
  v_reserved := coalesce(v_reserved, 0);
  v_occupied := greatest(v_sold, v_reserved);

  if p_seats_total < v_occupied then
    raise exception 'Capacity cannot be lower than sold seats or active seat holds (%)',
      v_occupied;
  end if;

  return query
  update public.flight_instances fi
     set seats_total = p_seats_total,
         seats_available = p_seats_total - v_sold,
         updated_at = now()
   where fi.id = p_instance_id
   returning fi.id, fi.seats_total, fi.seats_available, fi.cabin_capacity;
end;
$$;

revoke all on function public.admin_set_flight_instance_capacity_internal(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.admin_set_flight_instance_capacity_internal(uuid, integer)
  to service_role;
