-- Prevent suspended members from changing financial or progression data.
-- Suspended members retain read access and can continue to sign in.

begin;

create or replace function public.prevent_suspended_member_actions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'member'
      and status = 'suspended'
  ) then
    raise exception 'Suspended accounts cannot perform this action'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_suspended_member_actions()
  from public, anon, authenticated;

do $$
declare
  protected_table text;
begin
  foreach protected_table in array array[
    'wallet_accounts',
    'user_payout_methods',
    'deposit_requests',
    'withdrawal_requests',
    'wallet_transactions',
    'harvest_claims',
    'user_achievements',
    'member_activity_events',
    'auto_grow_plans',
    'plant_purchases',
    'plant_progress'
  ]
  loop
    execute format(
      'drop trigger if exists prevent_suspended_member_actions on public.%I',
      protected_table
    );
    execute format(
      'create trigger prevent_suspended_member_actions
       before insert or update or delete on public.%I
       for each row execute function public.prevent_suspended_member_actions()',
      protected_table
    );
  end loop;
end;
$$;

commit;
