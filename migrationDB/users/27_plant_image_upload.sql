-- Allow admin plant image uploads and store image_url on create.

begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'plant-images',
  'plant-images',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists plant_images_public_read on storage.objects;
create policy plant_images_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'plant-images');

drop policy if exists plant_images_admin_insert on storage.objects;
create policy plant_images_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'plant-images'
    and (select public.is_admin())
  );

drop policy if exists plant_images_admin_update on storage.objects;
create policy plant_images_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'plant-images'
    and (select public.is_admin())
  )
  with check (
    bucket_id = 'plant-images'
    and (select public.is_admin())
  );

drop policy if exists plant_images_admin_delete on storage.objects;
create policy plant_images_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'plant-images'
    and (select public.is_admin())
  );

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
    p_unlock_level * 10,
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
    p_unlock_level * 10 + 1,
    clean_image
  );

  return next_id;
end;
$$;

commit;
