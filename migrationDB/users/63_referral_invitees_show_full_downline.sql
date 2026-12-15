-- Show every downline member in the referral tree, not only people who
-- already generated a commission row. Commission pay still stops at L10;
-- display walks deeper so the org chart keeps showing referred users.
-- Requires users/62_referral_invitees_avatar.sql.

begin;

create or replace function public.user_list_referral_invitees()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        row_to_json(invitee_row)::jsonb
        order by invitee_row.sort_earned desc, invitee_row.joined_at desc
      )
      from (
        with recursive downline(
          id,
          referred_by,
          depth,
          visited
        ) as (
          select
            child.id,
            child.referred_by,
            1,
            array[actor_id, child.id]
          from public.profiles child
          where child.referred_by = actor_id

          union all

          select
            grandchild.id,
            grandchild.referred_by,
            downline.depth + 1,
            downline.visited || grandchild.id
          from public.profiles grandchild
          join downline
            on grandchild.referred_by = downline.id
          -- Display past paid commission depth (L10). Hard cap avoids runaway trees.
          where downline.depth < 50
            and not grandchild.id = any (downline.visited)
        )
        select
          invitee.id as "userId",
          invitee.username as "username",
          invitee.display_name as "displayName",
          invitee.avatar_url as "avatarUrl",
          invitee.created_at as "joinedAt",
          invitee.referred_by as "referredById",
          (invitee.referred_by = actor_id) as "isDirect",
          tree.depth::int as "level",
          coalesce(earnings.earned_amount, 0)::numeric as "earnedAmount",
          coalesce(earnings.claimed_amount, 0)::numeric as "claimedAmount",
          coalesce(earnings.claimable_amount, 0)::numeric as "claimableAmount",
          coalesce(earnings.earned_amount, 0)::numeric as sort_earned,
          invitee.created_at as joined_at
        from downline tree
        join public.profiles invitee on invitee.id = tree.id
        left join lateral (
          select
            coalesce(sum(commission.commission_amount), 0) as earned_amount,
            coalesce(
              sum(commission.commission_amount) filter (
                where commission.claimed_at is not null
              ),
              0
            ) as claimed_amount,
            coalesce(
              sum(commission.commission_amount) filter (
                where commission.claimed_at is null
              ),
              0
            ) as claimable_amount
          from public.referral_commissions commission
          where commission.referrer_id = actor_id
            and commission.invitee_id = invitee.id
        ) earnings on true
      ) invitee_row
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.user_list_referral_invitees()
  from public, anon;
grant execute on function public.user_list_referral_invitees()
  to authenticated;

commit;
