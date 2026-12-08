-- Minimum package investment is ₱500.

begin;

update public.investment_packages
set price = 500
where price < 500;

alter table public.investment_packages
  drop constraint if exists investment_packages_price_min;

alter table public.investment_packages
  add constraint investment_packages_price_min
  check (price >= 500);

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

  default_price := greatest(500, 100 * 5 * greatest(1, p_unlock_level));

  insert into public.investment_packages (
    id, species_id, name, description, duration_minutes, price,
    growth_percent, earnings_percent, growth_stage, sort_order
  )
  values (
    'pkg-p' || next_id || '-mature',
    next_id,
    clean_name,
    clean_name || ' plant package.',
    1,
    default_price,
    100,
    10,
    'mature',
    p_unlock_level * 10 + 1
  );

  return next_id;
end;
$$;

commit;
