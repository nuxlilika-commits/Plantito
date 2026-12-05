-- Authenticated member writes and database-backed admin reporting.
-- Requires users/01_identity.sql through users/06_auth_trigger.sql.

begin;

alter table public.plant_species
  add column if not exists skin text not null default 'Sprout',
  add column if not exists unlock_level integer not null default 1
    check (unlock_level >= 1);

grant insert, update, delete on public.payment_methods to authenticated;

create unique index if not exists wallet_transactions_one_earning_per_purchase_idx
  on public.wallet_transactions (plant_purchase_id)
  where kind = 'earning' and plant_purchase_id is not null;

create or replace function public.user_request_deposit(
  p_amount numeric,
  p_payment_method_id text,
  p_reference text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  method_row public.payment_methods%rowtype;
  request_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Deposit amount must be greater than zero' using errcode = '22023';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot submit deposits' using errcode = '42501';
  end if;

  select *
    into method_row
  from public.payment_methods
  where id = p_payment_method_id
    and status = 'active';

  if not found then
    raise exception 'Payment method is unavailable' using errcode = '22023';
  end if;

  insert into public.deposit_requests (
    user_id, amount, payment_method_id, payment_method_name, reference
  )
  values (
    actor_id,
    round(p_amount, 2),
    method_row.id,
    method_row.name,
    coalesce(nullif(btrim(p_reference), ''), '')
  )
  returning id into request_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, deposit_request_id
  )
  values (
    actor_id,
    'deposit',
    method_row.name || ' deposit',
    round(p_amount, 2),
    'pending',
    request_id
  );

  return request_id;
end;
$$;

create or replace function public.user_request_withdrawal(
  p_amount numeric,
  p_payout_method_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  method_row public.user_payout_methods%rowtype;
  wallet_row public.wallet_accounts%rowtype;
  request_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Withdrawal amount must be greater than zero' using errcode = '22023';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot submit withdrawals' using errcode = '42501';
  end if;

  select *
    into method_row
  from public.user_payout_methods
  where id = p_payout_method_id
    and user_id = actor_id;

  if not found then
    raise exception 'Payout method not found' using errcode = 'P0002';
  end if;

  select *
    into wallet_row
  from public.wallet_accounts
  where user_id = actor_id
  for update;

  if not found then
    raise exception 'Wallet account not found' using errcode = 'P0002';
  end if;

  if wallet_row.earnings_balance < p_amount then
    raise exception 'Insufficient earnings balance' using errcode = '22023';
  end if;

  update public.wallet_accounts
  set earnings_balance = earnings_balance - round(p_amount, 2)
  where user_id = actor_id;

  insert into public.withdrawal_requests (
    user_id, amount, payout_method_id, payout_method_name, account_name, account_number
  )
  values (
    actor_id,
    round(p_amount, 2),
    method_row.id,
    method_row.name,
    method_row.account_name,
    method_row.account_number
  )
  returning id into request_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, withdrawal_request_id
  )
  values (
    actor_id,
    'withdrawal',
    method_row.name || ' withdrawal',
    -round(p_amount, 2),
    'pending',
    request_id
  );

  return request_id;
end;
$$;

create or replace function public.user_purchase_package(p_package_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  package_row public.investment_packages%rowtype;
  wallet_row public.wallet_accounts%rowtype;
  plan_id uuid;
  purchase_id uuid;
  claim_amount numeric(14, 2);
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot purchase packages' using errcode = '42501';
  end if;

  select *
    into package_row
  from public.investment_packages
  where id = p_package_id
    and status = 'active'
  for share;

  if not found then
    raise exception 'Package is unavailable' using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.plant_purchases purchase
    where purchase.user_id = actor_id
      and purchase.status = 'growing'
      and now() < purchase.purchased_at + make_interval(mins => purchase.duration_minutes)
  ) then
    raise exception 'A watering session is already running' using errcode = '55000';
  end if;

  select *
    into wallet_row
  from public.wallet_accounts
  where user_id = actor_id
  for update;

  if not found then
    raise exception 'Wallet account not found' using errcode = 'P0002';
  end if;

  if wallet_row.deposit_balance < package_row.price then
    raise exception 'Insufficient deposit balance' using errcode = '22023';
  end if;

  update public.wallet_accounts
  set deposit_balance = deposit_balance - package_row.price
  where user_id = actor_id;

  insert into public.auto_grow_plans (
    user_id, package_id, package_name, price, duration_minutes,
    growth_percent, earnings_percent, cycles_total
  )
  values (
    actor_id, package_row.id, package_row.name, package_row.price,
    package_row.duration_minutes, package_row.growth_percent,
    package_row.earnings_percent, 1
  )
  returning id into plan_id;

  claim_amount := round(package_row.price * package_row.earnings_percent / 100, 2);

  insert into public.plant_purchases (
    user_id, package_id, plan_id, package_name, image_url, price,
    duration_minutes, growth_percent, earnings_percent, claim_amount
  )
  values (
    actor_id, package_row.id, plan_id, package_row.name, package_row.image_url,
    package_row.price, package_row.duration_minutes, package_row.growth_percent,
    package_row.earnings_percent, claim_amount
  )
  returning id into purchase_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, plant_purchase_id
  )
  values (
    actor_id, 'package', package_row.name, -package_row.price,
    'completed', purchase_id
  );

  update public.profiles
  set status = 'active'
  where id = actor_id;

  return purchase_id;
