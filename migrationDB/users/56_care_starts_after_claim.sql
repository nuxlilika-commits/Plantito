-- Care clock starts only after the first earnings claim.
-- Loop after care: next overlay = now + plant_next_overlay_delay_seconds() (10h).
-- Death: only when overlay_due_at is set and overdue past grace (1h).
-- Requires users/55_plant_care_10h_death_1h.sql.

begin;

-- First harvest claim starts the 10h care timer (does not reset an existing clock).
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
  current_time_at timestamptz := clock_timestamp();
  existing_overlay_at timestamptz;
  next_overlay_kind text;
  next_overlay_at timestamptz;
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

  if purchase_row.status not in ('growing', 'harvestable')
    or (
      purchase_row.status = 'growing'
      and now() < purchase_row.purchased_at
        + make_interval(mins => purchase_row.duration_minutes)
    ) then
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
    purchase_row.purchased_at
      + make_interval(mins => purchase_row.duration_minutes),
    now()
  );

  select garden_status.overlay_due_at
    into existing_overlay_at
  from public.plant_garden_status garden_status
  where garden_status.purchase_id = purchase_row.id
    and garden_status.user_id = actor_id;

  -- Start care clock only once, after first claim.
  if existing_overlay_at is null then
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
      overlay_kind,
      overlay_due_at
    )
    values (
      purchase_row.id,
      actor_id,
      next_overlay_kind,
      next_overlay_at
    )
    on conflict (purchase_id) do update
    set
      overlay_kind = coalesce(
        public.plant_garden_status.overlay_kind,
        excluded.overlay_kind
      ),
      overlay_due_at = coalesce(
        public.plant_garden_status.overlay_due_at,
        excluded.overlay_due_at
      ),
      updated_at = current_time_at
    where public.plant_garden_status.overlay_due_at is null;
  end if;

  return purchase_row.claim_amount;
end;
$$;

revoke all on function public.user_claim_plant_earnings(uuid)
  from public, anon;
grant execute on function public.user_claim_plant_earnings(uuid)
  to authenticated;

