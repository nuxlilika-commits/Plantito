-- Rename the member account's initial pending state to inactive.
-- Requires users/01_identity.sql through users/15_suspended_member_actions.sql
-- and admin/02_admin_operations.sql.

begin;

alter table public.profiles
  alter column status set default 'inactive',
  drop constraint if exists profiles_status_check;

update public.profiles
set status = 'inactive'
where status = 'pending';

alter table public.profiles
  add constraint profiles_status_check
  check (status in ('inactive', 'active', 'suspended'));

create or replace function public.admin_set_member_status(
  p_target_user_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_status text;
  target_role text;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('inactive', 'active', 'suspended') then
    raise exception 'Invalid member status' using errcode = '22023';
  end if;

  select status, role
    into previous_status, target_role
  from public.profiles
  where id = p_target_user_id
  for update;

  if not found then
    raise exception 'Member profile not found' using errcode = 'P0002';
  end if;

  if target_role <> 'member' then
    raise exception 'Only member accounts can be changed here' using errcode = '42501';
  end if;

  if previous_status = p_status then
    return;
  end if;

  update public.profiles
  set status = p_status
  where id = p_target_user_id;

  insert into public.admin_audit_events (
    actor_id, target_user_id, action, entity_type, entity_id, details
  )
  values (
    (select auth.uid()),
    p_target_user_id,
    'member.status_changed',
    'profile',
    p_target_user_id::text,
    jsonb_build_object('from', previous_status, 'to', p_status)
  );
end;
$$;

commit;
