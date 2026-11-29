-- Payment tracking for Tranzila. Written only by trusted server functions.
alter table public.bookings
  add column if not exists payment_currency text check (payment_currency in ('USD', 'EUR')),
  add column if not exists payment_amount numeric(12,2),
  add column if not exists payment_started_at timestamptz,
  add column if not exists payment_reported_at timestamptz,
  add column if not exists payment_ref text,
  add column if not exists payment_note text;

-- Staff confirm a booking after checking the payment in the Tranzila dashboard.
create or replace function public.confirm_booking(p_booking_id uuid, p_pnr text, p_ticket_no text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_kta_staff()) then
    raise exception 'Not allowed';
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
  values ((select auth.uid()), 'booking_confirmed', jsonb_build_object('booking_id', p_booking_id, 'pnr', trim(p_pnr)));
end;
$$;

revoke all on function public.confirm_booking(uuid, text, text) from public, anon;
grant execute on function public.confirm_booking(uuid, text, text) to authenticated;
