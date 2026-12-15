-- Award referral commissions on every plant purchase (not only the first).
-- Reverts the one-row-per-(referrer, level) cap from 58 so later purchases can pay out.
-- Claim pays all currently unclaimed commissions for that level; new purchases can be claimed again.
-- Requires users/19_referral_commissions.sql and users/58_referral_one_claim_per_level.sql.

begin;

alter table public.referral_commissions
  drop constraint if exists referral_commissions_referrer_level_key;

-- Keep one commission row per purchase per upline member (from 19).
alter table public.referral_commissions
  drop constraint if exists referral_commissions_plant_purchase_id_referrer_id_key;

alter table public.referral_commissions
  add constraint referral_commissions_plant_purchase_id_referrer_id_key
  unique (plant_purchase_id, referrer_id);

create or replace function public.award_first_purchase_referral_commissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  with recursive uplines(referrer_id, level, visited) as (
    select invitee.referred_by, 1, array[new.user_id, invitee.referred_by]
    from public.profiles invitee
    where invitee.id = new.user_id
      and invitee.referred_by is not null
    union all
    select parent.referred_by, uplines.level + 1,
      uplines.visited || parent.referred_by
    from uplines
    join public.profiles parent on parent.id = uplines.referrer_id
    where uplines.level < 10
      and parent.referred_by is not null
      and not parent.referred_by = any(uplines.visited)
  )
  insert into public.referral_commissions (
    referrer_id, invitee_id, plant_purchase_id, level,
    commission_rate, commission_amount
  )
  select
    uplines.referrer_id,
    new.user_id,
    new.id,
    uplines.level,
    case when uplines.level = 1 then 10 else 1 end,
    round(new.price * case when uplines.level = 1 then 10 else 1 end / 100, 2)
  from uplines
  where round(
    new.price * case when uplines.level = 1 then 10 else 1 end / 100, 2
  ) > 0
  on conflict (plant_purchase_id, referrer_id) do nothing;

  return new;
end;
$$;

revoke all on function public.award_first_purchase_referral_commissions()
  from public, anon, authenticated;

create or replace function public.user_claim_referral_commission(p_level integer)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  reward_amount numeric(14, 2);
  commission_ids uuid[];
  transaction_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot claim referral commissions'
      using errcode = '42501';
  end if;

  if p_level is null or p_level < 1 or p_level > 10 then
    raise exception 'Invalid referral level' using errcode = '22023';
  end if;

  with claimed as (
    update public.referral_commissions commission
    set claimed_at = now()
    where commission.referrer_id = actor_id
      and commission.level = p_level
      and commission.claimed_at is null
      and coalesce((
        select sum(deposit.amount)
        from public.deposit_requests deposit
        where deposit.user_id = commission.invitee_id
          and deposit.status = 'confirmed'
      ), 0) >= 500
    returning commission.id, commission.commission_amount
  )
  select
    coalesce(sum(claimed.commission_amount), 0),
    coalesce(array_agg(claimed.id), '{}'::uuid[])
    into reward_amount, commission_ids
  from claimed;

  if reward_amount <= 0 then
    raise exception 'No referral commission is available to claim'
      using errcode = '55000';
  end if;

  insert into public.wallet_accounts as wallet (user_id, deposit_balance)
  values (actor_id, reward_amount)
  on conflict (user_id) do update
    set deposit_balance = wallet.deposit_balance + excluded.deposit_balance,
        updated_at = now();

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status
  )
  values (
    actor_id,
    'deposit',
    'Referral commission - Level ' || p_level::text,
    reward_amount,
    'completed'
  )
  returning id into transaction_id;

  update public.referral_commissions
  set wallet_transaction_id = transaction_id
  where id = any(commission_ids);

  return reward_amount;
end;
$$;

revoke all on function public.user_claim_referral_commission(integer)
  from public, anon;
grant execute on function public.user_claim_referral_commission(integer)
  to authenticated;

commit;
