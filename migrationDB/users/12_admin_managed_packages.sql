-- Persist admin-managed plant packages and secure growth-bundle purchases.
-- Requires users/01_identity.sql through users/11_minimum_deposit.sql.

begin;

with bundle_defaults (
  kind,
  name,
  description,
  target_progress,
  multiplier
) as (
  values
    ('half', 'Half growth', 'Seed stage only · jump instantly to 50%.', 50, 1),
    ('mature', 'Instant Growth', 'Seed stage only · jump instantly to 100%.', 100, 2)
),
plant_prices as (
  select
    species.id as species_id,
    coalesce(sum(package.price), 0) as full_price
  from public.plant_species species
  left join public.investment_packages package
    on package.species_id = species.id
    and package.status = 'active'
    and package.growth_stage is not null
  where species.enabled
  group by species.id
)
insert into public.growth_offers (
  id, species_id, offer_type, name, price, enabled, settings
)
select
  'growth-bundle-' || plant_prices.species_id || '-' || bundle_defaults.kind,
  plant_prices.species_id,
  'bundle',
  bundle_defaults.name,
  greatest(1, round(plant_prices.full_price / 2)) * bundle_defaults.multiplier,
  true,
  jsonb_build_object(
    'kind', bundle_defaults.kind,
    'targetProgress', bundle_defaults.target_progress,
    'description', bundle_defaults.description
  )
from plant_prices
cross join bundle_defaults
where plant_prices.full_price > 0
on conflict (id) do nothing;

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
  stage_total numeric(14, 2);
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

  insert into public.investment_packages (
    id, species_id, name, description, duration_minutes, price,
    growth_percent, earnings_percent, growth_stage, sort_order
  )
  select
    'pkg-p' || next_id || '-' || stages.stage_key,
    next_id,
    clean_name || ' · ' || stages.stage_label,
    clean_name || ' · ' || stages.stage_label || ' · +' || stages.growth_exp || ' exp.',
    1,
    stages.growth_exp * 5 * greatest(1, p_unlock_level),
    stages.growth_exp,
    100,
    stages.stage_key,
    p_unlock_level * 10 + stages.stage_order
  from (
    values
      ('seed', 'Seed', 10, 1),
      ('sprout', 'Sprout', 15, 2),
      ('seedling', 'Seedling', 25, 3),
      ('young', 'Young plant', 25, 4),
      ('thriving', 'Thriving', 15, 5),
      ('mature', 'Mature', 10, 6)
  ) as stages(stage_key, stage_label, growth_exp, stage_order);

  select coalesce(sum(price), 0)
    into stage_total
  from public.investment_packages
  where species_id = next_id
    and status = 'active'
    and growth_stage is not null;

  insert into public.growth_offers (
    id, species_id, offer_type, name, price, enabled, settings
  )
  values
    (
      'growth-bundle-' || next_id || '-half',
      next_id,
      'bundle',
      'Half growth',
      greatest(1, round(stage_total / 2)),
      true,
      jsonb_build_object(
        'kind', 'half',
        'targetProgress', 50,
        'description', 'Seed stage only · jump instantly to 50%.'
      )
    ),
    (
      'growth-bundle-' || next_id || '-mature',
      next_id,
      'bundle',
      'Instant Growth',
      greatest(1, round(stage_total / 2)) * 2,
      true,
      jsonb_build_object(
        'kind', 'mature',
        'targetProgress', 100,
        'description', 'Seed stage only · jump instantly to 100%.'
      )
    );

  return next_id;
end;
$$;

