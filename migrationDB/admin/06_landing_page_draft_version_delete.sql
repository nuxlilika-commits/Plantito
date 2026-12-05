-- Allow administrators to remove individual saved landing page draft versions.
-- The current draft and published landing page are not affected.
-- Requires migrationDB/admin/05_landing_page_draft_versions.sql.

begin;

create or replace function public.delete_landing_page_draft_version(
  p_draft_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  delete from public.landing_page_draft_versions
   where id = p_draft_id;

  if not found then
    raise exception 'Saved landing page draft not found.';
  end if;
end;
$$;

revoke all on function public.delete_landing_page_draft_version(uuid)
  from public, anon, authenticated;
grant execute on function public.delete_landing_page_draft_version(uuid)
  to authenticated;

commit;