end;
$$;

create or replace function public.user_claim_plant_earnings(p_purchase_id uuid)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  purchase_row public.plant_purchases%rowtype;
  transaction_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select *
    into purchase_row
  from public.plant_purchases
  where id = p_purchase_id
    and user_id = actor_id
  for update;

  if not found then
    raise exception 'Plant purchase not found' using errcode = 'P0002';
  end if;

  if purchase_row.status <> 'growing'
    or now() < purchase_row.purchased_at + make_interval(mins => purchase_row.duration_minutes) then
    raise exception 'Harvest is not ready' using errcode = '55000';
  end if;

  if purchase_row.claim_amount <= 0 then
    raise exception 'No earnings are available to claim' using errcode = '22023';
  end if;

  update public.wallet_accounts
  set earnings_balance = earnings_balance + purchase_row.claim_amount
  where user_id = actor_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, plant_purchase_id
  )
  values (
    actor_id, 'earning', purchase_row.package_name || ' harvest',
    purchase_row.claim_amount, 'completed', purchase_row.id
  )
  returning id into transaction_id;

  update public.plant_purchases
  set status = 'completed',
      completed_at = now()
  where id = purchase_row.id;

  update public.auto_grow_plans
  set status = 'completed',
      cycles_completed = cycles_total,
      completed_at = now()
  where id = purchase_row.plan_id;

  insert into public.harvest_claims (
    user_id, plant_purchase_id, wallet_transaction_id, label, amount,
    size, appears_at, claimed_at
  )
  values (
    actor_id, purchase_row.id, transaction_id,
    purchase_row.package_name || ' harvest', purchase_row.claim_amount,
    'medium',
    purchase_row.purchased_at + make_interval(mins => purchase_row.duration_minutes),
    now()
  );

  return purchase_row.claim_amount;
end;
$$;

create or replace function public.admin_list_members()
returns table (
  id uuid,
  name text,
  username text,
  email text,
  phone text,
  status text,
  balance numeric,
  total_deposits numeric,
  packages_bought bigint,
  joined_at timestamptz,
  last_active_at timestamptz,
  referrer text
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
    coalesce(deposits.total, 0),
    coalesce(purchases.total, 0)::bigint,
    profile.created_at,
    profile.last_active_at,
    null::text
  from public.profiles profile
  join auth.users auth_user on auth_user.id = profile.id
  left join public.wallet_accounts wallet on wallet.user_id = profile.id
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
  where profile.role = 'member'
  order by profile.created_at desc;
end;
$$;

revoke all on function public.user_request_deposit(numeric, text, text) from public, anon;
revoke all on function public.user_request_withdrawal(numeric, uuid) from public, anon;
revoke all on function public.user_purchase_package(text) from public, anon;
revoke all on function public.user_claim_plant_earnings(uuid) from public, anon;
revoke all on function public.admin_list_members() from public, anon;

grant execute on function public.user_request_deposit(numeric, text, text) to authenticated;
grant execute on function public.user_request_withdrawal(numeric, uuid) to authenticated;
grant execute on function public.user_purchase_package(text) to authenticated;
grant execute on function public.user_claim_plant_earnings(uuid) to authenticated;
grant execute on function public.admin_list_members() to authenticated;

commit;