create or replace function public._growth_bundle_quote(
  p_actor_id uuid,
  p_species_id text,
  p_kind text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  actor_status text;
  progress_row public.plant_progress%rowtype;
  current_species public.plant_species%rowtype;
  target_species public.plant_species%rowtype;
  next_species public.plant_species%rowtype;
  offer_row public.growth_offers%rowtype;
  current_level integer;
  quote_level integer;
  current_progress numeric(7, 2);
  target_progress numeric(7, 2);
  full_price numeric(14, 2);
  stage_count integer;
  price numeric(14, 2);
  advances_species boolean := false;
begin
  if p_actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = p_actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot purchase growth bundles' using errcode = '42501';
  end if;

  if p_kind not in ('half', 'mature') then
    raise exception 'This growth bundle is unavailable' using errcode = '22023';
  end if;

  select *
    into target_species
  from public.plant_species
  where id = p_species_id
    and enabled;

  if not found then
    raise exception 'Plant is unavailable' using errcode = 'P0002';
  end if;

  insert into public.plant_progress (user_id)
  values (p_actor_id)
  on conflict (user_id) do nothing;

  select *
    into progress_row
  from public.plant_progress
  where user_id = p_actor_id
  for update;

  current_level := greatest(1, progress_row.level);
  quote_level := current_level;

  if progress_row.current_species_id is not null then
    select *
      into current_species
    from public.plant_species
    where id = progress_row.current_species_id
      and enabled;
  end if;

  if current_species.id is null then
    select *
      into current_species
    from public.plant_species
    where enabled
      and unlock_level <= current_level
    order by unlock_level asc, sort_order asc, id asc
    limit 1;
  end if;

  if current_species.id is null then
    raise exception 'No enabled plant is available' using errcode = 'P0002';
  end if;

  select least(
    100::numeric,
    greatest(
      0::numeric,
      coalesce(
        sum(
          case
            when purchase.status in ('harvestable', 'completed')
              or statement_timestamp() >= purchase.purchased_at
                + make_interval(mins => purchase.duration_minutes)
              then purchase.growth_percent
            else purchase.growth_percent * least(
              1::numeric,
              greatest(
                0::numeric,
                extract(epoch from (statement_timestamp() - purchase.purchased_at))::numeric
                  / (purchase.duration_minutes::numeric * 60)
              )
            )
          end
        ),
        0
      )
    )
  )
    into current_progress
  from public.plant_purchases purchase
  where purchase.user_id = p_actor_id
    and purchase.plant_level = current_level
    and purchase.status <> 'cancelled';

  if target_species.id <> current_species.id then
    if current_progress < 100 then
      raise exception 'Complete your current plant before starting the next one'
        using errcode = '55000';
    end if;

    select *
      into next_species
    from public.plant_species
    where enabled
      and unlock_level > current_level
    order by unlock_level asc, sort_order asc, id asc
    limit 1;

    if not found or next_species.id <> target_species.id then
      raise exception 'This plant is not unlocked yet' using errcode = '55000';
    end if;

    quote_level := target_species.unlock_level;
    current_progress := 0;
    advances_species := true;
  end if;

  if current_progress >= 10 then
    raise exception 'Growth bundles are only available during the Seed stage'
      using errcode = '55000';
  end if;

  select *
    into offer_row
  from public.growth_offers
  where species_id = target_species.id
    and offer_type = 'bundle'
    and enabled
    and settings ->> 'kind' = p_kind
  for share;

  if not found then
    raise exception 'This growth bundle is unavailable' using errcode = 'P0002';
  end if;

  target_progress := (offer_row.settings ->> 'targetProgress')::numeric;
  if (p_kind = 'half' and target_progress <> 50)
    or (p_kind = 'mature' and target_progress <> 100)
    or target_progress <= current_progress then
    raise exception 'This growth bundle is not configured correctly'
      using errcode = '22023';
  end if;

  select
    count(distinct package.growth_stage),
    coalesce(sum(package.price), 0)
    into stage_count, full_price
  from public.investment_packages package
  where package.species_id = target_species.id
    and package.status = 'active'
    and package.growth_stage is not null;

  if stage_count <> 6 or full_price <= 0 then
    raise exception 'Plant stage packages are not fully configured'
      using errcode = 'P0002';
  end if;

  price := greatest(1, round(full_price / 2));
  if p_kind = 'mature' then
    price := price * 2;
  end if;

  return jsonb_build_object(
    'kind', p_kind,
    'species_id', target_species.id,
    'species_name', target_species.name,
    'name', offer_row.name,
    'description', coalesce(offer_row.settings ->> 'description', ''),
    'target_progress', target_progress,
    'current_progress', current_progress,
    'plant_level', quote_level,
    'advances_species', advances_species,
    'price', price
  );
end;
$$;

create or replace function public.user_growth_bundle_quote(
  p_species_id text,
  p_kind text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public._growth_bundle_quote((select auth.uid()), p_species_id, p_kind);
end;
$$;

create or replace function public.user_purchase_growth_bundle(
  p_species_id text,
  p_kind text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  quote jsonb;
  wallet_row public.wallet_accounts%rowtype;
  purchase_id uuid;
  plan_id uuid;
  quote_price numeric(14, 2);
  quote_growth numeric(7, 2);
  quote_level integer;
  quote_species_id text;
  quote_species_name text;
  quote_name text;
  package_name text;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  quote := public._growth_bundle_quote(actor_id, p_species_id, p_kind);

  if exists (
    select 1
    from public.plant_purchases purchase
    where purchase.user_id = actor_id
      and purchase.status = 'growing'
      and statement_timestamp() < purchase.purchased_at
        + make_interval(mins => purchase.duration_minutes)
  ) then
    raise exception 'A watering session is already running' using errcode = '55000';
  end if;

  quote_price := (quote ->> 'price')::numeric;
  quote_growth := (quote ->> 'target_progress')::numeric
    - (quote ->> 'current_progress')::numeric;
  quote_level := (quote ->> 'plant_level')::integer;
  quote_species_id := quote ->> 'species_id';
  quote_species_name := quote ->> 'species_name';
  quote_name := quote ->> 'name';
  package_name := quote_species_name || ' · ' || quote_name;

  select *
    into wallet_row
  from public.wallet_accounts
  where user_id = actor_id
  for update;

  if not found then
    raise exception 'Wallet account not found' using errcode = 'P0002';
  end if;

  if wallet_row.deposit_balance < quote_price then
    raise exception 'Insufficient deposit balance' using errcode = '22023';
  end if;

  update public.wallet_accounts
  set deposit_balance = deposit_balance - quote_price
  where user_id = actor_id;

  insert into public.auto_grow_plans (
    user_id, package_name, price, duration_minutes, growth_percent,
    earnings_percent, cycles_total, cycles_completed, status, completed_at
  )
  values (
    actor_id, package_name, quote_price, 1, quote_growth,
    0, 1, 1, 'completed', statement_timestamp()
  )
  returning id into plan_id;

  insert into public.plant_purchases (
    user_id, plan_id, package_name, price, duration_minutes, growth_percent,
    earnings_percent, claim_amount, progress_percent, status, completed_at,
    plant_level
  )
  values (
    actor_id, plan_id, package_name, quote_price, 1, quote_growth,
    0, 0, 100, 'completed', statement_timestamp(), quote_level
  )
  returning id into purchase_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, plant_purchase_id
  )
  values (
    actor_id, 'package', package_name, -quote_price,
    'completed', purchase_id
  );

  update public.plant_progress
  set level = case
        when (quote ->> 'advances_species')::boolean then quote_level
        else level
      end,
      current_species_id = quote_species_id
  where user_id = actor_id;

  update public.profiles
  set status = 'active'
  where id = actor_id;

  return purchase_id;
end;
$$;

revoke all on function public.admin_create_plant(text, integer, text, text)
  from public, anon;
revoke all on function public._growth_bundle_quote(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.user_growth_bundle_quote(text, text)
  from public, anon;
revoke all on function public.user_purchase_growth_bundle(text, text)
  from public, anon;

grant execute on function public.admin_create_plant(text, integer, text, text)
  to authenticated;
grant execute on function public.user_growth_bundle_quote(text, text)
  to authenticated;
grant execute on function public.user_purchase_growth_bundle(text, text)
  to authenticated;

commit;
