-- Admin daily activity heatmap counts for a member profile.
-- Requires users/01_identity.sql (is_admin) and users/05_transactions_activity.sql.

begin;

create or replace function public.admin_member_daily_activity(
  p_user_id uuid,
  p_weeks integer default 26
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  week_count integer := greatest(1, least(coalesce(p_weeks, 26), 53));
  since_at timestamptz := timezone('utc', now()) - make_interval(days => week_count * 7);
  deposit_counts jsonb := '{}'::jsonb;
  package_counts jsonb := '{}'::jsonb;
  withdrawal_counts jsonb := '{}'::jsonb;
begin
  if not (select public.is_admin()) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'Member id is required' using errcode = '22023';
  end if;

  select coalesce(
    jsonb_object_agg(day_key, event_count),
    '{}'::jsonb
  )
  into deposit_counts
  from (
    select
      to_char(timezone('Asia/Manila', created_at), 'YYYY-MM-DD') as day_key,
      count(*)::int as event_count
    from public.wallet_transactions
    where user_id = p_user_id
      and kind = 'deposit'
      and status = 'completed'
      and created_at >= since_at
    group by 1
  ) deposit_days;

  select coalesce(
    jsonb_object_agg(day_key, event_count),
    '{}'::jsonb
  )
  into package_counts
  from (
    select
      to_char(timezone('Asia/Manila', created_at), 'YYYY-MM-DD') as day_key,
      count(*)::int as event_count
    from public.wallet_transactions
    where user_id = p_user_id
      and kind = 'package'
      and status = 'completed'
      and created_at >= since_at
    group by 1
  ) package_days;

  select coalesce(
    jsonb_object_agg(day_key, event_count),
    '{}'::jsonb
  )
  into withdrawal_counts
  from (
    select
      to_char(timezone('Asia/Manila', created_at), 'YYYY-MM-DD') as day_key,
      count(*)::int as event_count
    from public.wallet_transactions
    where user_id = p_user_id
      and kind = 'withdrawal'
      and status = 'completed'
      and created_at >= since_at
    group by 1
  ) withdrawal_days;

  return jsonb_build_object(
    'deposit', deposit_counts,
    'package', package_counts,
    'withdrawal', withdrawal_counts
  );
end;
$$;

revoke all on function public.admin_member_daily_activity(uuid, integer)
from public, anon;
grant execute on function public.admin_member_daily_activity(uuid, integer)
to authenticated;

-- Single-arg overload for PostgREST callers that omit weeks.
create or replace function public.admin_member_daily_activity(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.admin_member_daily_activity(p_user_id, 26);
$$;

revoke all on function public.admin_member_daily_activity(uuid)
from public, anon;
grant execute on function public.admin_member_daily_activity(uuid)
to authenticated;

commit;
