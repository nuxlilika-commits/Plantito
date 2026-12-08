-- Admin read of a member's referral commission levels.
-- Requires users/01_identity.sql (is_admin) and users/19_referral_commissions.sql.

begin;

create or replace function public.admin_member_referral_summary(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not (select public.is_admin()) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'Member id is required' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'username', me.username,
    'invitedBy', inviter.username,
    'invitedCount', (
      select count(*)
      from public.profiles invitee
      where invitee.referred_by = me.id
    ),
    'qualifyingCount', (
      select count(*)
      from public.profiles invitee
      where invitee.referred_by = me.id
        and coalesce((
          select sum(deposit.amount)
          from public.deposit_requests deposit
          where deposit.user_id = invitee.id
            and deposit.status = 'confirmed'
        ), 0) >= 500
    ),
    'commissionLevels', (
      select jsonb_agg(
        jsonb_build_object(
          'level', levels.level,
          'rate', case when levels.level = 1 then 10 else 1 end,
          'claimableAmount', amounts.claimable_amount,
          'claimedAmount', amounts.claimed_amount
        )
        order by levels.level
      )
      from generate_series(1, 10) as levels(level)
      cross join lateral (
        select
          coalesce(sum(commission.commission_amount)
            filter (
              where commission.claimed_at is null
                and coalesce((
                  select sum(deposit.amount)
                  from public.deposit_requests deposit
                  where deposit.user_id = commission.invitee_id
                    and deposit.status = 'confirmed'
                ), 0) >= 500
            ), 0) as claimable_amount,
          coalesce(sum(commission.commission_amount)
            filter (where commission.claimed_at is not null), 0) as claimed_amount
        from public.referral_commissions commission
        where commission.referrer_id = me.id
          and commission.level = levels.level
      ) amounts
    )
  )
  into result
  from public.profiles me
  left join public.profiles inviter on inviter.id = me.referred_by
  where me.id = p_user_id
    and me.role = 'member';

  if result is null then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;

  return result;
end;
$$;

revoke all on function public.admin_member_referral_summary(uuid)
  from public, anon;
grant execute on function public.admin_member_referral_summary(uuid)
  to authenticated;

commit;
