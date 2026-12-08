-- Completed deposit/withdrawal activity should count on review day, not request day.
-- Pending wallet_transactions keep created_at = request time; on approve/reject-complete
-- we stamp created_at to now() so heatmaps and daily admin stats align with reviewed_at.

begin;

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
  reviewed_ts timestamptz := now();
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
      reviewed_at = reviewed_ts,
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
    user_id, kind, label, amount, status, deposit_request_id, created_at
  )
  values (
    request_row.user_id,
    'deposit',
    'Deposit request ' || request_row.id::text,
    request_row.amount,
    case when p_decision = 'confirmed' then 'completed' else 'rejected' end,
    request_row.id,
    reviewed_ts
  )
  on conflict (deposit_request_id) do update
    set status = excluded.status,
        created_at = excluded.created_at;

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
  reviewed_ts timestamptz := now();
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
      reviewed_at = reviewed_ts,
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
    user_id, kind, label, amount, status, withdrawal_request_id, created_at
  )
  values (
    request_row.user_id,
    'withdrawal',
    'Withdrawal request ' || request_row.id::text,
    -request_row.amount,
    case when p_decision = 'approved' then 'completed' else 'rejected' end,
    request_row.id,
    reviewed_ts
  )
  on conflict (withdrawal_request_id) do update
    set status = excluded.status,
        created_at = excluded.created_at;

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

-- Align already-completed rows with their review timestamps.
update public.wallet_transactions as tx
set created_at = request.reviewed_at
from public.deposit_requests as request
where tx.deposit_request_id = request.id
  and tx.kind = 'deposit'
  and tx.status = 'completed'
  and request.reviewed_at is not null
  and tx.created_at is distinct from request.reviewed_at;

update public.wallet_transactions as tx
set created_at = request.reviewed_at
from public.withdrawal_requests as request
where tx.withdrawal_request_id = request.id
  and tx.kind = 'withdrawal'
  and tx.status = 'completed'
  and request.reviewed_at is not null
  and tx.created_at is distinct from request.reviewed_at;

revoke all on function public.admin_review_deposit(uuid, text, text) from public, anon;
revoke all on function public.admin_review_withdrawal(uuid, text, text) from public, anon;

grant execute on function public.admin_review_deposit(uuid, text, text) to authenticated;
grant execute on function public.admin_review_withdrawal(uuid, text, text) to authenticated;

commit;
