-- Harden deposit receipts (private storage + path binding) and
-- enforce withdrawal schedule inside user_request_withdrawal.

begin;

-- ---------------------------------------------------------------------------
-- 1) Private deposit-receipts bucket + owner/admin reads
-- ---------------------------------------------------------------------------
update storage.buckets
set public = false
where id = 'deposit-receipts';

drop policy if exists deposit_receipts_public_read on storage.objects;

drop policy if exists deposit_receipts_member_select on storage.objects;
create policy deposit_receipts_member_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'deposit-receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists deposit_receipts_admin_select on storage.objects;
create policy deposit_receipts_admin_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'deposit-receipts'
    and (select public.is_admin())
  );

-- Normalize legacy public URLs to storage object paths where possible.
update public.deposit_requests
set receipt_url = substring(receipt_url from 'deposit-receipts/([^?]+)')
where receipt_url ~* 'deposit-receipts/';

-- ---------------------------------------------------------------------------
-- 2) Deposit RPC: require receipt under the caller's folder
-- ---------------------------------------------------------------------------
create or replace function public.user_request_deposit(
  p_amount numeric,
  p_payment_method_id text,
  p_reference text default '',
  p_receipt_url text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  method_row public.payment_methods%rowtype;
  request_id uuid;
  raw_receipt text := nullif(btrim(coalesce(p_receipt_url, '')), '');
  object_path text;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount < 500 then
    raise exception 'Minimum deposit amount is 500' using errcode = '22023';
  end if;

  if raw_receipt is null then
    raise exception 'Deposit receipt is required' using errcode = '22023';
  end if;

  if raw_receipt ~* '^https?://' then
    object_path := substring(raw_receipt from 'deposit-receipts/([^?]+)');
  else
    object_path := raw_receipt;
  end if;

  object_path := nullif(btrim(coalesce(object_path, '')), '');

  if object_path is null
     or position('/' in object_path) = 0
     or object_path ~ '[.]{2}|\\\\'
     or split_part(object_path, '/', 1) <> actor_id::text
  then
    raise exception 'Deposit receipt must be an uploaded file for this account'
      using errcode = '22023';
  end if;

  if not exists (
    select 1
    from storage.objects
    where bucket_id = 'deposit-receipts'
      and name = object_path
  ) then
    raise exception 'Deposit receipt file was not found' using errcode = 'P0002';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot submit deposits' using errcode = '42501';
  end if;

  perform public.assert_wallet_request_allowed('deposit');

  select *
    into method_row
  from public.payment_methods
  where id = p_payment_method_id
    and status = 'active';

  if not found then
    raise exception 'Payment method is unavailable' using errcode = '22023';
  end if;

  insert into public.deposit_requests (
    user_id, amount, payment_method_id, payment_method_name, reference, receipt_url
  )
  values (
    actor_id,
    round(p_amount, 2),
    method_row.id,
    method_row.name,
    coalesce(nullif(btrim(coalesce(p_reference, '')), ''), ''),
    object_path
  )
  returning id into request_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, deposit_request_id
  )
  values (
    actor_id,
    'deposit',
    method_row.name || ' deposit',
    round(p_amount, 2),
    'pending',
    request_id
  );

  return request_id;
end;
$$;

revoke all on function public.user_request_deposit(numeric, text, text, text) from public;
grant execute on function public.user_request_deposit(numeric, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Withdrawal schedule enforcement (server-side, Asia/Manila)
-- ---------------------------------------------------------------------------
create or replace function public.withdrawal_schedule_is_open_now()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  settings public.withdrawal_schedule_settings%rowtype;
  manila_ts timestamp;
  manila_date date;
  manila_weekday text;
begin
  select *
    into settings
  from public.withdrawal_schedule_settings
  where id = 1;

  if not found then
    return true;
  end if;

  if settings.is_open is not true then
    return false;
  end if;

  manila_ts := timezone('Asia/Manila', now());
  manila_date := manila_ts::date;
  manila_weekday := case extract(dow from manila_ts)::integer
    when 0 then 'sunday'
    when 1 then 'monday'
    when 2 then 'tuesday'
    when 3 then 'wednesday'
    when 4 then 'thursday'
    when 5 then 'friday'
    else 'saturday'
  end;

  if settings.schedule_mode = 'everyday' then
    return true;
  end if;

  if settings.schedule_mode = 'specific' then
    return coalesce(manila_weekday = any (settings.available_weekdays), false);
  end if;

  if settings.schedule_mode = 'target' then
    return settings.target_date is not null and settings.target_date = manila_date;
  end if;

  return false;
end;
$$;

revoke all on function public.withdrawal_schedule_is_open_now() from public;
grant execute on function public.withdrawal_schedule_is_open_now() to authenticated;

create or replace function public.user_request_withdrawal(
  p_amount numeric,
  p_payout_method_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  method_row public.user_payout_methods%rowtype;
  wallet_row public.wallet_accounts%rowtype;
  request_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Withdrawal amount must be greater than zero' using errcode = '22023';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot submit withdrawals' using errcode = '42501';
  end if;

  if not public.withdrawal_schedule_is_open_now() then
    raise exception 'Withdrawals are closed right now' using errcode = 'P0001';
  end if;

  perform public.assert_wallet_request_allowed('withdrawal');

  select *
    into method_row
  from public.user_payout_methods
  where id = p_payout_method_id
    and user_id = actor_id;

  if not found then
    raise exception 'Payout method not found' using errcode = 'P0002';
  end if;

  select *
    into wallet_row
  from public.wallet_accounts
  where user_id = actor_id
  for update;

  if not found then
    raise exception 'Wallet account not found' using errcode = 'P0002';
  end if;

  if wallet_row.earnings_balance < p_amount then
    raise exception 'Insufficient earnings balance' using errcode = '22023';
  end if;

  update public.wallet_accounts
  set earnings_balance = earnings_balance - round(p_amount, 2)
  where user_id = actor_id;

  insert into public.withdrawal_requests (
    user_id, amount, payout_method_id, payout_method_name, account_name, account_number
  )
  values (
    actor_id,
    round(p_amount, 2),
    method_row.id,
    method_row.name,
    method_row.account_name,
    method_row.account_number
  )
  returning id into request_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, withdrawal_request_id
  )
  values (
    actor_id,
    'withdrawal',
    method_row.name || ' withdrawal',
    -round(p_amount, 2),
    'pending',
    request_id
  );

  return request_id;
end;
$$;

revoke all on function public.user_request_withdrawal(numeric, uuid) from public;
grant execute on function public.user_request_withdrawal(numeric, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4) Least privilege on sensitive DEFINER helpers
-- ---------------------------------------------------------------------------
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('admin_create_plant', 'rls_auto_enable')
  loop
    execute format('revoke all on function %s from public, anon', fn.sig);
    if fn.sig::text like 'admin_create_plant%' then
      execute format('grant execute on function %s to authenticated', fn.sig);
    end if;
  end loop;
end;
$$;

commit;
