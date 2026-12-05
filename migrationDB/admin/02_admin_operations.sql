-- Admin audit trail and guarded admin operations.
-- Run after migrationDB/users/01_identity.sql through 06_auth_trigger.sql,
-- then migrationDB/admin/01_admin_settings.sql.

begin;

create table if not exists public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  target_user_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(btrim(action)) between 1 and 100),
  entity_type text not null check (char_length(btrim(entity_type)) between 1 and 80),
  entity_id text,
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object'),
  occurred_at timestamptz not null default now()
);

create index if not exists admin_audit_events_actor_occurred_idx
  on public.admin_audit_events (actor_id, occurred_at desc);
create index if not exists admin_audit_events_target_occurred_idx
  on public.admin_audit_events (target_user_id, occurred_at desc);

alter table public.admin_audit_events enable row level security;
revoke all on public.admin_audit_events from anon, authenticated;

drop policy if exists admin_audit_events_admin_read on public.admin_audit_events;
create policy admin_audit_events_admin_read on public.admin_audit_events
  for select to authenticated
  using ((select public.is_admin()));

grant select on public.admin_audit_events to authenticated;

create or replace function public.admin_set_member_status(
  p_target_user_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_status text;
  target_role text;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('inactive', 'active', 'suspended') then
    raise exception 'Invalid member status' using errcode = '22023';
  end if;

  select status, role
    into previous_status, target_role
  from public.profiles
  where id = p_target_user_id
  for update;

  if not found then
    raise exception 'Member profile not found' using errcode = 'P0002';
  end if;

  if target_role <> 'member' then
    raise exception 'Only member accounts can be changed here' using errcode = '42501';
  end if;

  if previous_status = p_status then
    return;
  end if;

  update public.profiles
  set status = p_status
  where id = p_target_user_id;

  insert into public.admin_audit_events (
    actor_id, target_user_id, action, entity_type, entity_id, details
  )
  values (
    (select auth.uid()),
    p_target_user_id,
    'member.status_changed',
    'profile',
    p_target_user_id::text,
    jsonb_build_object('from', previous_status, 'to', p_status)
  );
end;
$$;

create or replace function public.admin_review_deposit(
  p_request_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.deposit_requests%rowtype;
  clean_note text;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_decision is null or p_decision not in ('confirmed', 'rejected') then
    raise exception 'Invalid deposit decision' using errcode = '22023';
  end if;

  clean_note := nullif(btrim(coalesce(p_note, '')), '');
  if p_decision = 'rejected' and clean_note is null then
    raise exception 'A rejection note is required' using errcode = '22023';
  end if;

  select *
    into request_row
  from public.deposit_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Deposit request not found' using errcode = 'P0002';
  end if;

  if request_row.status <> 'pending' then
    raise exception 'Deposit request has already been reviewed' using errcode = '55000';
  end if;

  update public.deposit_requests
  set status = p_decision,
      reviewed_at = now(),
      reviewed_by = (select auth.uid()),
      note = clean_note
  where id = request_row.id;

  if p_decision = 'confirmed' then
    insert into public.wallet_accounts as current_wallet (user_id, deposit_balance)
    values (request_row.user_id, request_row.amount)
    on conflict (user_id) do update
      set deposit_balance = current_wallet.deposit_balance + excluded.deposit_balance,
          updated_at = now();
  end if;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, deposit_request_id
  )
  values (
    request_row.user_id,
    'deposit',
    'Deposit request ' || request_row.id::text,
    request_row.amount,
    case when p_decision = 'confirmed' then 'completed' else 'rejected' end,
    request_row.id
  )
  on conflict (deposit_request_id) do update
    set status = excluded.status;

  insert into public.admin_audit_events (
    actor_id, target_user_id, action, entity_type, entity_id, details
  )
  values (
    (select auth.uid()),
    request_row.user_id,
    'deposit.' || p_decision,
    'deposit_request',
    request_row.id::text,
    jsonb_build_object('amount', request_row.amount, 'note', clean_note)
  );
end;
$$;

create or replace function public.admin_review_withdrawal(
  p_request_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.withdrawal_requests%rowtype;
  clean_note text;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid withdrawal decision' using errcode = '22023';
  end if;

  clean_note := nullif(btrim(coalesce(p_note, '')), '');
  if p_decision = 'rejected' and clean_note is null then
    raise exception 'A rejection note is required' using errcode = '22023';
  end if;

  select *
    into request_row
  from public.withdrawal_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Withdrawal request not found' using errcode = 'P0002';
  end if;

  if request_row.status <> 'pending' then
    raise exception 'Withdrawal request has already been reviewed' using errcode = '55000';
  end if;

  update public.withdrawal_requests
  set status = p_decision,
      reviewed_at = now(),
      reviewed_by = (select auth.uid()),
      note = clean_note
  where id = request_row.id;

  if p_decision = 'rejected' then
    insert into public.wallet_accounts as current_wallet (user_id, earnings_balance)
    values (request_row.user_id, request_row.amount)
    on conflict (user_id) do update
      set earnings_balance = current_wallet.earnings_balance + excluded.earnings_balance,
          updated_at = now();
  end if;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, withdrawal_request_id
  )
  values (
    request_row.user_id,
    'withdrawal',
    'Withdrawal request ' || request_row.id::text,
    -request_row.amount,
    case when p_decision = 'approved' then 'completed' else 'rejected' end,
    request_row.id
  )
  on conflict (withdrawal_request_id) do update
    set status = excluded.status;

  insert into public.admin_audit_events (
    actor_id, target_user_id, action, entity_type, entity_id, details
  )
  values (
    (select auth.uid()),
    request_row.user_id,
    'withdrawal.' || p_decision,
    'withdrawal_request',
    request_row.id::text,
    jsonb_build_object('amount', request_row.amount, 'note', clean_note)
  );
end;
$$;

revoke all on function public.admin_set_member_status(uuid, text) from public, anon;
revoke all on function public.admin_review_deposit(uuid, text, text) from public, anon;
revoke all on function public.admin_review_withdrawal(uuid, text, text) from public, anon;

grant execute on function public.admin_set_member_status(uuid, text) to authenticated;
grant execute on function public.admin_review_deposit(uuid, text, text) to authenticated;
grant execute on function public.admin_review_withdrawal(uuid, text, text) to authenticated;

commit;
