-- Wallet transactions, harvest claims, achievements, and member activity.
-- Requires 01_identity.sql, 03_wallet.sql, and 04_plant_growth.sql.

begin;

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  kind text not null check (kind in ('deposit', 'withdrawal', 'package', 'earning')),
  label text not null check (char_length(btrim(label)) between 1 and 200),
  amount numeric(14, 2) not null check (amount <> 0),
  fee numeric(14, 2) not null default 0 check (fee >= 0),
  status text not null default 'completed' check (status in ('pending', 'completed', 'rejected')),
  deposit_request_id uuid unique references public.deposit_requests (id) on delete set null,
  withdrawal_request_id uuid unique references public.withdrawal_requests (id) on delete set null,
  plant_purchase_id uuid references public.plant_purchases (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.harvest_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  plant_purchase_id uuid not null references public.plant_purchases (id) on delete restrict,
  wallet_transaction_id uuid unique references public.wallet_transactions (id) on delete set null,
  label text not null,
  amount numeric(14, 2) not null check (amount > 0),
  size text not null default 'medium' check (size in ('small', 'medium', 'large')),
  position_x numeric(5, 2) check (position_x is null or position_x between 0 and 100),
  position_y numeric(5, 2) check (position_y is null or position_y between 0 and 100),
  appears_at timestamptz not null default now(),
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_id text not null check (badge_id in ('sprout', 'leaf', 'bloom', 'canopy', 'ancient')),
  claimed_at timestamptz,
  equipped boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, badge_id),
  check (not equipped or claimed_at is not null)
);

create unique index if not exists user_achievements_one_equipped_per_user
  on public.user_achievements (user_id)
  where equipped;

create table if not exists public.member_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_type text not null check (char_length(btrim(event_type)) between 1 and 80),
  occurred_at timestamptz not null default now()
);

create index if not exists wallet_transactions_user_created_idx
  on public.wallet_transactions (user_id, created_at desc);
create index if not exists harvest_claims_user_claimed_idx
  on public.harvest_claims (user_id, claimed_at desc);
create index if not exists member_activity_events_user_occurred_idx
  on public.member_activity_events (user_id, occurred_at desc);

drop trigger if exists user_achievements_set_updated_at on public.user_achievements;
create trigger user_achievements_set_updated_at
  before update on public.user_achievements
  for each row execute function public.set_updated_at();

alter table public.wallet_transactions enable row level security;
alter table public.harvest_claims enable row level security;
alter table public.user_achievements enable row level security;
alter table public.member_activity_events enable row level security;

revoke all on public.wallet_transactions, public.harvest_claims,
  public.user_achievements, public.member_activity_events
from anon, authenticated;

drop policy if exists wallet_transactions_read_own_or_admin on public.wallet_transactions;
create policy wallet_transactions_read_own_or_admin on public.wallet_transactions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists harvest_claims_read_own_or_admin on public.harvest_claims;
create policy harvest_claims_read_own_or_admin on public.harvest_claims
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists user_achievements_read_own_or_admin on public.user_achievements;
create policy user_achievements_read_own_or_admin on public.user_achievements
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists member_activity_events_admin_read on public.member_activity_events;
create policy member_activity_events_admin_read on public.member_activity_events
  for select to authenticated
  using ((select public.is_admin()));

grant select on public.wallet_transactions, public.harvest_claims,
  public.user_achievements, public.member_activity_events
to authenticated;

commit;
