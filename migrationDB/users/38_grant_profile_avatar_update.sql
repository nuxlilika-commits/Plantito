-- Allow members to persist avatar_url (column-level UPDATE grant).

begin;

grant update (username, display_name, phone, avatar_url)
  on public.profiles
  to authenticated;

commit;
