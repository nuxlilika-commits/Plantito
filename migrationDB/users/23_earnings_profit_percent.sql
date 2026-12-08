-- Harvest payout = package price + (price × earnings %).
-- Example: ₱100 at 10% → claim ₱110.

begin;

-- Previous catalog used 100% to mean "return the stake" under the old
-- price × percent formula. Convert those rows to a 10% profit rate.
update public.investment_packages
set earnings_percent = 10
where earnings_percent = 100;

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
  species_row public.plant_species%rowtype;
  wallet_row public.wallet_accounts%rowtype;
  plan_id uuid;
  purchase_id uuid;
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

  display_name := coalesce(species_row.name, package_row.name);
  claim_amount := round(
    package_row.price + (package_row.price * package_row.earnings_percent / 100),
    2
  );

  insert into public.auto_grow_plans (
    user_id, package_id, package_name, price, duration_minutes,
    growth_percent, earnings_percent, cycles_total
  )
  values (
    actor_id, package_row.id, display_name, package_row.price,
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
    package_row.price, package_row.duration_minutes, 100,
    package_row.earnings_percent, claim_amount,
    greatest(1, coalesce(species_row.unlock_level, 1))
  )
  returning id into purchase_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, plant_purchase_id
  )
  values (
    actor_id, 'package', display_name, -package_row.price,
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

create or replace function public._plant_milestone_quote(
  p_actor_id uuid,
  p_species_id text,
  p_target numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  actor_status text;
  target_species public.plant_species%rowtype;
  template_row public.investment_packages%rowtype;
  price numeric(14, 2);
  duration_minutes integer;
  claim_amount numeric(14, 2);
begin
  if p_actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = p_actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot purchase plant packages' using errcode = '42501';
  end if;

  if p_target is null or p_target <> 100 then
    raise exception 'A valid plant package is required' using errcode = '22023';
  end if;

  select *
    into target_species
  from public.plant_species
  where id = p_species_id
    and enabled;

  if not found then
    raise exception 'Plant is unavailable' using errcode = 'P0002';
  end if;

  select *
    into template_row
  from public.investment_packages package
  where package.status = 'active'
    and package.growth_stage = 'mature'
    and package.species_id = target_species.id
  order by package.sort_order asc, package.id asc
  limit 1
  for share;

  if not found then
    raise exception 'No active package is configured for this plant'
      using errcode = 'P0002';
  end if;

  price := greatest(1, template_row.price);
  duration_minutes := greatest(1, template_row.duration_minutes);
  claim_amount := round(price + (price * template_row.earnings_percent / 100), 2);

  return jsonb_build_object(
    'species_id', target_species.id,
    'species_name', target_species.name,
    'species_description', target_species.description,
    'species_skin', target_species.skin,
    'plant_level', greatest(1, target_species.unlock_level),
    'advances_species', true,
    'current_progress', 0,
    'target_progress', 100,
    'stage_key', 'mature',
    'stage_label', 'Package',
    'stage_short_label', target_species.name,
    'exp_needed', 100,
    'template_id', template_row.id,
    'template_name', template_row.name,
    'template_image_url', template_row.image_url,
    'earnings_percent', template_row.earnings_percent,
    'price', price,
    'duration_minutes', duration_minutes,
    'claim_amount', claim_amount
  );
end;
$$;

commit;
