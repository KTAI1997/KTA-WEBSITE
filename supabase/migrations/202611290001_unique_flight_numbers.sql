-- Make Excel flight imports idempotent by enforcing one row per flight number.
-- Keep the most recently updated row for any existing duplicate flight numbers.
with ranked as (
  select id,
         row_number() over (
           partition by upper(trim(flight_no))
           order by updated_at desc nulls last, created_at desc nulls last, id desc
         ) as rn
  from public.flights
)
delete from public.flights f
using ranked r
where f.id = r.id
  and r.rn > 1;

update public.flights
set flight_no = upper(trim(flight_no)),
    updated_at = now()
where flight_no is distinct from upper(trim(flight_no));

create unique index if not exists flights_flight_no_unique
  on public.flights (flight_no);
