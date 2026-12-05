-- Plant catalog, investment packages, payment methods, and growth offers.

begin;

create table if not exists public.plant_species (
  id text primary key check (char_length(btrim(id)) between 1 and 80),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  description text not null default '',
  image_url text,
  enabled boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.investment_packages (
  id text primary key check (char_length(btrim(id)) between 1 and 100),
  species_id text references public.plant_species (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '',
  duration_minutes integer not null check (duration_minutes > 0),
  price numeric(14, 2) not null check (price > 0),
  growth_percent numeric(7, 2) not null default 0 check (growth_percent >= 0),
  earnings_percent numeric(7, 2) not null default 0 check (earnings_percent >= 0),
  growth_stage text check (
    growth_stage is null or growth_stage in ('seed', 'sprout', 'seedling', 'young', 'thriving', 'mature')
  ),
  notes text not null default '',
  notes_expires_at timestamptz,
  image_url text,
  status text not null default 'active' check (status in ('active', 'unavailable')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_methods (
  id text primary key check (char_length(btrim(id)) between 1 and 100),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null check (kind in ('gcash', 'maya', 'bank', 'bpi', 'gotyme', 'other')),
  account_name text not null default '',
  account_number text not null default '',
  instructions text not null default '',
  status text not null default 'active' check (status in ('active', 'unavailable')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.growth_offers (
  id text primary key check (char_length(btrim(id)) between 1 and 100),
  species_id text references public.plant_species (id) on delete cascade,
  offer_type text not null check (offer_type in ('bundle', 'booster')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  price numeric(14, 2) not null check (price >= 0),
  enabled boolean not null default true,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists plant_species_set_updated_at on public.plant_species;
create trigger plant_species_set_updated_at
  before update on public.plant_species
  for each row execute function public.set_updated_at();

drop trigger if exists investment_packages_set_updated_at on public.investment_packages;
create trigger investment_packages_set_updated_at
  before update on public.investment_packages
  for each row execute function public.set_updated_at();

drop trigger if exists payment_methods_set_updated_at on public.payment_methods;
create trigger payment_methods_set_updated_at
  before update on public.payment_methods
  for each row execute function public.set_updated_at();

drop trigger if exists growth_offers_set_updated_at on public.growth_offers;
create trigger growth_offers_set_updated_at
  before update on public.growth_offers
  for each row execute function public.set_updated_at();

alter table public.plant_species enable row level security;
alter table public.investment_packages enable row level security;
alter table public.payment_methods enable row level security;
alter table public.growth_offers enable row level security;

revoke all on public.plant_species, public.investment_packages,
  public.payment_methods, public.growth_offers
from anon, authenticated;

drop policy if exists plant_species_read_enabled on public.plant_species;
create policy plant_species_read_enabled on public.plant_species
  for select to anon, authenticated
  using (enabled or (select public.is_admin()));

drop policy if exists plant_species_admin_manage on public.plant_species;
create policy plant_species_admin_manage on public.plant_species
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists investment_packages_read_available on public.investment_packages;
create policy investment_packages_read_available on public.investment_packages
  for select to anon, authenticated
  using (status = 'active' or (select public.is_admin()));

drop policy if exists investment_packages_admin_manage on public.investment_packages;
create policy investment_packages_admin_manage on public.investment_packages
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists payment_methods_read_available on public.payment_methods;
create policy payment_methods_read_available on public.payment_methods
  for select to authenticated
  using (status = 'active' or (select public.is_admin()));

drop policy if exists payment_methods_admin_manage on public.payment_methods;
create policy payment_methods_admin_manage on public.payment_methods
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists growth_offers_read_enabled on public.growth_offers;
create policy growth_offers_read_enabled on public.growth_offers
  for select to anon, authenticated
  using (enabled or (select public.is_admin()));

drop policy if exists growth_offers_admin_manage on public.growth_offers;
create policy growth_offers_admin_manage on public.growth_offers
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

grant select on public.plant_species, public.investment_packages, public.growth_offers
  to anon, authenticated;
grant insert, update, delete on public.plant_species, public.investment_packages, public.growth_offers
  to authenticated;
grant select on public.payment_methods to authenticated;

commit;
