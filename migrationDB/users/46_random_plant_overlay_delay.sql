-- Randomize plant overlay delay to 30–90 minutes after purchase / last care.
-- First overlay uses a deterministic delay per purchase_id (stable for accrual).
-- Each resolved care action schedules the next overlay with a true random delay.
-- Requires users/43_recurring_plant_overlays.sql (or later).

begin;

create or replace function public.plant_overlay_delay_seconds(p_purchase_id uuid)
returns numeric
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  purchase_id_text text := p_purchase_id::text;
  seed bigint := 2166136261;
  index integer;
begin
  for index in 1..char_length(purchase_id_text) loop
    seed := (seed # ascii(substr(purchase_id_text, index, 1)))::bigint;
    seed := mod(seed * 16777619, 4294967296);
  end loop;

  -- Inclusive 1800..5400 seconds (30–90 minutes).
  return 1800 + mod(seed, 3601);
end;
$$;

revoke all on function public.plant_overlay_delay_seconds(uuid)
  from public, anon, authenticated;

create or replace function public.plant_next_overlay_delay_seconds()
returns numeric
language sql
volatile
set search_path = ''
as $$
  select 1800 + floor(random() * 3601);
$$;

revoke all on function public.plant_next_overlay_delay_seconds()
  from public, anon, authenticated;

create or replace function public.save_plant_garden_status(
  p_purchase_id uuid,
  p_tool text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  current_time_at timestamptz;
  purchase_time timestamptz;
  growth_duration_minutes integer;
  earnings_start_at timestamptz;
  current_overlay_kind text;
  current_overlay_at timestamptz;
  expected_tool text;
  next_overlay_kind text;
  next_overlay_at timestamptz;
  v_healthy_seconds numeric;
  v_last_accrued_at timestamptz;
  v_additional_healthy_seconds numeric;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_tool is null or p_tool not in ('prune', 'pesticide', 'watering') then
    raise exception 'Unsupported garden tool';
  end if;

  select purchase.purchased_at, purchase.duration_minutes
    into purchase_time, growth_duration_minutes
  from public.plant_purchases purchase
  where purchase.id = p_purchase_id
    and purchase.user_id = actor_id
  for update;

  if not found then
    raise exception 'Plant purchase not found';
  end if;

  earnings_start_at := purchase_time
    + make_interval(mins => growth_duration_minutes);

  select garden_status.overlay_kind, garden_status.overlay_due_at
    into current_overlay_kind, current_overlay_at
  from public.plant_garden_status garden_status
  where garden_status.purchase_id = p_purchase_id
    and garden_status.user_id = actor_id
  for update;

  current_overlay_kind := coalesce(
    current_overlay_kind,
    public.plant_overlay_kind(p_purchase_id)
  );
  current_overlay_at := coalesce(
    current_overlay_at,
    purchase_time + make_interval(
      secs => public.plant_overlay_delay_seconds(p_purchase_id)::double precision
    )
  );

  insert into public.plant_earnings_progress (
    purchase_id,
    user_id,
    last_accrued_at
  )
  values (
    p_purchase_id,
    actor_id,
    purchase_time
  )
  on conflict (purchase_id) do nothing;

  select
    progress.healthy_seconds,
    coalesce(progress.last_accrued_at, purchase_time)
    into v_healthy_seconds, v_last_accrued_at
  from public.plant_earnings_progress progress
  where progress.purchase_id = p_purchase_id
    and progress.user_id = actor_id
  for update;

  current_time_at := greatest(clock_timestamp(), v_last_accrued_at);
  if current_time_at < current_overlay_at then
    raise exception 'Plant overlay is not ready yet';
  end if;

  expected_tool := case current_overlay_kind
    when 'pruning' then 'prune'
    when 'pesticide' then 'pesticide'
    when 'watering' then 'watering'
  end;
  if expected_tool is null or p_tool <> expected_tool then
    raise exception 'Use the tool for the active plant overlay';
  end if;

  v_additional_healthy_seconds := greatest(
    0::numeric,
    extract(epoch from (
      least(current_time_at, current_overlay_at)
        - greatest(v_last_accrued_at, earnings_start_at)
    ))::numeric
  );

  update public.plant_earnings_progress
  set healthy_seconds = v_healthy_seconds + v_additional_healthy_seconds,
      last_accrued_at = current_time_at,
      updated_at = current_time_at
  where purchase_id = p_purchase_id
    and user_id = actor_id;

  next_overlay_kind := case floor(random() * 3)::integer
    when 0 then 'pruning'
    when 1 then 'pesticide'
    else 'watering'
  end;
  next_overlay_at := current_time_at + make_interval(
    secs => public.plant_next_overlay_delay_seconds()::double precision
  );

  insert into public.plant_garden_status (
    purchase_id,
    user_id,
    pruned_at,
    pesticide_at,
    watered_at,
    overlay_kind,
    overlay_due_at
  )
  values (
    p_purchase_id,
    actor_id,
    case when p_tool = 'prune' then current_time_at end,
    case when p_tool = 'pesticide' then current_time_at end,
    case when p_tool = 'watering' then current_time_at end,
    next_overlay_kind,
    next_overlay_at
  )
  on conflict (purchase_id) do update
  set
    pruned_at = case
      when p_tool = 'prune' then current_time_at
      else public.plant_garden_status.pruned_at
    end,
    pesticide_at = case
      when p_tool = 'pesticide' then current_time_at
      else public.plant_garden_status.pesticide_at
    end,
    watered_at = case
      when p_tool = 'watering' then current_time_at
      else public.plant_garden_status.watered_at
    end,
    overlay_kind = next_overlay_kind,
    overlay_due_at = next_overlay_at,
    updated_at = current_time_at;

  return jsonb_build_object(
    'overlayKind', next_overlay_kind,
    'overlayDueAt', next_overlay_at,
    'resolvedAt', current_time_at
  );
end;
$$;

revoke all on function public.save_plant_garden_status(uuid, text)
  from public, anon;
grant execute on function public.save_plant_garden_status(uuid, text)
  to authenticated;

commit;
