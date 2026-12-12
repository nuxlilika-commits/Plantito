/** Preset SVG skins — admin picks one when creating a plant. */
export const PLANT_SKINS = [
  "Sprout",
  "Thornling",
  "Bloom",
  "Aloe",
  "Clover",
  "Ivy",
  "Cactus",
  "Monstera",
  "Sunflower",
  "Eden",
  "Fern",
  "Bamboo",
  "Lavender",
  "Jade",
  "Orchid",
  "Bonsai",
  "Rose",
  "Snake",
  "Lily",
  "Palm",
] as const

export type PlantSkin = (typeof PLANT_SKINS)[number]

export type PlantSpecies = {
  id: number
  name: string
  unlockLevel: number
  description: string
  /** Which built-in SVG / mature PNG visual to render when imageUrl is empty. */
  skin: PlantSkin
  /** Optional uploaded mature plant image (public URL). */
  imageUrl?: string | null
  enabled?: boolean
  /** Admin-controlled display order for member package lists. */
  sortOrder?: number
}

export const PLANTS_STORAGE_KEY = "plantito-admin-plants"
export const PLANTS_UPDATED_EVENT = "plantito-plants-updated"
const PLANTS_BROADCAST_CHANNEL = "plantito-plants"

export function isPlantSkin(value: unknown): value is PlantSkin {
  return (
    typeof value === "string" &&
    (PLANT_SKINS as readonly string[]).includes(value)
  )
}

/** Built-in plant looks shipped with the app (mature PNG / SVG skin). */
export type AppPlantLook = {
  id: string
  name: string
  description: string
  skin: PlantSkin
}

const APP_PLANT_LOOK_DESCRIPTIONS: Record<PlantSkin, string> = {
  Sprout: "Your first little plant.",
  Thornling: "A resilient thorny plant.",
  Bloom: "A plant that begins to flower.",
  Aloe: "A hardy succulent.",
  Clover: "A lucky leafy plant.",
  Ivy: "A trailing vine.",
  Cactus: "A spiny desert plant.",
  Monstera: "A tropical split-leaf plant.",
  Sunflower: "A bright flowering plant.",
  Eden: "A rare botanical masterpiece.",
  Fern: "A feathery shade-lover that unfurls with each stage.",
  Bamboo: "Fast-rising stalks that reward steady watering.",
  Lavender: "Soft purple blooms with a calm, steady yield.",
  Jade: "A thick-leaved succulent built for patient growers.",
  Orchid: "A rare showpiece that peaks into vivid color.",
  Bonsai: "A tiny twisted tree with cloud-like canopy pads.",
  Rose: "A classic stem rose that opens into deep red petals.",
  Snake: "Upright sword leaves with bold cream stripes.",
  Lily: "Broad leaves crowned by a white peace spathe.",
  Palm: "A slender trunk topped with fan-shaped fronds.",
}

export const APP_PLANT_LOOKS: readonly AppPlantLook[] = PLANT_SKINS.map(
  (skin) => ({
    id: skin.toLowerCase(),
    name: skin,
    description: APP_PLANT_LOOK_DESCRIPTIONS[skin],
    skin,
  }),
)

/** App plant looks not already used by a catalog/package plant. */
export function getAvailableAppPlantLooks(plants: PlantSpecies[]) {
  const usedSkins = new Set(plants.map((plant) => plant.skin))
  const usedNames = new Set(
    plants.map((plant) => plant.name.trim().toLowerCase()),
  )
  return APP_PLANT_LOOKS.filter(
    (look) =>
      !usedSkins.has(look.skin) &&
      !usedNames.has(look.name.trim().toLowerCase()),
  )
}

