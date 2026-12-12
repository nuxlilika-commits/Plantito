-- Schedule a new random plant overlay 15 minutes after each resolved overlay.
-- Requires users/41_garden_status.sql and users/42_healthy_plant_earnings.sql.

begin;

alter table public.plant_garden_status
  add column if not exists overlay_kind text,
  add column if not exists overlay_due_at timestamptz;

revoke insert, update on public.plant_garden_status from authenticated;
grant select on public.plant_garden_status to authenticated;

alter table public.plant_earnings_progress
  add column if not exists healthy_seconds numeric not null default 0,
  add column if not exists last_accrued_at timestamptz;

create or replace function public.plant_overlay_kind(p_purchase_id uuid)
returns text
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

  case mod(seed, 3)
    when 0 then return 'pruning';
    when 1 then return 'pesticide';
    else return 'watering';
  end case;
end;
$$;

create or replace function public.plant_overlay_delay_seconds(p_purchase_id uuid)
returns numeric
language plpgsql
immutable
strict
set search_path = ''
as $$
begin
  return 900;
end;
$$;

revoke all on function public.plant_overlay_kind(uuid)
  from public, anon, authenticated;
revoke all on function public.plant_overlay_delay_seconds(uuid)
  from public, anon, authenticated;

with legacy_status as (
  select
    garden_status.purchase_id,
    garden_status.overlay_kind,
    garden_status.overlay_due_at,
    public.plant_overlay_kind(garden_status.purchase_id) as initial_kind,
    purchase.purchased_at
      + make_interval(
          secs => public.plant_overlay_delay_seconds(garden_status.purchase_id)::double precision
        ) as first_overlay_at,
    case public.plant_overlay_kind(garden_status.purchase_id)
      when 'pruning' then garden_status.pruned_at
      when 'pesticide' then garden_status.pesticide_at
      when 'watering' then garden_status.watered_at
    end as first_resolved_at
  from public.plant_garden_status garden_status
  join public.plant_purchases purchase
    on purchase.id = garden_status.purchase_id
)
update public.plant_garden_status garden_status
set
  overlay_kind = coalesce(
    legacy_status.overlay_kind,
    case
      when legacy_status.first_resolved_at is null then legacy_status.initial_kind
      else case floor(random() * 3)::integer
        when 0 then 'pruning'
        when 1 then 'pesticide'
        else 'watering'
      end
    end
  ),
  overlay_due_at = coalesce(
    legacy_status.overlay_due_at,
    case
      when legacy_status.first_resolved_at is null then legacy_status.first_overlay_at
      else greatest(legacy_status.first_overlay_at, legacy_status.first_resolved_at)
        + interval '15 minutes'
    end
  )
from legacy_status
where garden_status.purchase_id = legacy_status.purchase_id;

with legacy_progress as (
  select
    progress.purchase_id,
    progress.paid_intervals,
    purchase.purchased_at,
    clock.current_time_at,
    purchase.purchased_at
      + make_interval(
          secs => public.plant_overlay_delay_seconds(purchase.id)::double precision
        ) as first_overlay_at,
    case public.plant_overlay_kind(purchase.id)
      when 'pruning' then garden_status.pruned_at
      when 'pesticide' then garden_status.pesticide_at
      when 'watering' then garden_status.watered_at
    end as first_resolved_at
  from public.plant_earnings_progress progress
  join public.plant_purchases purchase
    on purchase.id = progress.purchase_id
  left join public.plant_garden_status garden_status
    on garden_status.purchase_id = purchase.id
   and garden_status.user_id = progress.user_id
  cross join (select clock_timestamp() as current_time_at) clock
)
update public.plant_earnings_progress progress
set
  healthy_seconds = greatest(
    progress.healthy_seconds,
    legacy_progress.paid_intervals * 600::numeric,
    greatest(
      0::numeric,
      extract(epoch from (
        least(legacy_progress.current_time_at, legacy_progress.first_overlay_at)
          - legacy_progress.purchased_at
      ))::numeric
    ) + case
      when legacy_progress.first_resolved_at is null then 0::numeric
      else greatest(
        0::numeric,
        extract(epoch from (
          least(
            legacy_progress.current_time_at,
            greatest(
              legacy_progress.first_overlay_at,
              legacy_progress.first_resolved_at
            ) + interval '15 minutes'
          )
              - greatest(
                  legacy_progress.first_overlay_at,
                  legacy_progress.first_resolved_at
                )
        ))::numeric
      )
    end
  ),
  last_accrued_at = coalesce(
    progress.last_accrued_at,
    legacy_progress.current_time_at
  )
