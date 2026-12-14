-- Finalize plant care timing:
--   care appears 10 hours after the care clock starts / last care
--   death sentence (grace) is 1 hour after care becomes overdue
-- Replaces the 1-minute test timings from migration 50 / grace in 47.

begin;

create or replace function public.plant_overlay_delay_seconds(p_purchase_id uuid)
returns numeric
language sql
immutable
strict
set search_path = ''
as $$
  select 36000::numeric; -- 10 hours
$$;

create or replace function public.plant_next_overlay_delay_seconds()
returns numeric
language sql
volatile
set search_path = ''
as $$
  select 36000::numeric; -- 10 hours
$$;

create or replace function public.plant_care_death_grace_seconds()
returns numeric
language sql
immutable
set search_path = ''
as $$
  select 3600::numeric; -- 1 hour
$$;

revoke all on function public.plant_overlay_delay_seconds(uuid)
  from public, anon;
revoke all on function public.plant_next_overlay_delay_seconds()
  from public, anon;
revoke all on function public.plant_care_death_grace_seconds()
  from public, anon, authenticated;

commit;
