begin;

create or replace function public.user_request_deposit(
  p_amount numeric,
  p_payment_method_id text,
  p_reference text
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
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount < 500 then
    raise exception 'Minimum deposit amount is 500' using errcode = '22023';
  end if;

  select role, status
    into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot submit deposits' using errcode = '42501';
  end if;

  select *
    into method_row
  from public.payment_methods
  where id = p_payment_method_id
    and status = 'active';

  if not found then
    raise exception 'Payment method is unavailable' using errcode = '22023';
  end if;

  insert into public.deposit_requests (
    user_id, amount, payment_method_id, payment_method_name, reference
  )
  values (
    actor_id,
    round(p_amount, 2),
    method_row.id,
    method_row.name,
    coalesce(nullif(btrim(p_reference), ''), '')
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

revoke all on function public.user_request_deposit(numeric, text, text)
  from public, anon;
grant execute on function public.user_request_deposit(numeric, text, text)
  to authenticated;

commit;
