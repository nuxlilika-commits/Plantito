-- Update a loaded draft version in place instead of adding another history row.
-- Requires migrationDB/admin/07_landing_page_draft_deduplicate.sql.

begin;

create function public.save_landing_page_draft(
  p_content jsonb,
  p_draft_id uuid
)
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

  if p_draft_id is not null then
    update public.landing_page_draft_versions
       set content = p_content
     where id = p_draft_id
    returning id into version_id;

    if version_id is null then
      raise exception 'Saved landing page draft not found.';
    end if;

    return version_id;
  end if;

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

revoke all on function public.save_landing_page_draft(jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.save_landing_page_draft(jsonb, uuid)
  to authenticated;

commit;
