-- Allow administrators to delete a plant and its package rows.

begin;

create or replace function public.admin_delete_plant(p_species_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_id text := btrim(coalesce(p_species_id, ''));
  species_name text;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if clean_id = '' then
    raise exception 'Plant id is required' using errcode = '22023';
  end if;

  select name
    into species_name
  from public.plant_species
  where id = clean_id;

  if species_name is null then
    raise exception 'Plant was not found' using errcode = 'P0002';
  end if;

  delete from public.investment_packages
  where species_id = clean_id;

  delete from public.plant_species
  where id = clean_id;
end;
$$;

revoke all on function public.admin_delete_plant(text) from public;
grant execute on function public.admin_delete_plant(text) to authenticated;

commit;
