-- Free plant selection: any member can buy any mature package.
-- Removes leftover stage packages and level-gated milestone checkout.
-- Requires users/20_mature_only_packages.sql.

begin;

-- Drop unavailable stage rows; only mature packages remain.
delete from public.investment_packages
where growth_stage is not null
  and growth_stage <> 'mature';

delete from public.growth_offers
where offer_type = 'bundle';

-- Clean mature package display names (no stage suffix).
update public.investment_packages package
set
  name = species.name,
  description = species.name || ' plant package.',
  growth_percent = 100,
  status = 'active'
from public.plant_species species
where package.species_id = species.id
  and package.growth_stage = 'mature';

-- Direct package purchase also switches the member's current plant.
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
  claim_amount := round(package_row.price * package_row.earnings_percent / 100, 2);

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

-- Milestone checkout no longer enforces unlock order; any enabled plant is buyable.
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
  claim_amount := round(price * template_row.earnings_percent / 100, 2);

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

create or replace function public.admin_create_plant(
  p_name text,
  p_unlock_level integer,
  p_description text,
  p_skin text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_id text;
  clean_name text := btrim(coalesce(p_name, ''));
  clean_description text := btrim(coalesce(p_description, ''));
  default_price numeric(14, 2);
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if clean_name = '' or p_unlock_level is null or p_unlock_level < 1 then
    raise exception 'Plant name and a valid unlock level are required'
      using errcode = '22023';
  end if;

  if p_skin not in (
    'Sprout', 'Thornling', 'Bloom', 'Aloe', 'Clover', 'Ivy', 'Cactus',
    'Monstera', 'Sunflower', 'Eden', 'Fern', 'Bamboo', 'Lavender', 'Jade',
    'Orchid', 'Bonsai', 'Rose', 'Snake', 'Lily', 'Palm'
  ) then
    raise exception 'Plant skin is unavailable' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.plant_species
    where lower(name) = lower(clean_name)
  ) then
    raise exception 'That plant name is already used' using errcode = '23505';
  end if;

  select (coalesce(max(id::bigint), 0) + 1)::text
    into next_id
  from public.plant_species
  where id ~ '^[0-9]+$';

  insert into public.plant_species (
    id, name, description, skin, unlock_level, enabled, sort_order
  )
  values (
    next_id,
    clean_name,
    coalesce(nullif(clean_description, ''), clean_name || ' plant.'),
    p_skin,
    p_unlock_level,
    true,
    p_unlock_level * 10
  );

  default_price := greatest(500, 100 * 5 * greatest(1, p_unlock_level));

  insert into public.investment_packages (
    id, species_id, name, description, duration_minutes, price,
    growth_percent, earnings_percent, growth_stage, sort_order
  )
  values (
    'pkg-p' || next_id || '-mature',
    next_id,
    clean_name,
    clean_name || ' plant package.',
    1,
    default_price,
    100,
    10,
    'mature',
    p_unlock_level * 10 + 1
  );

  return next_id;
end;
$$;

commit;
