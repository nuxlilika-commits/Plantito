-- Limit deposit/withdrawal spam: 5-minute cooldown + max 3 pending per user.

begin;

create or replace function public.assert_wallet_request_allowed(p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  pending_count integer := 0;
  last_requested_at timestamptz;
  cooldown interval := interval '5 minutes';
  max_pending integer := 3;
  wait_seconds integer;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_kind not in ('deposit', 'withdrawal') then
    raise exception 'Invalid wallet request kind' using errcode = '22023';
  end if;

  if p_kind = 'deposit' then
    select count(*)::integer
      into pending_count
    from public.deposit_requests
    where user_id = actor_id
      and status = 'pending';

    select requested_at
      into last_requested_at
    from public.deposit_requests
    where user_id = actor_id
    order by requested_at desc
    limit 1;
  else
    select count(*)::integer
      into pending_count
    from public.withdrawal_requests
    where user_id = actor_id
      and status = 'pending';

    select requested_at
      into last_requested_at
    from public.withdrawal_requests
    where user_id = actor_id
    order by requested_at desc
    limit 1;
  end if;

  if pending_count >= max_pending then
    raise exception
      'You already have % pending % request(s). Wait for them to be reviewed before submitting another.',
      pending_count,
      p_kind
      using errcode = 'P0001';
  end if;

  if last_requested_at is not null
     and last_requested_at > now() - cooldown then
    wait_seconds := greatest(
      1,
      ceil(extract(epoch from (last_requested_at + cooldown - now())))::integer
    );
    raise exception
      'Please wait % second(s) before submitting another %.',
      wait_seconds,
      p_kind
      using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.assert_wallet_request_allowed(text) from public;
grant execute on function public.assert_wallet_request_allowed(text) to authenticated;

create or replace function public.user_wallet_request_gate(p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  pending_count integer := 0;
  last_requested_at timestamptz;
  cooldown interval := interval '5 minutes';
  max_pending integer := 3;
  cooldown_until timestamptz;
  seconds_remaining integer := 0;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_kind not in ('deposit', 'withdrawal') then
    raise exception 'Invalid wallet request kind' using errcode = '22023';
  end if;

  if p_kind = 'deposit' then
    select count(*)::integer
      into pending_count
    from public.deposit_requests
    where user_id = actor_id
      and status = 'pending';

    select requested_at
      into last_requested_at
    from public.deposit_requests
    where user_id = actor_id
    order by requested_at desc
    limit 1;
  else
    select count(*)::integer
      into pending_count
    from public.withdrawal_requests
    where user_id = actor_id
      and status = 'pending';

    select requested_at
      into last_requested_at
    from public.withdrawal_requests
    where user_id = actor_id
    order by requested_at desc
    limit 1;
  end if;

  if last_requested_at is not null then
    cooldown_until := last_requested_at + cooldown;
    if cooldown_until > now() then
      seconds_remaining := greatest(
        1,
        ceil(extract(epoch from (cooldown_until - now())))::integer
      );
    end if;
  end if;

  return jsonb_build_object(
    'kind', p_kind,
    'pendingCount', pending_count,
    'maxPending', max_pending,
    'cooldownSeconds', 300,
    'secondsRemaining', seconds_remaining,
    'canSubmit', pending_count < max_pending and seconds_remaining = 0
  );
end;
$$;

revoke all on function public.user_wallet_request_gate(text) from public;
grant execute on function public.user_wallet_request_gate(text) to authenticated;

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
  clean_receipt text := nullif(btrim(coalesce(p_receipt_url, '')), '');
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount < 500 then
    raise exception 'Minimum deposit amount is 500' using errcode = '22023';
  end if;

  if clean_receipt is null then
    raise exception 'Deposit receipt is required' using errcode = '22023';
  end if;

  if clean_receipt !~* '^https?://' then
    raise exception 'Deposit receipt URL is invalid' using errcode = '22023';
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
    clean_receipt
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

commit;
