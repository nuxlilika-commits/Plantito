-- Track and display when a saved draft was last modified.
-- Requires migrationDB/admin/08_landing_page_draft_update_in_place.sql.

begin;

alter table public.landing_page_draft_versions
  add column if not exists updated_at timestamptz;

update public.landing_page_draft_versions
   set updated_at = created_at
 where updated_at is null;

alter table public.landing_page_draft_versions
  alter column updated_at set default now(),
  alter column updated_at set not null;

create or replace function public.update_landing_page_draft_version_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists landing_page_draft_versions_updated_at
  on public.landing_page_draft_versions;

create trigger landing_page_draft_versions_updated_at
before update on public.landing_page_draft_versions
for each row
execute function public.update_landing_page_draft_version_timestamp();

commit;
