-- Supabase Auth signup trigger.
-- Run after all numbered schema files so the profile, wallet, and plant
-- progress tables exist before the trigger handles a new signup.

begin;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_username text;
  username_base text;
  profile_name text;
begin
  username_base := nullif(trim(both '-' from lower(regexp_replace(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'member'
  ), '[^a-z0-9_-]+', '-', 'g'))), '');
  profile_username := left(coalesce(username_base, 'member'), 40);
  profile_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    profile_username
  );

  begin
    insert into public.profiles (id, username, display_name, phone)
    values (new.id, profile_username, profile_name, new.phone)
    on conflict (id) do nothing;
  exception when unique_violation then
    profile_username := left(coalesce(username_base, 'member'), 30)
      || '-' || left(new.id::text, 8);
    insert into public.profiles (id, username, display_name, phone)
    values (new.id, profile_username, profile_name, new.phone)
    on conflict (id) do nothing;
  end;

  insert into public.wallet_accounts (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.plant_progress (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

commit;