-- Care requires an active due overlay (started by claim or prior care).
-- After care, schedule the next due at now + 10h.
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

  if current_overlay_at is null then
    raise exception 'Plant care has not started yet. Claim earnings first.';
  end if;

  current_overlay_kind := coalesce(
    current_overlay_kind,
    public.plant_overlay_kind(p_purchase_id)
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

  -- Loop: after care, next care is 10h from now.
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

-- No purchase-time care fallback: null overlay_due_at means care not started.
create or replace function public.user_accrue_healthy_plant_earnings()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  current_time_at timestamptz;
  purchase_row record;
  garden_status_row public.plant_garden_status%rowtype;
  overlay_at timestamptz;
  earnings_start_at timestamptz;
  v_healthy_seconds numeric;
  v_last_accrued_at timestamptz;
  v_additional_healthy_seconds numeric;
  eligible_intervals bigint;
  progress_seconds numeric;
  plant_is_healthy boolean;
  already_paid_intervals bigint;
  new_intervals bigint;
  total_new_intervals bigint := 0;
  total_amount numeric(14, 2);
  plant_awards jsonb := '[]'::jsonb;
  plant_progress jsonb := '[]'::jsonb;
  healthy_until timestamptz;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  for purchase_row in
    select
      purchase.id,
      purchase.package_name,
      purchase.purchased_at,
      purchase.duration_minutes
    from public.plant_purchases purchase
    where purchase.user_id = actor_id
      and purchase.status in ('growing', 'harvestable', 'completed')
    order by purchase.purchased_at, purchase.id
  loop
    earnings_start_at := purchase_row.purchased_at
      + make_interval(mins => purchase_row.duration_minutes);

    insert into public.plant_earnings_progress (
      purchase_id,
      user_id,
      last_accrued_at
    )
    values (
      purchase_row.id,
      actor_id,
      purchase_row.purchased_at
    )
    on conflict (purchase_id) do nothing;

    select
      progress.paid_intervals,
      progress.healthy_seconds,
      coalesce(progress.last_accrued_at, purchase_row.purchased_at)
      into already_paid_intervals, v_healthy_seconds, v_last_accrued_at
    from public.plant_earnings_progress progress
    where progress.purchase_id = purchase_row.id
      and progress.user_id = actor_id
    for update;

    current_time_at := greatest(clock_timestamp(), v_last_accrued_at);

    select *
      into garden_status_row
    from public.plant_garden_status garden_status
    where garden_status.purchase_id = purchase_row.id
      and garden_status.user_id = actor_id;

    overlay_at := garden_status_row.overlay_due_at;
    -- Until claim starts care, treat as healthy with no overlay cap.
    healthy_until := coalesce(overlay_at, current_time_at);

    v_additional_healthy_seconds := greatest(
      0::numeric,
      extract(epoch from (
        least(current_time_at, healthy_until)
          - greatest(v_last_accrued_at, earnings_start_at)
      ))::numeric
    );
    v_healthy_seconds := v_healthy_seconds + v_additional_healthy_seconds;
    eligible_intervals := floor(v_healthy_seconds / 600)::bigint;
    progress_seconds := mod(v_healthy_seconds, 600);
    plant_is_healthy :=
      current_time_at >= earnings_start_at
      and (overlay_at is null or current_time_at < overlay_at);
    plant_progress := plant_progress || jsonb_build_array(
      jsonb_build_object(
        'purchaseId', purchase_row.id,
        'packageName', purchase_row.package_name,
        'progressSeconds', progress_seconds,
        'healthy', plant_is_healthy
      )
    );
    new_intervals := greatest(0, eligible_intervals - already_paid_intervals);
    total_new_intervals := total_new_intervals + new_intervals;
    if new_intervals > 0 then
      plant_awards := plant_awards || jsonb_build_array(
        jsonb_build_object(
          'purchaseId', purchase_row.id,
          'packageName', purchase_row.package_name,
          'amount', new_intervals
        )
      );
    end if;

    update public.plant_earnings_progress
    set healthy_seconds = v_healthy_seconds,
        last_accrued_at = current_time_at,
        paid_intervals = greatest(already_paid_intervals, eligible_intervals),
        updated_at = current_time_at
    where purchase_id = purchase_row.id
      and user_id = actor_id;
  end loop;

  if total_new_intervals = 0 then
    return jsonb_build_object(
      'amount', 0,
      'awards', plant_awards,
      'plants', plant_progress
    );
  end if;

  total_amount := total_new_intervals::numeric(14, 2);

  insert into public.wallet_accounts (user_id, earnings_balance)
  values (actor_id, total_amount)
  on conflict (user_id) do update
  set earnings_balance = public.wallet_accounts.earnings_balance + excluded.earnings_balance,
      updated_at = current_time_at;

  insert into public.wallet_transactions (user_id, kind, label, amount, status)
  values (
    actor_id,
    'earning',
    'Healthy plant earnings',
    total_amount,
    'completed'
  );

  return jsonb_build_object(
    'amount', total_amount,
    'awards', plant_awards,
    'plants', plant_progress
  );
end;
$$;

revoke all on function public.user_accrue_healthy_plant_earnings()
  from public, anon;
grant execute on function public.user_accrue_healthy_plant_earnings()
  to authenticated;

-- Die only when care clock exists and grace expired (growing/harvestable/completed).
create or replace function public.user_resolve_dead_plants()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  current_time_at timestamptz := clock_timestamp();
  grace_seconds double precision := public.plant_care_death_grace_seconds()::double precision;
  dead_plants jsonb := '[]'::jsonb;
  purchase_row record;
  overlay_at timestamptz;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  for purchase_row in
    select
      purchase.id,
      purchase.package_name,
      garden_status.overlay_due_at
    from public.plant_purchases purchase
    left join public.plant_garden_status garden_status
      on garden_status.purchase_id = purchase.id
     and garden_status.user_id = actor_id
    where purchase.user_id = actor_id
      and purchase.status in ('growing', 'harvestable', 'completed')
    order by purchase.purchased_at, purchase.id
    for update of purchase
  loop
    overlay_at := purchase_row.overlay_due_at;
    -- No care clock yet (never claimed) → cannot die from neglect.
    if overlay_at is null then
      continue;
    end if;

    if current_time_at < overlay_at + make_interval(secs => grace_seconds) then
      continue;
    end if;

    update public.plant_purchases
    set status = 'dead',
        completed_at = coalesce(completed_at, current_time_at)
    where id = purchase_row.id
      and user_id = actor_id
      and status in ('growing', 'harvestable', 'completed');

    if found then
      dead_plants := dead_plants || jsonb_build_array(
        jsonb_build_object(
          'purchaseId', purchase_row.id,
          'packageName', purchase_row.package_name
        )
      );
    end if;
  end loop;

  return jsonb_build_object('plants', dead_plants);
end;
$$;

revoke all on function public.user_resolve_dead_plants()
  from public, anon;
grant execute on function public.user_resolve_dead_plants()
  to authenticated;

-- Discard: require a real care clock (no purchase-time invent).
create or replace function public.user_discard_dead_plant(p_purchase_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  current_time_at timestamptz := clock_timestamp();
  grace_seconds double precision := public.plant_care_death_grace_seconds()::double precision;
  purchase_row public.plant_purchases%rowtype;
  overlay_at timestamptz;
  package_label text;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_purchase_id is null then
    raise exception 'Plant purchase is required' using errcode = '22023';
  end if;

  select *
    into purchase_row
  from public.plant_purchases
  where id = p_purchase_id
    and user_id = actor_id
  for update;

  if not found then
    raise exception 'Plant not found' using errcode = 'P0002';
  end if;

  if purchase_row.status = 'cancelled' then
    return jsonb_build_object(
      'purchaseId', purchase_row.id,
      'packageName', purchase_row.package_name,
      'removed', true
    );
  end if;

  if purchase_row.status <> 'dead' then
    if purchase_row.status not in ('growing', 'harvestable', 'completed') then
      raise exception 'Only sealed or dead plants can be discarded' using errcode = '22023';
    end if;

    select garden_status.overlay_due_at
      into overlay_at
    from public.plant_garden_status garden_status
    where garden_status.purchase_id = purchase_row.id
      and garden_status.user_id = actor_id;

    if overlay_at is null then
      raise exception 'Plant care has not started yet' using errcode = '22023';
    end if;

    if current_time_at < overlay_at + make_interval(secs => grace_seconds) then
      raise exception 'Plant is not sealed dead yet' using errcode = '22023';
    end if;
  end if;

  package_label := purchase_row.package_name;

  update public.plant_purchases
  set status = 'cancelled',
      completed_at = coalesce(completed_at, current_time_at)
  where id = purchase_row.id
    and user_id = actor_id;

  return jsonb_build_object(
    'purchaseId', purchase_row.id,
    'packageName', package_label,
    'removed', true
  );
end;
$$;

revoke all on function public.user_discard_dead_plant(uuid)
  from public, anon;
grant execute on function public.user_discard_dead_plant(uuid)
  to authenticated;

-- Backfill: claimed plants that never got a care clock start 10h after claim.
with claimed as (
  select distinct on (claim.plant_purchase_id)
    claim.plant_purchase_id,
    claim.user_id,
    claim.claimed_at
  from public.harvest_claims claim
  join public.plant_purchases purchase
    on purchase.id = claim.plant_purchase_id
  where purchase.status in ('growing', 'harvestable', 'completed')
  order by claim.plant_purchase_id, claim.claimed_at asc
)
insert into public.plant_garden_status (
  purchase_id,
  user_id,
  overlay_kind,
  overlay_due_at
)
select
  claimed.plant_purchase_id,
  claimed.user_id,
  public.plant_overlay_kind(claimed.plant_purchase_id),
  claimed.claimed_at + make_interval(
    secs => public.plant_next_overlay_delay_seconds()::double precision
  )
from claimed
left join public.plant_garden_status garden_status
  on garden_status.purchase_id = claimed.plant_purchase_id
where garden_status.purchase_id is null
   or garden_status.overlay_due_at is null
on conflict (purchase_id) do update
set
  overlay_kind = coalesce(
    public.plant_garden_status.overlay_kind,
    excluded.overlay_kind
  ),
  overlay_due_at = coalesce(
    public.plant_garden_status.overlay_due_at,
    excluded.overlay_due_at
  ),
  updated_at = clock_timestamp()
where public.plant_garden_status.overlay_due_at is null;

commit;
