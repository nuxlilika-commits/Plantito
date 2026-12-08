import type { ComponentType } from "react"

import type { PlantSkin } from "@/lib/mock/plant-species"

import { Aloe } from "./Aloe"
import { Bamboo } from "./Bamboo"
import { Bloom } from "./Bloom"
import { Bonsai } from "./Bonsai"
import { Cactus } from "./Cactus"
import { Clover } from "./Clover"
import { Eden } from "./Eden"
import { Fern } from "./Fern"
import { Ivy } from "./Ivy"
import { Jade } from "./Jade"
import { Lavender } from "./Lavender"
import { Lily } from "./Lily"
import { Monstera } from "./Monstera"
import { Orchid } from "./Orchid"
import { Palm } from "./Palm"
import { Rose } from "./Rose"
import { Snake } from "./Snake"
import { Sprout } from "./Sprout"
import { Sunflower } from "./Sunflower"
import { Thornling } from "./Thornling"
import type { PlantSpeciesVisualProps } from "./types"

export type { PlantSpeciesVisualProps } from "./types"

export const PLANT_SPECIES_VISUALS: Record<
  PlantSkin,
  ComponentType<PlantSpeciesVisualProps>
> = {
  Sprout,
  Thornling,
  Bloom,
  Aloe,
  Clover,
  Ivy,
  Cactus,
  Monstera,
  Sunflower,
  Eden,
  Fern,
  Bamboo,
  Lavender,
  Jade,
  Orchid,
  Bonsai,
  Rose,
  Snake,
  Lily,
  Palm,
}