from legacy_progress
where progress.purchase_id = legacy_progress.purchase_id;

with new_progress as (
  select
    purchase.id as purchase_id,
    purchase.user_id,
    purchase.purchased_at,
    clock.current_time_at,
    purchase.purchased_at
      + make_interval(
          secs => public.plant_overlay_delay_seconds(purchase.id)::double precision
        ) as first_overlay_at,
    case public.plant_overlay_kind(purchase.id)
      when 'pruning' then garden_status.pruned_at
      when 'pesticide' then garden_status.pesticide_at
      when 'watering' then garden_status.watered_at
    end as first_resolved_at
  from public.plant_purchases purchase
  left join public.plant_garden_status garden_status
    on garden_status.purchase_id = purchase.id
   and garden_status.user_id = purchase.user_id
  cross join (select clock_timestamp() as current_time_at) clock
  where purchase.status in ('growing', 'harvestable', 'completed')
)
insert into public.plant_earnings_progress (
  purchase_id,
  user_id,
  paid_intervals,
  healthy_seconds,
  last_accrued_at
)
select
  purchase_id,
  user_id,
  0,
  greatest(
    0::numeric,
    extract(epoch from (
      least(current_time_at, first_overlay_at) - purchased_at
    ))::numeric
  ) + case
    when first_resolved_at is null then 0::numeric
    else greatest(
      0::numeric,
      extract(epoch from (
        least(
          current_time_at,
          greatest(first_overlay_at, first_resolved_at) + interval '15 minutes'
        ) - greatest(first_overlay_at, first_resolved_at)
      ))::numeric
    )
  end,
  current_time_at
from new_progress
on conflict (purchase_id) do nothing;

drop function if exists public.save_plant_garden_status(uuid, text);

create function public.save_plant_garden_status(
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

  select purchase.purchased_at
    into purchase_time
  from public.plant_purchases purchase
  where purchase.id = p_purchase_id
    and purchase.user_id = actor_id
  for update;

  if not found then
    raise exception 'Plant purchase not found';
  end if;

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
      least(current_time_at, current_overlay_at) - v_last_accrued_at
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
  next_overlay_at := current_time_at + interval '15 minutes';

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

drop function if exists public.user_accrue_healthy_plant_earnings();

create function public.user_accrue_healthy_plant_earnings()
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
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  for purchase_row in
    select purchase.id, purchase.package_name, purchase.purchased_at
    from public.plant_purchases purchase
    where purchase.user_id = actor_id
      and purchase.status in ('growing', 'harvestable', 'completed')
    order by purchase.purchased_at, purchase.id
  loop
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

    overlay_at := coalesce(
      garden_status_row.overlay_due_at,
      purchase_row.purchased_at + make_interval(
        secs => public.plant_overlay_delay_seconds(purchase_row.id)::double precision
      )
    );

    v_additional_healthy_seconds := greatest(
      0::numeric,
      extract(epoch from (
        least(current_time_at, overlay_at) - v_last_accrued_at
      ))::numeric
    );
    v_healthy_seconds := v_healthy_seconds + v_additional_healthy_seconds;
    eligible_intervals := floor(v_healthy_seconds / 600)::bigint;
    progress_seconds := mod(v_healthy_seconds, 600);
    plant_is_healthy := current_time_at < overlay_at;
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

commit;
