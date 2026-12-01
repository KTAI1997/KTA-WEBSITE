-- Add schedule dates and weekly recurrence metadata to flight catalogue.
alter table public.flights
  add column if not exists service_date date,
  add column if not exists service_start_date date,
  add column if not exists service_end_date date,
  add column if not exists operating_days integer[] not null default '{}',
  add column if not exists schedule_type text not null default 'single'
    check (schedule_type in ('single', 'recurring'));

alter table public.flights
  drop constraint if exists flights_schedule_dates_check;
alter table public.flights
  add constraint flights_schedule_dates_check check (
    (schedule_type = 'single' and service_date is not null
      and service_start_date is null and service_end_date is null)
    or
    (schedule_type = 'recurring' and service_date is null
      and service_start_date is not null and service_end_date is not null
      and service_end_date >= service_start_date
      and cardinality(operating_days) > 0
      and operating_days <@ array[1,2,3,4,5,6,7]::integer[])
  );