export const SEED_PLANT_SPECIES: PlantSpecies[] = [
  {
    id: 1,
    name: "Sprout",
    unlockLevel: 1,
    description: "Your first little plant.",
    skin: "Sprout",
  },
  {
    id: 2,
    name: "Thornling",
    unlockLevel: 2,
    description: "A resilient thorny plant.",
    skin: "Thornling",
  },
  {
    id: 3,
    name: "Bloom",
    unlockLevel: 3,
    description: "A plant that begins to flower.",
    skin: "Bloom",
  },
  {
    id: 4,
    name: "Aloe",
    unlockLevel: 4,
    description: "A hardy succulent.",
    skin: "Aloe",
  },
  {
    id: 5,
    name: "Clover",
    unlockLevel: 5,
    description: "A lucky leafy plant.",
    skin: "Clover",
  },
  {
    id: 6,
    name: "Ivy",
    unlockLevel: 6,
    description: "A trailing vine.",
    skin: "Ivy",
  },
  {
    id: 7,
    name: "Cactus",
    unlockLevel: 7,
    description: "A spiny desert plant.",
    skin: "Cactus",
  },
  {
    id: 8,
    name: "Monstera",
    unlockLevel: 8,
    description: "A tropical split-leaf plant.",
    skin: "Monstera",
  },
  {
    id: 9,
    name: "Sunflower",
    unlockLevel: 9,
    description: "A bright flowering plant.",
    skin: "Sunflower",
  },
  {
    id: 10,
    name: "Eden",
    unlockLevel: 10,
    description: "A rare botanical masterpiece.",
    skin: "Eden",
  },
]

/** @deprecated Prefer getPlantSpeciesCatalog() for runtime lists. */
export const PLANT_SPECIES = SEED_PLANT_SPECIES

function notifyPlantsUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(PLANTS_UPDATED_EVENT))
  try {
    const channel = new BroadcastChannel(PLANTS_BROADCAST_CHANNEL)
    channel.postMessage({ type: PLANTS_UPDATED_EVENT })
    channel.close()
  } catch {
    // BroadcastChannel optional.
  }
}

export function normalizePlantSpecies(value: unknown): PlantSpecies | null {
  if (!value || typeof value !== "object") return null
  const row = value as Partial<PlantSpecies>
  if (
    typeof row.id !== "number" ||
    !Number.isFinite(row.id) ||
    typeof row.name !== "string" ||
    !row.name.trim() ||
    typeof row.unlockLevel !== "number" ||
    !Number.isFinite(row.unlockLevel) ||
    typeof row.description !== "string"
  ) {
    return null
  }

  const skin = isPlantSkin(row.skin)
    ? row.skin
    : isPlantSkin(row.name)
      ? row.name
      : "Sprout"

  const sortOrder =
    typeof row.sortOrder === "number" && Number.isFinite(row.sortOrder)
      ? Math.floor(row.sortOrder)
      : Math.max(1, Math.floor(row.unlockLevel)) * 10

  return {
    id: Math.floor(row.id),
    name: row.name.trim(),
    unlockLevel: Math.max(1, Math.floor(row.unlockLevel)),
    description: row.description.trim(),
    skin,
    sortOrder,
    imageUrl:
      typeof row.imageUrl === "string" && row.imageUrl.trim()
        ? row.imageUrl.trim()
        : row.imageUrl === null
          ? null
          : undefined,
  }
}

/**
 * Merge stored plants with seed defaults (seed rows keep id/name; skin filled).
 * Custom plants (id not in seed) are kept.
 */
export function ensurePlantSpeciesCatalog(
  plants: PlantSpecies[],
): { plants: PlantSpecies[]; changed: boolean } {
  const byId = new Map(plants.map((plant) => [plant.id, plant]))
  let changed = false
  const next: PlantSpecies[] = []

  for (const seed of SEED_PLANT_SPECIES) {
    const existing = byId.get(seed.id)
    if (!existing) {
      changed = true
      next.push(seed)
      continue
    }
    const synced: PlantSpecies = {
      ...existing,
      // Keep admin name/description/unlock for seed ids if customized;
      // always ensure a valid skin.
      skin: isPlantSkin(existing.skin) ? existing.skin : seed.skin,
    }
    if (existing.skin !== synced.skin) changed = true
    next.push(synced)
    byId.delete(seed.id)
  }

  const customs = [...byId.values()].sort((a, b) => a.unlockLevel - b.unlockLevel)
  next.push(...customs)
  return { plants: next, changed }
}

