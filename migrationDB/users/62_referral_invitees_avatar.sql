-- Include avatar_url on referral invitees for org-chart logos.
-- Requires users/61_referral_invitees_tree.sql.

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
          where downline.depth < 10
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
          coalesce(
            tree.depth,
            case
              when invitee.referred_by = actor_id then 1
              else commission_depth.min_level
            end
          )::int as "level",
          coalesce(earnings.earned_amount, 0)::numeric as "earnedAmount",
          coalesce(earnings.claimed_amount, 0)::numeric as "claimedAmount",
          coalesce(earnings.claimable_amount, 0)::numeric as "claimableAmount",
          coalesce(earnings.earned_amount, 0)::numeric as sort_earned,
          invitee.created_at as joined_at
        from public.profiles invitee
        left join downline tree on tree.id = invitee.id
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
        left join lateral (
          select min(commission.level)::int as min_level
          from public.referral_commissions commission
          where commission.referrer_id = actor_id
            and commission.invitee_id = invitee.id
        ) commission_depth on true
        where invitee.referred_by = actor_id
           or exists (
             select 1
             from public.referral_commissions commission
             where commission.referrer_id = actor_id
               and commission.invitee_id = invitee.id
           )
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
