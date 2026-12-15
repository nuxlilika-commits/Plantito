-- Include referred member names on referral commission wallet labels/notifications.
-- Requires users/59_referral_every_purchase.sql.

begin;

create or replace function public.user_claim_referral_commission(p_level integer)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  actor_role text;
  actor_status text;
  reward_amount numeric(14, 2);
  commission_ids uuid[];
  invitee_names text;
  transaction_id uuid;
  transaction_label text;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select role, status into actor_role, actor_status
  from public.profiles
  where id = actor_id;

  if not found or actor_role <> 'member' or actor_status = 'suspended' then
    raise exception 'Account cannot claim referral commissions'
      using errcode = '42501';
  end if;

  if p_level is null or p_level < 1 or p_level > 10 then
    raise exception 'Invalid referral level' using errcode = '22023';
  end if;

  with claimed as (
    update public.referral_commissions commission
    set claimed_at = now()
    where commission.referrer_id = actor_id
      and commission.level = p_level
      and commission.claimed_at is null
      and coalesce((
        select sum(deposit.amount)
        from public.deposit_requests deposit
        where deposit.user_id = commission.invitee_id
          and deposit.status = 'confirmed'
      ), 0) >= 500
    returning commission.id, commission.commission_amount, commission.invitee_id
  ),
  named as (
    select distinct
      coalesce(
        nullif(trim(invitee.display_name), ''),
        nullif(trim(invitee.username), ''),
        'Member'
      ) as invitee_name
    from claimed
    join public.profiles invitee on invitee.id = claimed.invitee_id
  )
  select
    coalesce((select sum(claimed.commission_amount) from claimed), 0),
    coalesce((select array_agg(claimed.id) from claimed), '{}'::uuid[]),
    (select string_agg(named.invitee_name, ', ' order by named.invitee_name) from named)
    into reward_amount, commission_ids, invitee_names;

  if reward_amount <= 0 then
    raise exception 'No referral commission is available to claim'
      using errcode = '55000';
  end if;

  transaction_label := 'Referral commission - Level ' || p_level::text;
  if invitee_names is not null and invitee_names <> '' then
    transaction_label := transaction_label || ' from ' || invitee_names;
  end if;

  insert into public.wallet_accounts as wallet (user_id, deposit_balance)
  values (actor_id, reward_amount)
  on conflict (user_id) do update
    set deposit_balance = wallet.deposit_balance + excluded.deposit_balance,
        updated_at = now();

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status
  )
  values (
    actor_id,
    'deposit',
    transaction_label,
    reward_amount,
    'completed'
  )
  returning id into transaction_id;

  update public.referral_commissions
  set wallet_transaction_id = transaction_id
  where id = any(commission_ids);

  return reward_amount;
end;
$$;

revoke all on function public.user_claim_referral_commission(integer)
  from public, anon;
grant execute on function public.user_claim_referral_commission(integer)
  to authenticated;

-- Backfill existing claimed referral wallet labels with invitee names.
with named as (
  select
    commission.wallet_transaction_id,
    commission.level,
    string_agg(
      distinct coalesce(
        nullif(trim(invitee.display_name), ''),
        nullif(trim(invitee.username), ''),
        'Member'
      ),
      ', '
      order by coalesce(
        nullif(trim(invitee.display_name), ''),
        nullif(trim(invitee.username), ''),
        'Member'
      )
    ) as invitee_names
  from public.referral_commissions commission
  join public.profiles invitee on invitee.id = commission.invitee_id
  where commission.wallet_transaction_id is not null
    and commission.claimed_at is not null
  group by commission.wallet_transaction_id, commission.level
)
update public.wallet_transactions tx
set label =
  'Referral commission - Level ' || named.level::text
  || ' from ' || named.invitee_names
from named
where tx.id = named.wallet_transaction_id
  and named.invitee_names is not null
  and named.invitee_names <> ''
  and tx.label not like '% from %';

commit;
