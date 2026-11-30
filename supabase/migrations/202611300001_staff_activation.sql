-- Staff account activation/deactivation with database-enforced access checks.
alter table public.profiles
  add column if not exists is_active boolean not null default true;

create or replace function public.is_kta_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('admin', 'agent')
      and p.is_active = true
  );
$$;

create or replace function public.is_kta_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.is_active = true
  );
$$;

create or replace function public.create_staff_task(
  p_title text,
  p_description text,
  p_department text,
  p_assigned_to uuid,
  p_due_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task_id uuid;
begin
  if not (select public.is_kta_admin()) then
    raise exception 'Only active administrators can assign tasks';
  end if;

  if p_department not in (
    'reservations', 'flight_operations', 'customer_support', 'finance', 'administration'
  ) then
    raise exception 'Invalid department';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_assigned_to
      and p.role in ('admin', 'agent')
      and p.is_active = true
  ) then
    raise exception 'Tasks can only be assigned to active staff accounts';
  end if;

  insert into public.staff_tasks (
    title, description, department, assigned_to, created_by, due_date
  )
  values (
    trim(p_title), coalesce(p_description, ''), p_department,
    p_assigned_to, (select auth.uid()), p_due_date
  )
  returning id into v_task_id;

  return v_task_id;
end;
$$;

revoke all on function public.is_kta_staff() from public, anon;
revoke all on function public.is_kta_admin() from public, anon;
grant execute on function public.is_kta_staff() to authenticated;
grant execute on function public.is_kta_admin() to authenticated;
revoke all on function public.create_staff_task(text, text, text, uuid, date) from public, anon;
grant execute on function public.create_staff_task(text, text, text, uuid, date) to authenticated;
