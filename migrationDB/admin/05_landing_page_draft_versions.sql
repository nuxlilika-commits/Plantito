-- Keep an immutable, administrator-only history of saved landing page drafts.
-- Requires migrationDB/admin/04_landing_page_builder.sql.

begin;

create table if not exists public.landing_page_draft_versions (
  id uuid primary key default gen_random_uuid(),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists landing_page_draft_versions_created_at_idx
  on public.landing_page_draft_versions (created_at desc);

alter table public.landing_page_draft_versions enable row level security;
revoke all on public.landing_page_draft_versions from anon, authenticated;
grant select on public.landing_page_draft_versions to authenticated;

drop policy if exists landing_page_draft_versions_admin_read
  on public.landing_page_draft_versions;
create policy landing_page_draft_versions_admin_read
  on public.landing_page_draft_versions
  for select to authenticated
  using ((select public.is_admin()));

insert into public.landing_page_draft_versions (content, created_by, created_at)
select content, updated_by, updated_at
  from public.landing_page_drafts
 where id = 1
   and not exists (
     select 1 from public.landing_page_draft_versions
   );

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

  insert into public.landing_page_draft_versions (content, created_by)
  values (p_content, (select auth.uid()))
  returning id into version_id;

  return version_id;
end;
$$;

revoke all on function public.save_landing_page_draft(jsonb)
  from public, anon, authenticated;
grant execute on function public.save_landing_page_draft(jsonb)
  to authenticated;

create or replace function public.restore_landing_page_draft_version(
  p_draft_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft_content jsonb;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access is required.'
      using errcode = '42501';
  end if;

  select content
    into draft_content
    from public.landing_page_draft_versions
   where id = p_draft_id;

  if not found then
    raise exception 'Saved landing page draft not found.';
  end if;

  insert into public.landing_page_drafts (
    id,
    content,
    updated_by,
    updated_at
  )
  values (1, draft_content, (select auth.uid()), now())
  on conflict (id) do update
    set content = excluded.content,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.restore_landing_page_draft_version(uuid)
  from public, anon, authenticated;
grant execute on function public.restore_landing_page_draft_version(uuid)
  to authenticated;

commit;
