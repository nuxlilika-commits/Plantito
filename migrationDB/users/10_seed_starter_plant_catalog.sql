-- Seed the starter plants and stage templates for new member accounts.
-- Run after users/09_milestone_checkout.sql.

begin;

insert into public.plant_species (
  id, name, description, skin, unlock_level, enabled, sort_order
)
values
  ('1', 'Sprout', 'Your first little plant.', 'Sprout', 1, true, 1),
  ('2', 'Thornling', 'A resilient thorny plant.', 'Thornling', 2, true, 2),
  ('3', 'Bloom', 'A plant that begins to flower.', 'Bloom', 3, true, 3),
  ('4', 'Aloe', 'A hardy succulent.', 'Aloe', 4, true, 4),
  ('5', 'Clover', 'A lucky leafy plant.', 'Clover', 5, true, 5),
  ('6', 'Ivy', 'A trailing vine.', 'Ivy', 6, true, 6),
  ('7', 'Cactus', 'A spiny desert plant.', 'Cactus', 7, true, 7),
  ('8', 'Monstera', 'A tropical split-leaf plant.', 'Monstera', 8, true, 8),
  ('9', 'Sunflower', 'A bright flowering plant.', 'Sunflower', 9, true, 9),
  ('10', 'Eden', 'A rare botanical masterpiece.', 'Eden', 10, true, 10)
on conflict (id) do nothing;

with stage_templates (
  stage_key,
  stage_label,
  growth_exp,
  stage_order
) as (
  values
    ('seed', 'Seed', 10, 1),
    ('sprout', 'Sprout', 15, 2),
    ('seedling', 'Seedling', 25, 3),
    ('young', 'Young plant', 25, 4),
    ('thriving', 'Thriving', 15, 5),
    ('mature', 'Mature', 10, 6)
)
insert into public.investment_packages (
  id,
  species_id,
  name,
  description,
  duration_minutes,
  price,
  growth_percent,
  earnings_percent,
  growth_stage,
  sort_order
)
select
  'pkg-p' || species.id || '-' || stage.stage_key,
  species.id,
  species.name || ' · ' || stage.stage_label,
  species.name || ' · ' || stage.stage_label || ' · +' || stage.growth_exp || ' exp.',
  1,
  stage.growth_exp * 5 * greatest(1, species.unlock_level),
  stage.growth_exp,
  100,
  stage.stage_key,
  species.sort_order * 10 + stage.stage_order
from public.plant_species species
cross join stage_templates stage
where species.id in ('1', '2', '3', '4', '5', '6', '7', '8', '9', '10')
on conflict (id) do nothing;

commit;
