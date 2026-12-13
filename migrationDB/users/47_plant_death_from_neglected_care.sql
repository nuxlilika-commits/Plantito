-- Plants that miss care past a grace window die, leave the garden, and can be
-- purchased again. Requires users/46_random_plant_overlay_delay.sql.

begin;

alter table public.plant_purchases
  drop constraint if exists plant_purchases_status_check;

alter table public.plant_purchases
  add constraint plant_purchases_status_check
  check (
    status = any (
      array[
        'growing'::text,
        'harvestable'::text,
        'completed'::text,
        'cancelled'::text,
        'dead'::text
      ]
    )
  );

-- Seconds after overlay_due_at before an uncared plant dies.
-- Kept short for verification; raise after the death flow is confirmed.
create or replace function public.plant_care_death_grace_seconds()
returns numeric
language sql
immutable
set search_path = ''
as $$
  select 60::numeric; -- 1 minute (temporary test value)
$$;

revoke all on function public.plant_care_death_grace_seconds()
  from public, anon, authenticated;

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
      purchase.purchased_at,
      garden_status.overlay_due_at
    from public.plant_purchases purchase
    left join public.plant_garden_status garden_status
      on garden_status.purchase_id = purchase.id
     and garden_status.user_id = actor_id
    where purchase.user_id = actor_id
      and purchase.status in ('growing', 'harvestable')
    order by purchase.purchased_at, purchase.id
    for update of purchase
  loop
    overlay_at := coalesce(
      purchase_row.overlay_due_at,
      purchase_row.purchased_at + make_interval(
        secs => public.plant_overlay_delay_seconds(purchase_row.id)::double precision
      )
    );

    if current_time_at < overlay_at + make_interval(secs => grace_seconds) then
      continue;
    end if;

    update public.plant_purchases
    set status = 'dead',
        completed_at = coalesce(completed_at, current_time_at)
    where id = purchase_row.id
      and user_id = actor_id
      and status in ('growing', 'harvestable');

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

commit;
