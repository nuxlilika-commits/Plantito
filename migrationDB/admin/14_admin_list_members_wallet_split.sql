-- Expose wallet deposit (credits) and earnings balances separately.
-- Requires admin/11_admin_list_members_referral.sql.

begin;

drop function if exists public.admin_list_members();

create or replace function public.admin_list_members()
returns table (
  id uuid,
  name text,
  username text,
  email text,
  phone text,
  status text,
  balance numeric,
  deposit_balance numeric,
  earnings_balance numeric,
  total_deposits numeric,
  packages_bought bigint,
  joined_at timestamptz,
  last_active_at timestamptz,
  referrer text,
  invited_count bigint,
  qualifying_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
  select
    profile.id,
    profile.display_name,
    profile.username,
    auth_user.email::text,
    coalesce(profile.phone, ''),
    profile.status,
    coalesce(wallet.deposit_balance, 0) + coalesce(wallet.earnings_balance, 0),
    coalesce(wallet.deposit_balance, 0),
    coalesce(wallet.earnings_balance, 0),
    coalesce(deposits.total, 0),
    coalesce(purchases.total, 0)::bigint,
    profile.created_at,
    profile.last_active_at,
    inviter.username,
    coalesce(invite_stats.invited_count, 0)::bigint,
    coalesce(invite_stats.qualifying_count, 0)::bigint
  from public.profiles profile
  join auth.users auth_user on auth_user.id = profile.id
  left join public.wallet_accounts wallet on wallet.user_id = profile.id
  left join public.profiles inviter on inviter.id = profile.referred_by
  left join lateral (
    select sum(request.amount) as total
    from public.deposit_requests request
    where request.user_id = profile.id
      and request.status = 'confirmed'
  ) deposits on true
  left join lateral (
    select count(*) as total
    from public.plant_purchases purchase
    where purchase.user_id = profile.id
      and purchase.cycle_index = 1
      and purchase.status <> 'cancelled'
  ) purchases on true
  left join lateral (
    select
      count(*) as invited_count,
      count(*) filter (
        where coalesce((
          select sum(deposit.amount)
          from public.deposit_requests deposit
          where deposit.user_id = invitee.id
            and deposit.status = 'confirmed'
        ), 0) >= 500
      ) as qualifying_count
    from public.profiles invitee
    where invitee.referred_by = profile.id
  ) invite_stats on true
  where profile.role = 'member'
  order by profile.created_at desc;
end;
$$;

revoke all on function public.admin_list_members() from public, anon;
grant execute on function public.admin_list_members() to authenticated;

commit;
