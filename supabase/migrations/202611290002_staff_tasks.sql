-- K.T.A staff task management
-- Departments: Reservations, Flight Operations, Customer Support, Finance, Administration.

create table if not exists public.staff_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 160),
  description text not null default '',
  department text not null check (
    department in (
      'reservations',
      'flight_operations',
      'customer_support',
      'finance',
      'administration'
    )
  ),
  assigned_to uuid not null references public.profiles(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  due_date date,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists staff_tasks_assigned_to_status_idx
  on public.staff_tasks (assigned_to, status, due_date);

create index if not exists staff_tasks_department_idx
  on public.staff_tasks (department, status);

alter table public.staff_tasks enable row level security;

drop policy if exists "staff_tasks_read_assigned_or_admin" on public.staff_tasks;
create policy "staff_tasks_read_assigned_or_admin"
  on public.staff_tasks for select to authenticated
  using (
    assigned_to = (select auth.uid())
    or created_by = (select auth.uid())
    or (select public.is_kta_admin())
  );

grant select on public.staff_tasks to authenticated;
revoke insert, update, delete on public.staff_tasks from anon, authenticated;

-- Only admins can create tasks, and tasks can only be assigned to existing staff.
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
    raise exception 'Only administrators can assign tasks';
  end if;

  if p_department not in (
    'reservations', 'flight_operations', 'customer_support', 'finance', 'administration'
  ) then
    raise exception 'Invalid department';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_assigned_to and p.role in ('admin', 'agent')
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

-- Staff may update only the status of tasks assigned to themselves.
create or replace function public.update_my_staff_task_status(
  p_task_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status not in ('pending', 'in_progress', 'completed') then
    raise exception 'Invalid task status';
  end if;

  update public.staff_tasks
  set status = p_status,
      updated_at = now(),
      completed_at = case when p_status = 'completed' then now() else null end
  where id = p_task_id
    and assigned_to = (select auth.uid())
    and (select public.is_kta_staff());

  if not found then
    raise exception 'Task not found or not assigned to you';
  end if;
end;
$$;

revoke all on function public.create_staff_task(text, text, text, uuid, date) from public, anon;
revoke all on function public.update_my_staff_task_status(uuid, text) from public, anon;
grant execute on function public.create_staff_task(text, text, text, uuid, date) to authenticated;
grant execute on function public.update_my_staff_task_status(uuid, text) to authenticated;
