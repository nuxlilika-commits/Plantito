-- Plant growth plans, purchases, and user progress.
-- Requires 01_identity.sql and 02_catalog.sql.

begin;

create table if not exists public.auto_grow_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  package_id text references public.investment_packages (id) on delete set null,
  package_name text not null,
  price numeric(14, 2) not null check (price > 0),
  duration_minutes integer not null check (duration_minutes > 0),
  growth_percent numeric(7, 2) not null default 0 check (growth_percent >= 0),
  earnings_percent numeric(7, 2) not null default 0 check (earnings_percent >= 0),
  cycles_total integer not null check (cycles_total > 0),
  cycles_completed integer not null default 0 check (cycles_completed >= 0 and cycles_completed <= cycles_total),
  status text not null default 'active' check (status in ('active', 'completed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.plant_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  package_id text references public.investment_packages (id) on delete set null,
  plan_id uuid references public.auto_grow_plans (id) on delete set null,
  cycle_index integer not null default 1 check (cycle_index > 0),
  package_name text not null,
  image_url text,
  price numeric(14, 2) not null check (price > 0),
  duration_minutes integer not null check (duration_minutes > 0),
  growth_percent numeric(7, 2) not null default 0 check (growth_percent >= 0),
  earnings_percent numeric(7, 2) not null default 0 check (earnings_percent >= 0),
  claim_amount numeric(14, 2) not null default 0 check (claim_amount >= 0),
  progress_percent numeric(7, 2) not null default 0 check (progress_percent between 0 and 100),
  status text not null default 'growing' check (status in ('growing', 'harvestable', 'completed', 'cancelled')),
  purchased_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (plan_id, cycle_index)
);

create table if not exists public.plant_progress (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  level integer not null default 0 check (level >= 0),
  consumed_growth numeric(12, 2) not null default 0 check (consumed_growth >= 0),
  current_species_id text references public.plant_species (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists plant_purchases_user_purchased_idx
  on public.plant_purchases (user_id, purchased_at desc);

drop trigger if exists auto_grow_plans_set_updated_at on public.auto_grow_plans;
create trigger auto_grow_plans_set_updated_at
  before update on public.auto_grow_plans
  for each row execute function public.set_updated_at();

drop trigger if exists plant_progress_set_updated_at on public.plant_progress;
create trigger plant_progress_set_updated_at
  before update on public.plant_progress
  for each row execute function public.set_updated_at();

alter table public.auto_grow_plans enable row level security;
alter table public.plant_purchases enable row level security;
alter table public.plant_progress enable row level security;

revoke all on public.auto_grow_plans, public.plant_purchases, public.plant_progress
from anon, authenticated;

drop policy if exists auto_grow_plans_read_own_or_admin on public.auto_grow_plans;
create policy auto_grow_plans_read_own_or_admin on public.auto_grow_plans
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists plant_purchases_read_own_or_admin on public.plant_purchases;
create policy plant_purchases_read_own_or_admin on public.plant_purchases
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists plant_progress_read_own_or_admin on public.plant_progress;
create policy plant_progress_read_own_or_admin on public.plant_progress
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.auto_grow_plans, public.plant_purchases, public.plant_progress
to authenticated;

commit;
