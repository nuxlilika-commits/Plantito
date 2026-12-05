-- Admin-managed public landing page content and media.
-- Requires migrationDB/users/01_identity.sql for public.is_admin().

begin;

create table if not exists public.landing_page_drafts (
  id smallint primary key default 1 check (id = 1),
  content jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.landing_page_published (
  id smallint primary key default 1 check (id = 1),
  content jsonb not null,
  published_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz not null default now()
);

drop trigger if exists landing_page_drafts_set_updated_at
  on public.landing_page_drafts;
create trigger landing_page_drafts_set_updated_at
  before update on public.landing_page_drafts
  for each row execute function public.set_updated_at();

alter table public.landing_page_drafts enable row level security;
alter table public.landing_page_published enable row level security;

revoke all on public.landing_page_drafts, public.landing_page_published
  from anon, authenticated;
grant select, insert, update, delete on public.landing_page_drafts
  to authenticated;
grant select on public.landing_page_published to anon, authenticated;

drop policy if exists landing_page_drafts_admin_manage
  on public.landing_page_drafts;
create policy landing_page_drafts_admin_manage
  on public.landing_page_drafts
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists landing_page_published_public_read
  on public.landing_page_published;
create policy landing_page_published_public_read
  on public.landing_page_published
  for select to anon, authenticated
  using (id = 1);

create or replace function public.publish_landing_page_draft()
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
    from public.landing_page_drafts
    where id = 1;

  if draft_content is null then
    raise exception 'Save a landing page draft before publishing.';
  end if;

  insert into public.landing_page_published (
    id,
    content,
    published_by,
    published_at
  )
  values (1, draft_content, (select auth.uid()), now())
  on conflict (id) do update
    set content = excluded.content,
        published_by = excluded.published_by,
        published_at = excluded.published_at;
end;
$$;

revoke all on function public.publish_landing_page_draft()
  from public, anon, authenticated;
grant execute on function public.publish_landing_page_draft()
  to authenticated;

insert into public.landing_page_drafts (id, content)
values (
  1,
  $${
    "brandName": "Plantito",
    "font": "sans",
    "colors": {
      "background": "#020617",
      "surface": "#0f172a",
      "text": "#f1f5f9",
      "accent": "#22d3ee"
    },
    "sections": [
      {
        "id": "welcome",
        "type": "hero",
        "title": "Grow with Plantito",
        "body": "Follow your plant's growth journey, from starting a plan to harvest.",
        "mediaUrl": "",
        "buttonLabel": "Get started",
        "buttonHref": "/user/auth/register"
      },
      {
        "id": "how-it-works",
        "type": "features",
        "title": "How it works",
        "body": "Choose a plan\nFollow your plant's progress\nHarvest when it's ready",
        "mediaUrl": "",
        "buttonLabel": "",
        "buttonHref": ""
      },
      {
        "id": "get-started",
        "type": "cta",
        "title": "Start growing today",
        "body": "Create an account to explore the Plantito experience.",
        "mediaUrl": "",
        "buttonLabel": "Create an account",
        "buttonHref": "/user/auth/register"
      }
    ]
  }$$::jsonb
)
on conflict (id) do nothing;

insert into public.landing_page_published (id, content)
select id, content
  from public.landing_page_drafts
 where id = 1
on conflict (id) do nothing;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values
  (
    'landing-page-images',
    'landing-page-images',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
  ),
  (
    'landing-page-videos',
    'landing-page-videos',
    true,
    52428800,
    array['video/mp4', 'video/webm', 'video/quicktime']
  )
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists landing_page_media_public_read on storage.objects;
create policy landing_page_media_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('landing-page-images', 'landing-page-videos'));

drop policy if exists landing_page_media_admin_insert on storage.objects;
create policy landing_page_media_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('landing-page-images', 'landing-page-videos')
    and (select public.is_admin())
  );

drop policy if exists landing_page_media_admin_update on storage.objects;
create policy landing_page_media_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id in ('landing-page-images', 'landing-page-videos')
    and (select public.is_admin())
  )
  with check (
    bucket_id in ('landing-page-images', 'landing-page-videos')
    and (select public.is_admin())
  );

drop policy if exists landing_page_media_admin_delete on storage.objects;
create policy landing_page_media_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('landing-page-images', 'landing-page-videos')
    and (select public.is_admin())
  );

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'landing_page_published'
  ) then
    execute 'alter publication supabase_realtime add table public.landing_page_published';
  end if;
end;
$$;

commit;
