-- Customer booking change and cancellation requests.
create table if not exists public.booking_change_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('change','cancellation')),
  request_details text not null check (char_length(trim(request_details)) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','in_review','approved','rejected','completed')),
  staff_note text,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists booking_change_requests_booking_idx
  on public.booking_change_requests (booking_id, created_at desc);
create index if not exists booking_change_requests_user_idx
  on public.booking_change_requests (user_id, created_at desc);

alter table public.booking_change_requests enable row level security;

drop policy if exists "customers_create_own_booking_requests" on public.booking_change_requests;
create policy "customers_create_own_booking_requests"
  on public.booking_change_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.bookings b
       where b.id = booking_id and b.user_id = (select auth.uid())
    )
  );

drop policy if exists "customers_read_own_booking_requests" on public.booking_change_requests;
create policy "customers_read_own_booking_requests"
  on public.booking_change_requests for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "staff_read_booking_change_requests" on public.booking_change_requests;
create policy "staff_read_booking_change_requests"
  on public.booking_change_requests for select to authenticated
  using ((select public.is_kta_booking_operator()));

revoke all on public.booking_change_requests from anon, public;
grant select, insert on public.booking_change_requests to authenticated;

create or replace function public.admin_update_booking_change_request(
  p_request_id uuid,
  p_status text,
  p_staff_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_kta_booking_operator()) then
    raise exception 'You do not have permission to manage booking requests';
  end if;

  if p_status not in ('in_review','approved','rejected','completed') then
    raise exception 'Invalid request status';
  end if;

  update public.booking_change_requests
     set status = p_status,
         staff_note = nullif(left(trim(coalesce(p_staff_note,'')), 2000), ''),
         reviewed_by = (select auth.uid()),
         updated_at = now()
   where id = p_request_id;

  if not found then
    raise exception 'Request not found';
  end if;
end;
$$;

revoke all on function public.admin_update_booking_change_request(uuid,text,text) from public, anon;
grant execute on function public.admin_update_booking_change_request(uuid,text,text) to authenticated;
