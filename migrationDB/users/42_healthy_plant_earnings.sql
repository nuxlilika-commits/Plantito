-- Award one peso for each ten healthy minutes per plant.
-- Requires users/03_wallet.sql, users/04_plant_growth.sql, and users/41_garden_status.sql.

begin;

create table if not exists public.plant_earnings_progress (
  purchase_id uuid primary key references public.plant_purchases (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  paid_intervals bigint not null default 0 check (paid_intervals >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists plant_earnings_progress_user_idx
  on public.plant_earnings_progress (user_id);

alter table public.plant_earnings_progress enable row level security;
revoke all on public.plant_earnings_progress from anon, authenticated;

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

revoke all on function public.plant_overlay_kind(uuid) from public, anon, authenticated;
revoke all on function public.plant_overlay_delay_seconds(uuid) from public, anon, authenticated;

drop function if exists public.user_accrue_healthy_plant_earnings();

create function public.user_accrue_healthy_plant_earnings()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  current_time_at timestamptz := clock_timestamp();
  purchase_row record;
  garden_status_row public.plant_garden_status%rowtype;
  overlay_kind text;
  overlay_at timestamptz;
  resolved_at timestamptz;
  eligible_seconds numeric;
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
    insert into public.plant_earnings_progress (purchase_id, user_id)
    values (purchase_row.id, actor_id)
    on conflict (purchase_id) do nothing;

    select progress.paid_intervals
      into already_paid_intervals
    from public.plant_earnings_progress progress
    where progress.purchase_id = purchase_row.id
      and progress.user_id = actor_id
    for update;

    overlay_kind := public.plant_overlay_kind(purchase_row.id);
    overlay_at := purchase_row.purchased_at
      + make_interval(
          secs => public.plant_overlay_delay_seconds(purchase_row.id)::double precision
        );

    select *
      into garden_status_row
    from public.plant_garden_status garden_status
    where garden_status.purchase_id = purchase_row.id
      and garden_status.user_id = actor_id;

    resolved_at := case overlay_kind
      when 'pruning' then garden_status_row.pruned_at
      when 'pesticide' then garden_status_row.pesticide_at
      when 'watering' then garden_status_row.watered_at
      else null
    end;

    eligible_seconds := greatest(
      0::numeric,
      least(
        extract(epoch from (current_time_at - purchase_row.purchased_at))::numeric,
        extract(epoch from (overlay_at - purchase_row.purchased_at))::numeric
      )
    );

    if resolved_at is not null then
      eligible_seconds := eligible_seconds + greatest(
        0::numeric,
        extract(epoch from (
          current_time_at - greatest(overlay_at, resolved_at)
        ))::numeric
      );
    end if;

    eligible_intervals := floor(eligible_seconds / 600)::bigint;
    progress_seconds := mod(eligible_seconds, 600);
    plant_is_healthy := current_time_at < overlay_at
      or (
        resolved_at is not null
        and current_time_at >= greatest(overlay_at, resolved_at)
      );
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
    set paid_intervals = greatest(already_paid_intervals, eligible_intervals),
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

revoke all on function public.user_accrue_healthy_plant_earnings() from public, anon;
grant execute on function public.user_accrue_healthy_plant_earnings() to authenticated;

commit;
