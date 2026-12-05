-- Avoid creating duplicate history rows when the same landing page content is saved again.
-- Requires migrationDB/admin/05_landing_page_draft_versions.sql.

begin;

create or replace function public.save_landing_page_draft(p_content jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  version_id uuid;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  if p_content is null or jsonb_typeof(p_content) <> 'object' then
    raise exception 'Invalid landing page draft content.'
      using errcode = '22023';
  end if;

  insert into public.landing_page_drafts (
    id,
    content,
    updated_by,
    updated_at
  )
  values (1, p_content, (select auth.uid()), now())
  on conflict (id) do update
    set content = excluded.content,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;

  select id
    into version_id
    from public.landing_page_draft_versions
   where content = p_content
   order by created_at desc
   limit 1;

  if version_id is null then
    insert into public.landing_page_draft_versions (content, created_by)
    values (p_content, (select auth.uid()))
    returning id into version_id;
  end if;

  return version_id;
end;
$$;

revoke all on function public.save_landing_page_draft(jsonb)
  from public, anon, authenticated;
grant execute on function public.save_landing_page_draft(jsonb)
  to authenticated;

commit;
