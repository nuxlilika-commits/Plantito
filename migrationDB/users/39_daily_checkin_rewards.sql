-- Award a capped daily check-in reward with consecutive-day streaks.

begin;

create table if not exists public.daily_checkin_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  claimed_on date not null,
  streak_day integer not null check (streak_day > 0),
  reward_amount numeric(14, 2) not null check (reward_amount > 0),
  wallet_transaction_id uuid unique references public.wallet_transactions (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, claimed_on)
);

alter table public.daily_checkin_claims enable row level security;
revoke all on public.daily_checkin_claims from anon, authenticated;

drop policy if exists daily_checkin_claims_read_own_or_admin
  on public.daily_checkin_claims;
create policy daily_checkin_claims_read_own_or_admin
  on public.daily_checkin_claims
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.daily_checkin_claims to authenticated;

create or replace function public.user_daily_checkin_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  today_date date := (now() at time zone 'Asia/Manila')::date;
  last_claimed_on date;
  last_streak_day integer;
  streak_day integer;
  reward_amount numeric(14, 2);
  claimed_today boolean := false;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot claim daily check-in rewards'
      using errcode = '42501';
  end if;

  select claimed_on, daily_checkin_claims.streak_day
    into last_claimed_on, last_streak_day
  from public.daily_checkin_claims
  where user_id = actor_id
  order by claimed_on desc
  limit 1;

  if found and last_claimed_on = today_date then
    claimed_today := true;
    streak_day := last_streak_day;
    select daily_checkin_claims.reward_amount
      into reward_amount
    from public.daily_checkin_claims
    where user_id = actor_id and claimed_on = today_date;
  else
    if found and last_claimed_on = today_date - 1 then
      streak_day := last_streak_day + 1;
    else
      streak_day := 1;
    end if;
    reward_amount := least(
      100.00::numeric,
      round(
        10.00::numeric * power(1.5::numeric, least(streak_day - 1, 6)),
        2
      )
    );
  end if;

  return jsonb_build_object(
    'claimedToday', claimed_today,
    'streakDay', streak_day,
    'rewardAmount', reward_amount,
    'claimedOn', case when claimed_today then today_date::text else null end,
    'lastClaimedOn', last_claimed_on::text
  );
end;
$$;

revoke all on function public.user_daily_checkin_status() from public, anon;
grant execute on function public.user_daily_checkin_status() to authenticated;

create or replace function public.user_claim_daily_checkin()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  today_date date := (now() at time zone 'Asia/Manila')::date;
  last_claimed_on date;
  last_streak_day integer;
  streak_day integer;
  reward_amount numeric(14, 2);
  checkin_id uuid;
  transaction_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status into actor_role, actor_status
  from public.profiles
  where id = actor_id
  for update;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot claim daily check-in rewards'
      using errcode = '42501';
  end if;

  select claimed_on, daily_checkin_claims.streak_day
    into last_claimed_on, last_streak_day
  from public.daily_checkin_claims
  where user_id = actor_id
  order by claimed_on desc
  limit 1;

  if found and last_claimed_on = today_date then
    raise exception 'Daily check-in reward has already been claimed'
      using errcode = '55000';
  end if;

  if found and last_claimed_on = today_date - 1 then
    streak_day := last_streak_day + 1;
  else
    streak_day := 1;
  end if;

  reward_amount := least(
    100.00::numeric,
    round(
      10.00::numeric * power(1.5::numeric, least(streak_day - 1, 6)),
      2
    )
  );

  insert into public.daily_checkin_claims (
    user_id, claimed_on, streak_day, reward_amount
  )
  values (
    actor_id, today_date, streak_day, reward_amount
  )
  on conflict (user_id, claimed_on) do nothing
  returning id into checkin_id;

  if not found then
    raise exception 'Daily check-in reward has already been claimed'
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
    'Daily check-in reward - Day ' || streak_day::text,
    reward_amount,
    'completed'
  )
  returning id into transaction_id;

  update public.daily_checkin_claims
  set wallet_transaction_id = transaction_id
  where id = checkin_id;

  return jsonb_build_object(
    'claimedToday', true,
    'streakDay', streak_day,
    'rewardAmount', reward_amount,
    'claimedOn', today_date::text,
    'lastClaimedOn', today_date::text
  );
end;
$$;

revoke all on function public.user_claim_daily_checkin() from public, anon;
grant execute on function public.user_claim_daily_checkin() to authenticated;

commit;
