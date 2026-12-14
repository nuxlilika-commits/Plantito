-- Dead plants leave the garden and can be bought again on Packages.
-- Growing, harvestable, and completed plants still block a second copy.
-- Requires users/45_prevent_rebuying_owned_plants.sql and 47_plant_death.

begin;

create or replace function public.user_purchase_package(
  p_package_id text,
  p_amount numeric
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
  package_row public.investment_packages%rowtype;
  species_row public.plant_species%rowtype;
  wallet_row public.wallet_accounts%rowtype;
  plan_id uuid;
  purchase_id uuid;
  invest_amount numeric(14, 2);
  claim_amount numeric(14, 2);
  display_name text;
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

  if p_amount is null or p_amount < 500 then
    raise exception 'Minimum investment is ₱500' using errcode = '22023';
  end if;

  invest_amount := round(p_amount, 2);

  select *
    into package_row
  from public.investment_packages
  where id = p_package_id
    and status = 'active'
    and growth_stage = 'mature'
  for share;

  if not found then
    raise exception 'Package is unavailable' using errcode = 'P0002';
  end if;

  if package_row.species_id is not null then
    select *
      into species_row
    from public.plant_species
    where id = package_row.species_id
      and enabled;

    if not found then
      raise exception 'Plant is unavailable' using errcode = 'P0002';
    end if;
  end if;

  if exists (
    select 1
    from public.plant_purchases purchase
    where purchase.user_id = actor_id
      and purchase.status = 'growing'
      and now() < purchase.purchased_at
        + make_interval(mins => purchase.duration_minutes)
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

  if package_row.species_id is not null and exists (
    select 1
    from public.plant_purchases owned_purchase
    left join public.investment_packages owned_package
      on owned_package.id = owned_purchase.package_id
    where owned_purchase.user_id = actor_id
      and owned_purchase.status in ('growing', 'harvestable', 'completed')
      and (
        owned_package.species_id = package_row.species_id
        or lower(
          regexp_replace(
            btrim(owned_purchase.package_name),
            '[[:space:]]*·[[:space:]]*mature$',
            '',
            'i'
          )
        ) = lower(btrim(species_row.name))
      )
  ) then
    raise exception 'This plant is already in your garden' using errcode = '55000';
  end if;

  if wallet_row.deposit_balance < invest_amount then
    raise exception 'Insufficient deposit balance' using errcode = '22023';
  end if;

  update public.wallet_accounts
  set deposit_balance = deposit_balance - invest_amount
  where user_id = actor_id;

  display_name := coalesce(species_row.name, package_row.name);
  claim_amount := round(
    invest_amount + (invest_amount * package_row.earnings_percent / 100),
    2
  );

  insert into public.auto_grow_plans (
    user_id, package_id, package_name, price, duration_minutes,
    growth_percent, earnings_percent, cycles_total
  )
  values (
    actor_id, package_row.id, display_name, invest_amount,
    package_row.duration_minutes, 100,
    package_row.earnings_percent, 1
  )
  returning id into plan_id;

  insert into public.plant_purchases (
    user_id, package_id, plan_id, package_name, image_url, price,
    duration_minutes, growth_percent, earnings_percent, claim_amount,
    plant_level
  )
  values (
    actor_id, package_row.id, plan_id, display_name, package_row.image_url,
    invest_amount, package_row.duration_minutes, 100,
    package_row.earnings_percent, claim_amount,
    greatest(1, coalesce(species_row.unlock_level, 1))
  )
  returning id into purchase_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, plant_purchase_id
  )
  values (
    actor_id, 'package', display_name, -invest_amount,
    'completed', purchase_id
  );

  insert into public.plant_progress (user_id, level, current_species_id)
  values (
    actor_id,
    greatest(1, coalesce(species_row.unlock_level, 1)),
    package_row.species_id
  )
  on conflict (user_id) do update
  set
    current_species_id = excluded.current_species_id,
    level = greatest(public.plant_progress.level, excluded.level);

  update public.profiles
  set status = 'active'
  where id = actor_id;

  return purchase_id;
end;
$$;

revoke all on function public.user_purchase_package(text, numeric)
  from public, anon;
grant execute on function public.user_purchase_package(text, numeric)
  to authenticated;

commit;
