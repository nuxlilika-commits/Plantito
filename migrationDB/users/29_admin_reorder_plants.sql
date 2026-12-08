-- Admin drag-reorder for plant catalog (user-facing sequence).

begin;

create or replace function public.admin_reorder_plants(p_species_ids text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_species_id text;
  idx integer := 0;
  next_order integer;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_species_ids is null or coalesce(array_length(p_species_ids, 1), 0) = 0 then
    raise exception 'Plant order is required' using errcode = '22023';
  end if;

  foreach v_species_id in array p_species_ids
  loop
    idx := idx + 1;
    next_order := idx * 10;

    update public.plant_species
    set sort_order = next_order
    where id = btrim(v_species_id);

    if not found then
      raise exception 'Plant was not found' using errcode = 'P0002';
    end if;

    update public.investment_packages
    set sort_order = next_order + 1
    where investment_packages.species_id = btrim(v_species_id);
  end loop;
end;
$$;

revoke all on function public.admin_reorder_plants(text[]) from public;
grant execute on function public.admin_reorder_plants(text[]) to authenticated;

-- New plants append to the end of the admin/member sequence.
create or replace function public.admin_create_plant(
  p_name text,
  p_unlock_level integer,
  p_description text,
  p_skin text,
  p_image_url text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_id text;
  next_sort integer;
  clean_name text := btrim(coalesce(p_name, ''));
  clean_description text := btrim(coalesce(p_description, ''));
  clean_image text := nullif(btrim(coalesce(p_image_url, '')), '');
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

  select coalesce(max(sort_order), 0) + 10
    into next_sort
  from public.plant_species;

  insert into public.plant_species (
    id, name, description, skin, unlock_level, enabled, sort_order, image_url
  )
  values (
    next_id,
    clean_name,
    coalesce(nullif(clean_description, ''), clean_name || ' plant.'),
    p_skin,
    p_unlock_level,
    true,
    next_sort,
    clean_image
  );

  insert into public.investment_packages (
    id, species_id, name, description, duration_minutes, price,
    growth_percent, earnings_percent, growth_stage, sort_order, image_url
  )
  values (
    'pkg-p' || next_id || '-mature',
    next_id,
    clean_name,
    clean_name || ' plant package.',
    1,
    500,
    100,
    10,
    'mature',
    next_sort + 1,
    clean_image
  );

  return next_id;
end;
$$;

commit;
