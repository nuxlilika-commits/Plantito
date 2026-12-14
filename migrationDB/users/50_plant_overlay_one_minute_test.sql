-- TEMP TEST: care appears 60s after purchase / last care (revert with 49_restore_overlay_30_90_min.sql).
-- Death grace after care appears stays plant_care_death_grace_seconds() (60s for testing).

begin;

create or replace function public.plant_overlay_delay_seconds(p_purchase_id uuid)
returns numeric
language sql
immutable
strict
set search_path = ''
as $$
  select 60::numeric;
$$;

create or replace function public.plant_next_overlay_delay_seconds()
returns numeric
language sql
volatile
set search_path = ''
as $$
  select 60::numeric;
$$;

commit;