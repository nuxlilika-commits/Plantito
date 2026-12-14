-- Remove a dead (or death-eligible) plant from the member garden so they can
-- buy that package again. Uses cancelled status to avoid harvest_claims FK deletes.
-- Requires users/47_plant_death_from_neglected_care.sql.

begin;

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
    if purchase_row.status not in ('growing', 'harvestable') then
      raise exception 'Only dead plants can be discarded' using errcode = '22023';
    end if;

    select garden_status.overlay_due_at
      into overlay_at
    from public.plant_garden_status garden_status
    where garden_status.purchase_id = purchase_row.id
      and garden_status.user_id = actor_id;

    overlay_at := coalesce(
      overlay_at,
      purchase_row.purchased_at + make_interval(
        secs => public.plant_overlay_delay_seconds(purchase_row.id)::double precision
      )
    );

    if current_time_at < overlay_at + make_interval(secs => grace_seconds) then
      raise exception 'Plant is not dead yet' using errcode = '22023';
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

commit;