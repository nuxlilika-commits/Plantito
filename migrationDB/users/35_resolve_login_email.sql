-- Allow member sign-in with email or username.
-- Resolves usernames to auth.users.email for signInWithPassword.

begin;

create or replace function public.resolve_login_email(p_identifier text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_raw text := btrim(coalesce(p_identifier, ''));
  v_id text;
  v_email text;
begin
  if v_raw = '' then
    return null;
  end if;

  -- Strip a leading @ from usernames.
  v_id := lower(regexp_replace(v_raw, '^@+', ''));

  if v_id = '' then
    return null;
  end if;

  -- Email-shaped identifiers pass through normalized.
  if position('@' in v_id) > 1 then
    return v_id;
  end if;

  select auth_user.email
  into v_email
  from public.profiles as profile
  join auth.users as auth_user on auth_user.id = profile.id
  where lower(profile.username) = v_id
  limit 1;

  return v_email;
end;
$$;

revoke all on function public.resolve_login_email(text) from public;
grant execute on function public.resolve_login_email(text) to anon, authenticated;

comment on function public.resolve_login_email(text) is
  'Maps an email or username to the auth email used for password sign-in.';

commit;
