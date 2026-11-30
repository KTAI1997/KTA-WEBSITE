-- Confirming a booking now takes seats from the flight (infants on lap do not use a seat).
-- If the flight does not have enough seats, the confirmation is refused.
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
  v_seats integer;
  v_updated integer;
begin
  if not (select public.is_kta_booking_operator()) then
    raise exception 'Your job title does not have permission to confirm bookings or issue PNR details';
  end if;
  if coalesce(trim(p_pnr), '') = '' then
    raise exception 'PNR is required';
  end if;

  select flight_snapshot,
         (select count(*) from jsonb_array_elements(passenger_data) p
           where coalesce(p->>'type', 'Adult') <> 'Infant')
    into v_snapshot, v_seats
    from public.bookings
   where id = p_booking_id and status = 'pending'
   for update;
  if not found then
    raise exception 'Booking not found or not pending';
  end if;

  v_flight_id := v_snapshot->>'id';
  if v_flight_id is not null and v_seats > 0 then
    update public.flights
       set seats = seats - v_seats, updated_at = now()
     where id = v_flight_id and seats >= v_seats;
    get diagnostics v_updated = row_count;
    if v_updated = 0 and exists (select 1 from public.flights where id = v_flight_id) then
      raise exception 'Not enough seats left on this flight (% needed)', v_seats;
    end if;
  end if;

  update public.bookings
     set status = 'confirmed',
         pnr = trim(p_pnr),
         ticket_no = nullif(trim(coalesce(p_ticket_no, '')), '')
   where id = p_booking_id;

  insert into public.audit_events (actor_id, event_type, details)
  values ((select auth.uid()), 'booking_confirmed',
    jsonb_build_object('booking_id', p_booking_id, 'pnr', trim(p_pnr), 'seats_taken', v_seats));
end;
$$;

revoke all on function public.confirm_booking(uuid, text, text) from public, anon;
grant execute on function public.confirm_booking(uuid, text, text) to authenticated;
