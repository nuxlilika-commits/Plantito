-- Persistent garden actions for each plant purchase.

begin;

create table if not exists public.plant_garden_status (
  purchase_id uuid primary key references public.plant_purchases (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  pruned_at timestamptz,
  pesticide_at timestamptz,
  watered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists plant_garden_status_user_idx
  on public.plant_garden_status (user_id);

drop trigger if exists plant_garden_status_set_updated_at on public.plant_garden_status;
create trigger plant_garden_status_set_updated_at
  before update on public.plant_garden_status
  for each row execute function public.set_updated_at();

alter table public.plant_garden_status enable row level security;

revoke all on public.plant_garden_status from anon, authenticated;

drop policy if exists plant_garden_status_select_own on public.plant_garden_status;
create policy plant_garden_status_select_own on public.plant_garden_status
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.plant_purchases purchase
      where purchase.id = purchase_id
        and purchase.user_id = (select auth.uid())
    )
  );

drop policy if exists plant_garden_status_insert_own on public.plant_garden_status;
create policy plant_garden_status_insert_own on public.plant_garden_status
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.plant_purchases purchase
      where purchase.id = purchase_id
        and purchase.user_id = (select auth.uid())
    )
  );

drop policy if exists plant_garden_status_update_own on public.plant_garden_status;
create policy plant_garden_status_update_own on public.plant_garden_status
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.plant_purchases purchase
      where purchase.id = purchase_id
        and purchase.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.plant_purchases purchase
      where purchase.id = purchase_id
        and purchase.user_id = (select auth.uid())
    )
  );

grant select, insert, update on public.plant_garden_status to authenticated;

create or replace function public.save_plant_garden_status(
  p_purchase_id uuid,
  p_tool text
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_tool not in ('prune', 'pesticide', 'watering') then
    raise exception 'Unsupported garden tool';
  end if;

  if not exists (
    select 1
    from public.plant_purchases
    where id = p_purchase_id
      and user_id = v_user_id
  ) then
    raise exception 'Plant purchase not found';
  end if;

  insert into public.plant_garden_status (
    purchase_id,
    user_id,
    pruned_at,
    pesticide_at,
    watered_at
  )
  values (
    p_purchase_id,
    v_user_id,
    case when p_tool = 'prune' then now() end,
    case when p_tool = 'pesticide' then now() end,
    case when p_tool = 'watering' then now() end
  )
  on conflict (purchase_id) do update
  set
    pruned_at = case
      when p_tool = 'prune' then coalesce(plant_garden_status.pruned_at, now())
      else plant_garden_status.pruned_at
    end,
    pesticide_at = case
      when p_tool = 'pesticide' then coalesce(plant_garden_status.pesticide_at, now())
      else plant_garden_status.pesticide_at
    end,
    watered_at = case
      when p_tool = 'watering' then now()
      else plant_garden_status.watered_at
    end,
    updated_at = now();
end;
$$;

revoke all on function public.save_plant_garden_status(uuid, text) from public;
grant execute on function public.save_plant_garden_status(uuid, text) to authenticated;

commit;
