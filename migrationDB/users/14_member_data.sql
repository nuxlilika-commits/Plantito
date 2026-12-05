-- Member plant state, achievement writes and referral attribution.
begin;

-- Older, non-milestone purchases were inserted without a plant level.
update public.plant_purchases p
set plant_level = coalesce((
  select previous.plant_level from public.plant_purchases previous
  where previous.user_id = p.user_id and previous.plant_level > 0
    and previous.purchased_at <= p.purchased_at
  order by previous.purchased_at desc, previous.plant_level desc limit 1
), 1)
where p.plant_level = 0;

create or replace function public.assign_purchase_plant_level()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.plant_level := greatest(1, (
    select level from public.plant_progress where user_id = new.user_id
  ));
  return new;
end;
$$;
revoke all on function public.assign_purchase_plant_level() from public, anon, authenticated;
drop trigger if exists assign_purchase_plant_level on public.plant_purchases;
create trigger assign_purchase_plant_level before insert on public.plant_purchases
for each row when (new.plant_level = 0) execute function public.assign_purchase_plant_level();

create or replace function public.user_claim_plant_earnings(p_purchase_id uuid)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
  purchase_row public.plant_purchases%rowtype;
  transaction_id uuid;
begin
  if actor_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select *
    into purchase_row
  from public.plant_purchases
  where id = p_purchase_id
    and user_id = actor_id
  for update;

  if not found then
    raise exception 'Plant purchase not found' using errcode = 'P0002';
  end if;

  if purchase_row.status not in ('growing', 'harvestable')
    or (purchase_row.status = 'growing' and now() < purchase_row.purchased_at + make_interval(mins => purchase_row.duration_minutes)) then
    raise exception 'Harvest is not ready' using errcode = '55000';
  end if;

  if purchase_row.claim_amount <= 0 then
    raise exception 'No earnings are available to claim' using errcode = '22023';
  end if;

  update public.wallet_accounts
  set earnings_balance = earnings_balance + purchase_row.claim_amount
  where user_id = actor_id;

  insert into public.wallet_transactions (
    user_id, kind, label, amount, status, plant_purchase_id
  )
  values (
    actor_id, 'earning', purchase_row.package_name || ' harvest',
    purchase_row.claim_amount, 'completed', purchase_row.id
  )
  returning id into transaction_id;

  update public.plant_purchases
  set status = 'completed',
      completed_at = now()
  where id = purchase_row.id;

  update public.auto_grow_plans
  set status = 'completed',
      cycles_completed = cycles_total,
      completed_at = now()
  where id = purchase_row.plan_id;

  insert into public.harvest_claims (
    user_id, plant_purchase_id, wallet_transaction_id, label, amount,
    size, appears_at, claimed_at
  )
  values (
    actor_id, purchase_row.id, transaction_id,
    purchase_row.package_name || ' harvest', purchase_row.claim_amount,
    'medium',
    purchase_row.purchased_at + make_interval(mins => purchase_row.duration_minutes),
    now()
  );

  return purchase_row.claim_amount;
end;
$$;

create or replace function public.user_plant_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'memberName', profile.display_name, 'level', coalesce(progress.level, 0),
    'currentSpeciesId', progress.current_species_id, 'serverTime', statement_timestamp(),
    'completedGrowth', coalesce((
      select jsonb_object_agg(g.plant_level, g.growth) from (
        select plant_level, sum(growth_percent) as growth from public.plant_purchases
        where user_id = profile.id and status = 'completed' group by plant_level
      ) g
    ), '{}'::jsonb),
    'purchases', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id, 'packageName', package_name, 'claimAmount', claim_amount, 'price', price,
        'growthPercent', growth_percent, 'durationMinutes', duration_minutes,
        'purchasedAt', purchased_at, 'plantLevel', plant_level, 'status', status
      ) order by purchased_at desc, id)
      from public.plant_purchases
      where user_id = profile.id and status in ('growing', 'harvestable')
    ), '[]'::jsonb),
    'badges', coalesce((
      select jsonb_agg(jsonb_build_object('id', badge_id, 'equipped', equipped))
      from public.user_achievements where user_id = profile.id and claimed_at is not null
    ), '[]'::jsonb)
  )
  from public.profiles profile left join public.plant_progress progress on progress.user_id = profile.id
  where profile.id = (select auth.uid());
