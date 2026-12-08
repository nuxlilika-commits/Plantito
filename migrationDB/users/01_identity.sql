-- Identity and shared authorization helpers.
-- Run numbered migration files in order. This creates schema only; it does not
-- import browser localStorage data or replace the app's localStorage adapters.
-- Referral data is intentionally excluded.
--
-- After a user signs up, grant an administrator role from the SQL Editor:
-- update public.profiles set role = 'admin' where id = '<auth.users UUID>';

begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (char_length(btrim(username)) between 2 and 40),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  phone text,
  role text not null default 'member' check (role in ('member', 'admin')),
  status text not null default 'inactive' check (status in ('inactive', 'active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_active_at timestamptz
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;

drop policy if exists profiles_read_own_or_admin on public.profiles;
create policy profiles_read_own_or_admin on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update_own_or_admin on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

grant select on public.profiles to authenticated;
grant update (username, display_name, phone, avatar_url) on public.profiles to authenticated;

commit;
