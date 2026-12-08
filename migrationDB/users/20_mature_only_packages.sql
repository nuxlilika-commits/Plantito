-- Collapse Seed→Mature stage investments into one mature package per plant.
-- Checkout uses the admin-set package price (not stage exp × level).
-- Requires users/01_identity.sql through users/19_referral_commissions.sql.

begin;

-- Keep only mature packages buyable.
update public.investment_packages
set status = 'unavailable'
where growth_stage is not null
  and growth_stage <> 'mature';

with stage_totals as (
  select species_id, sum(price) as full_price
  from public.investment_packages
  where growth_stage is not null
  group by species_id
)
update public.investment_packages package
set
  growth_percent = 100,
  price = stage_totals.full_price,
  name = species.name || ' · Mature',
  description = species.name || ' · mature plant · +100 exp.',
  status = 'active'
from public.plant_species species
join stage_totals on stage_totals.species_id = species.id
where package.species_id = species.id
  and package.growth_stage = 'mature';

-- Stage shortcuts no longer apply with a single mature package.
update public.growth_offers
set enabled = false
where offer_type = 'bundle';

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

  -- Default starter price; admin edits this on the packages page.
  default_price := greatest(1, 100 * 5 * greatest(1, p_unlock_level));

  insert into public.investment_packages (
    id, species_id, name, description, duration_minutes, price,
    growth_percent, earnings_percent, growth_stage, sort_order
  )
  values (
    'pkg-p' || next_id || '-mature',
    next_id,
    clean_name || ' · Mature',
    clean_name || ' · mature plant · +100 exp.',
    1,
    default_price,
    100,
    100,
    'mature',
    p_unlock_level * 10 + 1
  );

  return next_id;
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
  progress_row public.plant_progress%rowtype;
  current_species public.plant_species%rowtype;
  target_species public.plant_species%rowtype;
  template_row public.investment_packages%rowtype;
  current_progress numeric;
  quote_level integer;
  exp_needed integer;
  price numeric(14, 2);
  duration_minutes integer;
  claim_amount numeric(14, 2);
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
    raise exception 'Account cannot purchase plant milestones' using errcode = '42501';
  end if;

  -- Mature-only checkout: finish the current plant cycle.
  if p_target is null or p_target <> 100 then
    raise exception 'A valid mature plant plan is required' using errcode = '22023';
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
  where user_id = p_actor_id;

  quote_level := greatest(1, progress_row.level);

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
      and unlock_level <= quote_level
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
    and purchase.plant_level = quote_level
    and purchase.status <> 'cancelled';

  if target_species.id <> current_species.id then
    if current_progress < 100 then
      raise exception 'Complete your current plant before starting the next one'
        using errcode = '55000';
    end if;

    select *
      into current_species
    from public.plant_species
    where enabled
      and unlock_level > quote_level
    order by unlock_level asc, sort_order asc, id asc
    limit 1;

    if not found or current_species.id <> target_species.id then
      raise exception 'This plant is not unlocked yet' using errcode = '55000';
    end if;

    quote_level := target_species.unlock_level;
    current_progress := 0;
    advances_species := true;
  elsif target_species.id <> progress_row.current_species_id
    and progress_row.current_species_id is not null then
    raise exception 'Plant progress changed. Refresh the plans page.'
      using errcode = '55000';
  end if;

  if current_progress >= 100 then
    raise exception 'This plant is already mature'
      using errcode = '55000';
  end if;

  select *
    into template_row
  from public.investment_packages package
  where package.status = 'active'
    and package.growth_stage = 'mature'
  order by
    case
      when package.species_id = target_species.id then 0
      when package.species_id is null then 1
      else 2
    end,
    package.sort_order asc,
    package.id asc
  limit 1
  for share;

  if not found then
    raise exception 'No active mature plan is configured' using errcode = 'P0002';
  end if;

  exp_needed := greatest(1, ceil(100 - current_progress)::integer);
  -- Payment is whatever admin set on the mature package.
  price := greatest(1, template_row.price);
  duration_minutes := greatest(1, template_row.duration_minutes);
  claim_amount := round(price * template_row.earnings_percent / 100, 2);

  return jsonb_build_object(
    'species_id', target_species.id,
    'species_name', target_species.name,
    'species_description', target_species.description,
    'species_skin', target_species.skin,
    'plant_level', quote_level,
    'advances_species', advances_species,
    'current_progress', current_progress,
    'target_progress', 100,
    'stage_key', 'mature',
    'stage_label', 'Mature',
    'stage_short_label', 'Mature',
    'exp_needed', exp_needed,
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
begin
  raise exception 'Growth bundles are no longer available'
    using errcode = '55000';
end;
$$;

-- Purchase labels use the plant name only (no Seed/Mature stage suffix).
create or replace function public.user_purchase_plant_milestone(
  p_species_id text,
  p_target numeric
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
  quote_level integer;
  quote_species_id text;
  quote_name text;
  quote_duration integer;
  quote_growth numeric(7, 2);
  quote_earnings numeric(7, 2);
  quote_claim numeric(14, 2);
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.plant_progress (user_id)
  values (actor_id)
  on conflict (user_id) do nothing;

  perform 1
  from public.plant_progress
  where user_id = actor_id
  for update;

  quote := public._plant_milestone_quote(actor_id, p_species_id, p_target);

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
  quote_level := (quote ->> 'plant_level')::integer;
  quote_species_id := quote ->> 'species_id';
  quote_name := quote ->> 'species_name';
  quote_duration := (quote ->> 'duration_minutes')::integer;
  quote_growth := (quote ->> 'exp_needed')::numeric;
  quote_earnings := (quote ->> 'earnings_percent')::numeric;
  quote_claim := (quote ->> 'claim_amount')::numeric;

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
    user_id, package_id, package_name, price, duration_minutes,
    growth_percent, earnings_percent, cycles_total
  )
  values (
    actor_id, quote ->> 'template_id', quote_name, quote_price,
    quote_duration, quote_growth, quote_earnings, 1
  )
  returning id into plan_id;

  insert into public.plant_purchases (
    user_id, package_id, plan_id, package_name, image_url, price,
    duration_minutes, growth_percent, earnings_percent, claim_amount,
    plant_level
  )
  values (
    actor_id,
    quote ->> 'template_id',
    plan_id,
    quote_name,
    quote ->> 'template_image_url',
    quote_price,
    quote_duration,
    quote_growth,
    quote_earnings,
    quote_claim,
    quote_level
  )
  returning id into purchase_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, plant_purchase_id
  )
  values (
    actor_id, 'package', quote_name, -quote_price,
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

commit;
