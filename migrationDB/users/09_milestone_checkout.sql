-- Authoritative database quotes and purchases for plant growth milestones.
-- Requires migrations 01_identity.sql through 08_reset_plant_progress.sql.

begin;

alter table public.plant_purchases
  add column if not exists plant_level integer not null default 0
    check (plant_level >= 0);

create index if not exists plant_purchases_user_level_idx
  on public.plant_purchases (user_id, plant_level, purchased_at);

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
  stage_key text;
  stage_label text;
  stage_short_label text;
  stage_from numeric;
  stage_target numeric;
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

  if p_target is null then
    raise exception 'A valid milestone is required' using errcode = '22023';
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

  select bands.stage_key, bands.label, bands.short_label, bands.stage_from, bands.stage_target
    into stage_key, stage_label, stage_short_label, stage_from, stage_target
  from (
    values
      ('seed', 'Seed', 'Seed', 0::numeric, 10::numeric),
      ('sprout', 'Sprout', 'Sprout', 10::numeric, 25::numeric),
      ('seedling', 'Seedling', 'Seedling', 25::numeric, 50::numeric),
      ('young', 'Young Plant', 'Young', 50::numeric, 75::numeric),
      ('thriving', 'Thriving', 'Thriving', 75::numeric, 90::numeric),
      ('mature', 'Mature', 'Mature', 90::numeric, 100::numeric)
  ) as bands(stage_key, label, short_label, stage_from, stage_target)
  where bands.stage_target = p_target;

  if not found then
    raise exception 'This growth milestone is unavailable' using errcode = '22023';
  end if;

  if current_progress < stage_from then
    raise exception 'Complete the previous growth milestone first'
      using errcode = '55000';
  end if;

  if current_progress >= stage_target then
    raise exception 'This growth milestone is already complete'
      using errcode = '55000';
  end if;

  select *
    into template_row
  from public.investment_packages package
  where package.status = 'active'
  order by
    case
      when package.species_id = target_species.id
        and package.growth_stage = stage_key then 0
      when package.species_id is null
        and package.growth_stage = stage_key then 1
      when package.growth_stage = stage_key then 2
      when package.species_id is null
        and package.growth_stage is null then 3
      when package.growth_stage is null then 4
      else 5
    end,
    package.sort_order asc,
    package.id asc
  limit 1
  for share;

  if not found then
    raise exception 'No active plan template is configured' using errcode = 'P0002';
  end if;

  exp_needed := greatest(1, ceil(stage_target - current_progress)::integer);
  price := exp_needed * 5 * greatest(1, target_species.unlock_level);
  duration_minutes := greatest(
    1,
    round(
      template_row.duration_minutes::numeric
        * exp_needed
        / (stage_target - stage_from)
    )::integer
  );
  claim_amount := round(price * template_row.earnings_percent / 100, 2);

  return jsonb_build_object(
    'species_id', target_species.id,
    'species_name', target_species.name,
    'species_description', target_species.description,
    'species_skin', target_species.skin,
    'plant_level', quote_level,
    'advances_species', advances_species,
    'current_progress', current_progress,
    'target_progress', stage_target,
    'stage_key', stage_key,
    'stage_label', stage_label,
    'stage_short_label', stage_short_label,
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

create or replace function public.user_plant_milestone_quote(
  p_species_id text,
  p_target numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public._plant_milestone_quote((select auth.uid()), p_species_id, p_target);
end;
$$;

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
  quote_name := (quote ->> 'species_name') || ' · ' || (quote ->> 'stage_short_label');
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

revoke all on function public._plant_milestone_quote(uuid, text, numeric)
  from public, anon, authenticated;
revoke all on function public.user_plant_milestone_quote(text, numeric)
  from public, anon;
revoke all on function public.user_purchase_plant_milestone(text, numeric)
  from public, anon;

grant execute on function public.user_plant_milestone_quote(text, numeric)
  to authenticated;
grant execute on function public.user_purchase_plant_milestone(text, numeric)
  to authenticated;

commit;
