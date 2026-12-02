-- Company insurance policies and administrator-only reminder settings.
create table if not exists public.insurance_policies (
  id uuid primary key default gen_random_uuid(),
  insurance_type text not null check (insurance_type in ('office','vehicle')),
  policy_name text not null,
  insurer_name text not null,
  policy_number text,
  insured_item text,
  start_date date not null,
  end_date date not null,
  premium_amount numeric(12,2) not null default 0 check (premium_amount >= 0),
  currency text not null default 'USD' check (currency in ('ILS','USD','EUR','GBP')),
  contact_name text,
  contact_email text,
  contact_phone text,
  notes text,
  status text not null default 'active' check (status in ('active','archived')),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint insurance_policy_dates_valid check (end_date >= start_date)
);
create index if not exists insurance_policies_expiry_idx on public.insurance_policies(status, end_date);

create table if not exists public.insurance_settings (
  id integer primary key default 1 check (id = 1),
  notification_email text,
  reminder_days integer[] not null default array[30,15,7,1,0],
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint insurance_reminder_days_valid check (
    cardinality(reminder_days) between 1 and 10
    and 0 <= all(reminder_days)
    and 365 >= all(reminder_days)
  )
);

create table if not exists public.insurance_reminder_logs (
  id bigint generated always as identity primary key,
  policy_id uuid not null references public.insurance_policies(id) on delete cascade,
  policy_end_date date not null,
  days_before_expiry integer not null,
  recipient_email text not null,
  sent_at timestamptz not null default now(),
  unique(policy_id, policy_end_date, days_before_expiry)
);
create index if not exists insurance_reminder_logs_sent_idx on public.insurance_reminder_logs(sent_at desc);

alter table public.insurance_policies enable row level security;
alter table public.insurance_settings enable row level security;
alter table public.insurance_reminder_logs enable row level security;

drop policy if exists insurance_policies_admin_all on public.insurance_policies;
create policy insurance_policies_admin_all on public.insurance_policies
  for all to authenticated using ((select public.is_kta_admin()))
  with check ((select public.is_kta_admin()));
drop policy if exists insurance_settings_admin_all on public.insurance_settings;
create policy insurance_settings_admin_all on public.insurance_settings
  for all to authenticated using ((select public.is_kta_admin()))
  with check ((select public.is_kta_admin()));
drop policy if exists insurance_reminder_logs_admin_read on public.insurance_reminder_logs;
create policy insurance_reminder_logs_admin_read on public.insurance_reminder_logs
  for select to authenticated using ((select public.is_kta_admin()));

grant select, insert, update, delete on public.insurance_policies to authenticated;
grant select, insert, update on public.insurance_settings to authenticated;
grant select on public.insurance_reminder_logs to authenticated;
grant usage, select on sequence public.insurance_reminder_logs_id_seq to service_role;
grant all on public.insurance_policies, public.insurance_settings, public.insurance_reminder_logs to service_role;
