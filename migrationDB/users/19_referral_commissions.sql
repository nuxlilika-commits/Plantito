-- Award first-purchase referral commissions across up to ten upline levels.

begin;

create table if not exists public.referral_commissions (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  plant_purchase_id uuid not null references public.plant_purchases(id) on delete cascade,
  level integer not null check (level between 1 and 10),
  commission_rate numeric(5, 2) not null check (commission_rate in (1, 10)),
  commission_amount numeric(14, 2) not null check (commission_amount > 0),
  claimed_at timestamptz,
  wallet_transaction_id uuid references public.wallet_transactions(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (plant_purchase_id, referrer_id)
);

create index if not exists referral_commissions_referrer_level_idx
  on public.referral_commissions(referrer_id, level, claimed_at);

alter table public.referral_commissions enable row level security;
revoke all on public.referral_commissions from anon, authenticated;

drop policy if exists referral_commissions_read_own_or_admin
  on public.referral_commissions;
create policy referral_commissions_read_own_or_admin
  on public.referral_commissions
  for select to authenticated
  using (referrer_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.referral_commissions to authenticated;

create or replace function public.award_first_purchase_referral_commissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.plant_purchases purchase
    where purchase.user_id = new.user_id
  ) <> 1 then
    return new;
  end if;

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
  ) > 0;

  return new;
end;
$$;

revoke all on function public.award_first_purchase_referral_commissions()
  from public, anon, authenticated;
drop trigger if exists award_first_purchase_referral_commissions
  on public.plant_purchases;
create trigger award_first_purchase_referral_commissions
  after insert on public.plant_purchases
  for each row execute function public.award_first_purchase_referral_commissions();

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

revoke all on function public.user_claim_referral_reward(integer)
  from public, anon, authenticated;

create or replace function public.user_referral_summary()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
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
  from public.profiles me
  left join public.profiles inviter on inviter.id = me.referred_by
  where me.id = (select auth.uid());
$$;

revoke all on function public.user_referral_summary() from public, anon;
grant execute on function public.user_referral_summary() to authenticated;

commit;
