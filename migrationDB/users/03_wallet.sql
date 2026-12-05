-- Wallet accounts, payout methods, and deposit/withdrawal requests.
-- Requires 01_identity.sql and 02_catalog.sql.

begin;

create table if not exists public.wallet_accounts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  deposit_balance numeric(14, 2) not null default 0 check (deposit_balance >= 0),
  earnings_balance numeric(14, 2) not null default 0 check (earnings_balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_payout_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null check (kind in ('gcash', 'maya', 'bank', 'bpi', 'gotyme', 'other')),
  account_name text not null check (char_length(btrim(account_name)) between 1 and 120),
  account_number text not null check (char_length(btrim(account_number)) between 4 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, account_number)
);

create table if not exists public.deposit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  payment_method_id text references public.payment_methods (id) on delete set null,
  payment_method_name text not null,
  reference text not null default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  note text
);

create table if not exists public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  payout_method_id uuid references public.user_payout_methods (id) on delete set null,
  payout_method_name text not null,
  account_name text not null,
  account_number text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  note text
);

create index if not exists deposit_requests_user_requested_idx
  on public.deposit_requests (user_id, requested_at desc);
create index if not exists withdrawal_requests_user_requested_idx
  on public.withdrawal_requests (user_id, requested_at desc);

drop trigger if exists wallet_accounts_set_updated_at on public.wallet_accounts;
create trigger wallet_accounts_set_updated_at
  before update on public.wallet_accounts
  for each row execute function public.set_updated_at();

drop trigger if exists user_payout_methods_set_updated_at on public.user_payout_methods;
create trigger user_payout_methods_set_updated_at
  before update on public.user_payout_methods
  for each row execute function public.set_updated_at();

alter table public.wallet_accounts enable row level security;
alter table public.user_payout_methods enable row level security;
alter table public.deposit_requests enable row level security;
alter table public.withdrawal_requests enable row level security;

revoke all on public.wallet_accounts, public.user_payout_methods,
  public.deposit_requests, public.withdrawal_requests
from anon, authenticated;

drop policy if exists wallet_accounts_read_own_or_admin on public.wallet_accounts;
create policy wallet_accounts_read_own_or_admin on public.wallet_accounts
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists user_payout_methods_read_own_or_admin on public.user_payout_methods;
create policy user_payout_methods_read_own_or_admin on public.user_payout_methods
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists user_payout_methods_manage_own on public.user_payout_methods;
create policy user_payout_methods_manage_own on public.user_payout_methods
  for all to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists deposit_requests_read_own_or_admin on public.deposit_requests;
create policy deposit_requests_read_own_or_admin on public.deposit_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists withdrawal_requests_read_own_or_admin on public.withdrawal_requests;
create policy withdrawal_requests_read_own_or_admin on public.withdrawal_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.wallet_accounts, public.user_payout_methods,
  public.deposit_requests, public.withdrawal_requests
to authenticated;
grant insert, update, delete on public.user_payout_methods to authenticated;

commit;
