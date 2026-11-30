-- Finance-only aggregate dashboard. Does not expose passenger or contact details.
create or replace function public.get_staff_finance_summary()
returns table (
  total_bookings bigint,
  pending_bookings bigint,
  reported_payment_count bigint,
  confirmed_bookings bigint,
  confirmed_revenue_usd numeric,
  reported_payments_usd numeric,
  reported_payments_eur numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('admin','agent')
      and (
        p.role = 'admin'
        or p.job_title in ('finance_officer','supervisor')
      )
  ) then
    raise exception 'Your job title does not have access to finance reports';
  end if;

  return query
  select
    count(*)::bigint,
    count(*) filter (where b.status = 'pending')::bigint,
    count(*) filter (where b.payment_reported_at is not null)::bigint,
    count(*) filter (where b.status = 'confirmed')::bigint,
    coalesce(sum(b.total_usd) filter (where b.status = 'confirmed'), 0)::numeric,
    coalesce(sum(b.payment_amount) filter (where b.payment_reported_at is not null and b.payment_currency = 'USD'), 0)::numeric,
    coalesce(sum(b.payment_amount) filter (where b.payment_reported_at is not null and b.payment_currency = 'EUR'), 0)::numeric
  from public.bookings b;
end;
$$;

revoke all on function public.get_staff_finance_summary() from public, anon;
grant execute on function public.get_staff_finance_summary() to authenticated;
