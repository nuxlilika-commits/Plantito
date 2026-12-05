-- Store and credit claimable referral milestone rewards.

begin;

create table if not exists public.referral_reward_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  milestone_people integer not null check (milestone_people in (1, 3, 5, 10, 15)),
  reward_amount numeric(14, 2) not null check (reward_amount > 0),
  claimed_at timestamptz not null default now(),
  wallet_transaction_id uuid unique references public.wallet_transactions(id) on delete set null,
  unique (user_id, milestone_people)
);

create index if not exists referral_reward_claims_user_claimed_idx
  on public.referral_reward_claims(user_id, claimed_at desc);

alter table public.referral_reward_claims enable row level security;

revoke all on public.referral_reward_claims from anon, authenticated;

drop policy if exists referral_reward_claims_read_own_or_admin on public.referral_reward_claims;
create policy referral_reward_claims_read_own_or_admin on public.referral_reward_claims
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.referral_reward_claims to authenticated;

create or replace function public.user_claim_referral_reward(p_milestone_people integer)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  qualifying_count integer;
  reward_amount numeric(14, 2);
  transaction_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot claim referral rewards' using errcode = '42501';
  end if;

  reward_amount := case p_milestone_people
    when 1 then 50
    when 3 then 100
    when 5 then 150
    when 10 then 250
    when 15 then 300
    else null
  end;

  if reward_amount is null then
    raise exception 'Invalid referral milestone' using errcode = '22023';
  end if;

  select count(*) into qualifying_count
  from public.profiles invitee
  where invitee.referred_by = actor_id
    and coalesce((
      select sum(deposit.amount)
      from public.deposit_requests deposit
      where deposit.user_id = invitee.id
        and deposit.status = 'confirmed'
    ), 0) >= 500;

  if qualifying_count < p_milestone_people then
    raise exception 'Referral milestone is not unlocked' using errcode = '55000';
  end if;

  insert into public.referral_reward_claims (
    user_id, milestone_people, reward_amount
  )
  values (
    actor_id, p_milestone_people, reward_amount
  )
  on conflict (user_id, milestone_people) do nothing;

  if not found then
    raise exception 'Referral milestone reward has already been claimed'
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
    'Referral reward - ' || p_milestone_people::text || ' people',
    reward_amount,
    'completed'
  )
  returning id into transaction_id;

  update public.referral_reward_claims
  set wallet_transaction_id = transaction_id
  where user_id = actor_id
    and milestone_people = p_milestone_people;

  return reward_amount;
end;
$$;

revoke all on function public.user_claim_referral_reward(integer) from public, anon;
grant execute on function public.user_claim_referral_reward(integer) to authenticated;

create or replace function public.user_referral_summary()
returns jsonb language sql stable security definer set search_path = '' as $$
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
    'claimedMilestones', coalesce((
      select jsonb_agg(claim.milestone_people order by claim.milestone_people)
      from public.referral_reward_claims claim
      where claim.user_id = me.id
    ), '[]'::jsonb)
  )
  from public.profiles me
  left join public.profiles inviter on inviter.id = me.referred_by
  where me.id = (select auth.uid());
$$;

revoke all on function public.user_referral_summary() from public, anon;
grant execute on function public.user_referral_summary() to authenticated;

commit;
