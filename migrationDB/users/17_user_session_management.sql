-- Authenticated users can list and revoke only their own Supabase Auth sessions.

begin;

create or replace function public.list_my_auth_sessions()
returns table (
  session_id uuid,
  created_at timestamptz,
  refreshed_at timestamptz,
  user_agent text,
  is_current boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.created_at,
    s.refreshed_at,
    s.user_agent,
    coalesce(
      s.id = nullif((select auth.jwt() ->> 'session_id'), '')::uuid,
      false
    )
  from auth.sessions as s
  where s.user_id = (select auth.uid())
    and (s.not_after is null or s.not_after > now())
  order by s.refreshed_at desc nulls last, s.created_at desc;
$$;

create or replace function public.revoke_my_auth_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_session_id is null then
    raise exception 'Session ID is required' using errcode = '22023';
  end if;

  if p_session_id = nullif((select auth.jwt() ->> 'session_id'), '')::uuid then
    raise exception 'Sign out this device from account settings' using errcode = '22023';
  end if;

  delete from auth.sessions as s
  where s.id = p_session_id
    and s.user_id = (select auth.uid())
    and (s.not_after is null or s.not_after > now());

  if not found then
    raise exception 'Session not found or already expired' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.list_my_auth_sessions() from public, anon;
revoke all on function public.revoke_my_auth_session(uuid) from public, anon;
grant execute on function public.list_my_auth_sessions() to authenticated;
grant execute on function public.revoke_my_auth_session(uuid) to authenticated;

commit;
