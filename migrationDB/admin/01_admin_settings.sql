-- Admin console settings and per-admin display preferences.
-- Requires migrationDB/users/01_identity.sql.
-- No settings rows are seeded; insert values when the admin saves settings.

begin;

create table if not exists public.admin_portal_settings (
  id smallint primary key default 1 check (id = 1),
  brand_name text not null default 'Plantito'
    check (char_length(btrim(brand_name)) between 1 and 100),
  support_email text not null default 'support@plantito.com'
    check (char_length(btrim(support_email)) between 3 and 254),
  timezone text not null default 'Asia/Manila',
  locale text not null default 'en-PH',
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.withdrawal_schedule_settings (
  id smallint primary key default 1 check (id = 1),
  is_open boolean not null default true,
  schedule_mode text not null default 'specific'
    check (schedule_mode in ('everyday', 'specific', 'target')),
  available_weekdays text[] not null default array['monday', 'wednesday', 'friday'],
  target_date date,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  check (available_weekdays <@ array[
    'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'
  ]::text[]),
  check (schedule_mode <> 'specific' or cardinality(available_weekdays) > 0),
  check (schedule_mode <> 'target' or target_date is not null)
);

create table if not exists public.admin_user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  theme_id text not null default 'cyan-lime'
    check (theme_id in ('cyan-lime', 'violet-night', 'slate-light', 'steel-mist')),
  compact_ui boolean not null default false,
  reduce_motion boolean not null default false,
  updated_at timestamptz not null default now()
);

drop trigger if exists admin_portal_settings_set_updated_at on public.admin_portal_settings;
create trigger admin_portal_settings_set_updated_at
  before update on public.admin_portal_settings
  for each row execute function public.set_updated_at();

drop trigger if exists withdrawal_schedule_settings_set_updated_at on public.withdrawal_schedule_settings;
create trigger withdrawal_schedule_settings_set_updated_at
  before update on public.withdrawal_schedule_settings
  for each row execute function public.set_updated_at();

drop trigger if exists admin_user_preferences_set_updated_at on public.admin_user_preferences;
create trigger admin_user_preferences_set_updated_at
  before update on public.admin_user_preferences
  for each row execute function public.set_updated_at();

alter table public.admin_portal_settings enable row level security;
alter table public.withdrawal_schedule_settings enable row level security;
alter table public.admin_user_preferences enable row level security;

revoke all on public.admin_portal_settings, public.withdrawal_schedule_settings,
  public.admin_user_preferences
from anon, authenticated;

drop policy if exists admin_portal_settings_admin_manage on public.admin_portal_settings;
create policy admin_portal_settings_admin_manage on public.admin_portal_settings
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists withdrawal_schedule_settings_admin_manage on public.withdrawal_schedule_settings;
create policy withdrawal_schedule_settings_admin_manage on public.withdrawal_schedule_settings
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists admin_user_preferences_own_manage on public.admin_user_preferences;
create policy admin_user_preferences_own_manage on public.admin_user_preferences
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_admin()))
  with check (user_id = (select auth.uid()) and (select public.is_admin()));

grant select, insert, update on public.admin_portal_settings,
  public.withdrawal_schedule_settings
to authenticated;
grant select, insert, update on public.admin_user_preferences to authenticated;

commit;
