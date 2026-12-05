-- Start every existing account at zero plant progress.
-- Run after 04_plant_growth.sql has created public.plant_progress.

begin;

update public.plant_progress
set level = 0,
    consumed_growth = 0,
    current_species_id = null,
    updated_at = now();

commit;