$$;

create or replace function public.user_update_achievement(p_action text, p_badge_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  required_cycles integer;
  finished_cycles integer;
begin
  -- Serialize claim/equip across tabs, including when the user has no badges yet.
  perform 1 from public.profiles where id = actor and role = 'member' for update;
  if not found then raise exception 'Member account required'; end if;
  if p_action = 'equip' then
    if p_badge_id is not null and not exists (
      select 1 from public.user_achievements where user_id = actor
      and badge_id = p_badge_id and claimed_at is not null
    ) then raise exception 'Claim this frame first'; end if;
    update public.user_achievements set equipped = false where user_id = actor and equipped;
    update public.user_achievements set equipped = true where user_id = actor and badge_id = p_badge_id;
  elsif p_action = 'claim' then
    required_cycles := case p_badge_id when 'sprout' then 1 when 'leaf' then 3
      when 'bloom' then 5 when 'canopy' then 10 when 'ancient' then 25 end;
    if required_cycles is null then raise exception 'Unknown frame'; end if;
    select count(*) into finished_cycles from (
      select plant_level from public.plant_purchases where user_id = actor
        and (status in ('completed', 'harvestable') or (status = 'growing'
          and purchased_at + make_interval(mins => duration_minutes) <= statement_timestamp()))
      group by plant_level having sum(growth_percent) >= 100
    ) mature;
    if finished_cycles < required_cycles then raise exception 'Frame is still locked'; end if;
    insert into public.user_achievements (user_id, badge_id, claimed_at, equipped)
      values (actor, p_badge_id, now(), not exists (
        select 1 from public.user_achievements where user_id = actor and equipped
      ))
      on conflict (user_id, badge_id) do update set claimed_at = excluded.claimed_at,
        equipped = excluded.equipped where user_achievements.claimed_at is null;
  else
    raise exception 'Unknown frame action';
  end if;
end;
$$;

alter table public.profiles add column if not exists referred_by uuid
  references public.profiles(id) on delete set null check (referred_by <> id);
create index if not exists profiles_referred_by_idx on public.profiles(referred_by);

-- Capture the invite at creation. Subsequent auth metadata changes cannot reassign it.
create or replace function public.assign_signup_referrer()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select inviter.id into new.referred_by
  from auth.users signup join public.profiles inviter
    on inviter.username = lower(btrim(signup.raw_user_meta_data ->> 'referral_code'))
  where signup.id = new.id and inviter.id <> new.id and inviter.role = 'member';
  return new;
end;
$$;
revoke all on function public.assign_signup_referrer() from public, anon, authenticated;
drop trigger if exists assign_signup_referrer on public.profiles;
create trigger assign_signup_referrer before insert on public.profiles
for each row execute function public.assign_signup_referrer();

create or replace function public.user_referral_summary()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'username', me.username, 'invitedBy', inviter.username,
    'invitedCount', count(invitee.id),
    'qualifyingCount', count(invitee.id) filter (where deposits.total >= 500)
  )
  from public.profiles me
  left join public.profiles inviter on inviter.id = me.referred_by
  left join public.profiles invitee on invitee.referred_by = me.id
  left join lateral (
    select sum(amount) as total from public.deposit_requests
    where user_id = invitee.id and status = 'confirmed'
  ) deposits on true
  where me.id = (select auth.uid())
  group by me.id, inviter.username;
$$;

revoke all on function public.user_plant_snapshot(), public.user_referral_summary(),
  public.user_update_achievement(text, text) from public, anon;
grant execute on function public.user_plant_snapshot(), public.user_referral_summary(),
  public.user_update_achievement(text, text) to authenticated;
commit;
