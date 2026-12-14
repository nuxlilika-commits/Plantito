-- Undo accidental one-minute overlay test (migration 48).
-- Keeps death grace at 60s via plant_care_death_grace_seconds(); only restores care schedule.

begin;

create or replace function public.plant_overlay_delay_seconds(p_purchase_id uuid)
returns numeric
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  purchase_id_text text := p_purchase_id::text;
  seed bigint := 2166136261;
  index integer;
begin
  for index in 1..char_length(purchase_id_text) loop
    seed := (seed # ascii(substr(purchase_id_text, index, 1)))::bigint;
    seed := mod(seed * 16777619, 4294967296);
  end loop;

  return 1800 + mod(seed, 3601);
end;
$$;

create or replace function public.plant_next_overlay_delay_seconds()
returns numeric
language sql
volatile
set search_path = ''
as $$
  select 1800 + floor(random() * 3601);
$$;

revoke all on function public.plant_overlay_delay_seconds(uuid)
  from public, anon, authenticated;
revoke all on function public.plant_next_overlay_delay_seconds()
  from public, anon, authenticated;

commit;