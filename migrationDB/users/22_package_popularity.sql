-- Anonymized live package popularity for member plan browsing.
-- Requires users/04_plant_growth.sql.

begin;

create or replace function public.user_package_popularity()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_object_agg(counts.package_id, counts.n)
      from (
        select purchase.package_id, count(*)::int as n
        from public.plant_purchases purchase
        where purchase.package_id is not null
          and purchase.status in ('growing', 'harvestable')
        group by purchase.package_id
      ) counts
    ),
    '{}'::jsonb
  );
$$;

revoke all on function public.user_package_popularity() from public, anon;
grant execute on function public.user_package_popularity() to authenticated;

commit;