export function loadStoredPlantSpecies(): PlantSpecies[] | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(PLANTS_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return null
    const normalized = parsed
      .map(normalizePlantSpecies)
      .filter((plant): plant is PlantSpecies => Boolean(plant))
    if (normalized.length === 0) return null

    const { plants, changed } = ensurePlantSpeciesCatalog(normalized)
    if (changed) savePlantSpecies(plants)
    return plants
  } catch {
    return null
  }
}

export function savePlantSpecies(plants: PlantSpecies[]) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(PLANTS_STORAGE_KEY, JSON.stringify(plants))
  notifyPlantsUpdated()
}

/** Runtime plant list (seed + admin-created). */
export function getPlantSpeciesCatalog(): PlantSpecies[] {
  return loadStoredPlantSpecies() ?? SEED_PLANT_SPECIES
}

export function getPlantById(id: number) {
  return getPlantSpeciesCatalog().find((plant) => plant.id === id) ?? null
}

function effectivePlantLevel(level: number) {
  return Math.max(1, Math.floor(Number.isFinite(level) ? level : 0))
}

/** Highest species unlocked at this plant level (level 0 → starter). */
export function getUnlockedPlant(level: number) {
  const catalog = getPlantSpeciesCatalog()
  const safeLevel = effectivePlantLevel(level)
  const available = getAvailablePlants(safeLevel)
  return (
    available[available.length - 1] ??
    catalog.find((plant) => plant.unlockLevel === 1) ??
    SEED_PLANT_SPECIES[0]
  )
}

export function getPlantByLevel(level: number) {
  return getPlantSpeciesCatalog().find((plant) => plant.unlockLevel === level)
}

export function getPlantByName(name: string) {
  const key = name.trim().toLowerCase()
  return getPlantSpeciesCatalog().find(
    (plant) => plant.name.toLowerCase() === key,
  )
}

export function getAvailablePlants(level: number) {
  const safeLevel = effectivePlantLevel(level)
  return getPlantSpeciesCatalog()
    .filter((plant) => plant.unlockLevel <= safeLevel)
    .sort((a, b) => a.unlockLevel - b.unlockLevel)
}

/** Next species locked behind a higher plant level, if any. */
export function getNextPlant(level: number) {
  const safeLevel = effectivePlantLevel(level)
  return (
    getPlantSpeciesCatalog()
      .filter((plant) => plant.unlockLevel > safeLevel)
      .sort((a, b) => a.unlockLevel - b.unlockLevel)[0] ?? null
  )
}

export type CreatePlantSpeciesInput = {
  name: string
  unlockLevel: number
  description?: string
  skin: PlantSkin
}

export type CreatePlantSpeciesResult =
  | { ok: true; plant: PlantSpecies; plants: PlantSpecies[] }
  | {
      ok: false
      error: "empty_name" | "invalid_level" | "invalid_skin" | "duplicate_name"
    }

/** Admin: add a plant using a preset SVG skin. */
export function createPlantSpecies(
  input: CreatePlantSpeciesInput,
): CreatePlantSpeciesResult {
  const name = input.name.trim()
  if (!name) return { ok: false, error: "empty_name" }
  if (!isPlantSkin(input.skin)) return { ok: false, error: "invalid_skin" }

  const unlockLevel = Math.floor(Number(input.unlockLevel))
  if (!Number.isFinite(unlockLevel) || unlockLevel < 1) {
    return { ok: false, error: "invalid_level" }
  }

  const plants = getPlantSpeciesCatalog()
  if (plants.some((plant) => plant.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: "duplicate_name" }
  }

  const nextId =
    plants.reduce((max, plant) => Math.max(max, plant.id), 0) + 1

  const plant: PlantSpecies = {
    id: nextId,
    name,
    unlockLevel,
    description:
      input.description?.trim() ||
      `${name} — a custom plant using the ${input.skin} look.`,
    skin: input.skin,
  }

  const next = [...plants, plant].sort((a, b) => a.unlockLevel - b.unlockLevel)
  savePlantSpecies(next)
  return { ok: true, plant, plants: next }
}

export function plantSkinCssClass(skin: PlantSkin | string) {
  return `plant-growth--${String(skin).toLowerCase()}`
}
