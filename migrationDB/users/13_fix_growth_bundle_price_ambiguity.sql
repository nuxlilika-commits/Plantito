-- Qualify package columns that conflict with variables in the bundle quote.

begin;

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

commit;
