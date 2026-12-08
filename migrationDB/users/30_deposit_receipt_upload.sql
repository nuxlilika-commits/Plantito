-- Members upload a deposit receipt image instead of a transaction reference.

begin;

alter table public.deposit_requests
  add column if not exists receipt_url text;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'deposit-receipts',
  'deposit-receipts',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists deposit_receipts_public_read on storage.objects;
create policy deposit_receipts_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'deposit-receipts');

drop policy if exists deposit_receipts_member_insert on storage.objects;
create policy deposit_receipts_member_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'deposit-receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists deposit_receipts_member_delete on storage.objects;
create policy deposit_receipts_member_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'deposit-receipts'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );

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

-- Keep the old 3-arg signature callable but require a receipt via the new path.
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
begin
  raise exception 'Deposit receipt is required'
    using errcode = '22023';
end;
$$;

revoke all on function public.user_request_deposit(numeric, text, text) from public;
grant execute on function public.user_request_deposit(numeric, text, text) to authenticated;

commit;
