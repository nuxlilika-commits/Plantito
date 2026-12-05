import {
  PACKAGE_GROWTH_STAGES,
  getPlantStagePackages,
  priceForPackageStage,
} from "@/lib/mock/packages"
import { getPlantById } from "@/lib/mock/plant-species"

export const GROWTH_OFFERS_STORAGE_KEY = "plantito-admin-growth-offers"
export const GROWTH_OFFERS_UPDATED_EVENT = "plantito-growth-offers-updated"
const GROWTH_OFFERS_BROADCAST = "plantito-growth-offers"

export type BundleKind = "half" | "mature"

export type BundleOffer = {
  kind: BundleKind
  name: string
  description: string
  /** Target progress within the current growth cycle. */
  targetProgress: number
  active: boolean
}

export type BoosterOffer = {
  id: string
  name: string
  description: string
  /** 0–1 of remaining timer to skip. 1 = finish now. */
  speedUpFraction: number
  price: number
  active: boolean
}

/** Offers configured for one plant. */
export type PlantGrowthOffers = {
  bundles: BundleOffer[]
  boosters: BoosterOffer[]
}

/** All plants → offers. Keys are species id strings. */
export type GrowthOffersCatalog = Record<string, PlantGrowthOffers>

/** Bundles only on Seed stage (below Sprout min %). */
export const BUNDLE_SEED_MAX_PROGRESS = 10

export const DEFAULT_BUNDLE_OFFERS: BundleOffer[] = [
  {
    kind: "half",
    name: "Half growth",
    description: "Seed stage only · jump instantly to 50%.",
    targetProgress: 50,
    active: true,
  },
  {
    kind: "mature",
    name: "Instant Growth",
    description: "Seed stage only · jump instantly to 100%.",
    targetProgress: 100,
    active: true,
  },
]

/** Removed from the app — stripped on load if still in storage. */
export const REMOVED_BOOSTER_IDS = new Set([
  "boost-half-time",
  "boost-finish",
])

export const DEFAULT_BOOSTER_OFFERS: BoosterOffer[] = []

/** Bundles are only buyable on Seed stage. */
export function canPurchaseBundle(_kind: BundleKind, progress: number) {
  return Math.max(0, Math.min(100, progress)) < BUNDLE_SEED_MAX_PROGRESS
}

export function defaultPlantOffers(): PlantGrowthOffers {
  return {
    bundles: DEFAULT_BUNDLE_OFFERS.map((row) => ({ ...row })),
    boosters: DEFAULT_BOOSTER_OFFERS.map((row) => ({ ...row })),
  }
}

/** Sum of this plant’s Seed→Mature stage prices. */
export function totalFullGrowthPriceForPlant(speciesId: number) {
  const stages = getPlantStagePackages(speciesId)
  if (stages.length > 0) {
    return stages.reduce((sum, pkg) => sum + pkg.price, 0)
  }
  const unlockLevel = getPlantById(speciesId)?.unlockLevel ?? 1
  return PACKAGE_GROWTH_STAGES.reduce(
    (sum, band) => sum + priceForPackageStage(band.stage, unlockLevel),
    0,
  )
}

/** @deprecated Prefer totalFullGrowthPriceForPlant. */
export function totalFullGrowthPrice() {
  return PACKAGE_GROWTH_STAGES.reduce(
    (sum, band) => sum + priceForPackageStage(band.stage, 1),
    0,
  )
}

/** Half growth = ½ plant total; Instant Growth = 2× half (full cycle). */
export function priceForBundle(kind: BundleKind, speciesId: number) {
  const half = Math.max(1, Math.round(totalFullGrowthPriceForPlant(speciesId) / 2))
  return kind === "half" ? half : half * 2
}

export function priceForBundleFromPackages(
  kind: BundleKind,
  speciesId: number,
  packages: {
    speciesId: number | null
    price: number
    status: string
    growthStage: string | null
  }[],
) {
  const fullPrice = packages
    .filter(
      (pkg) =>
        pkg.speciesId === speciesId &&
        pkg.status === "active" &&
        pkg.growthStage !== null,
    )
    .reduce((total, pkg) => total + pkg.price, 0)
  if (fullPrice <= 0) return 0
  const halfPrice = Math.max(1, Math.round(fullPrice / 2))
  return kind === "half" ? halfPrice : halfPrice * 2
}

function notifyOffersUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(GROWTH_OFFERS_UPDATED_EVENT))
  try {
    const channel = new BroadcastChannel(GROWTH_OFFERS_BROADCAST)
    channel.postMessage({ type: GROWTH_OFFERS_UPDATED_EVENT })
    channel.close()
  } catch {
    // optional
  }
}

function normalizeBundle(value: unknown): BundleOffer | null {
  if (!value || typeof value !== "object") return null
  const row = value as Partial<BundleOffer>
  if (row.kind !== "half" && row.kind !== "mature") return null
  const seed = DEFAULT_BUNDLE_OFFERS.find((b) => b.kind === row.kind)!
  const storedName = typeof row.name === "string" ? row.name.trim() : ""
  // Migrate legacy "Mature now" label to Instant Growth.
  const name =
    row.kind === "mature" && (!storedName || storedName === "Mature now")
      ? seed.name
      : storedName || seed.name
  return {
    kind: row.kind,
    name,
    description:
      typeof row.description === "string" && row.description.trim()
        ? row.description
        : seed.description,
    targetProgress: seed.targetProgress,
    active: row.active !== false,
  }
}

function normalizeBooster(value: unknown): BoosterOffer | null {
  if (!value || typeof value !== "object") return null
  const row = value as Partial<BoosterOffer>
  if (typeof row.id !== "string" || !row.id) return null
  if (REMOVED_BOOSTER_IDS.has(row.id)) return null
  const seed = DEFAULT_BOOSTER_OFFERS.find((b) => b.id === row.id)
  // No custom boosters ship anymore — drop unknown / legacy rows.
  if (!seed) return null
  const speedUpFraction =
    typeof row.speedUpFraction === "number" && Number.isFinite(row.speedUpFraction)
      ? Math.max(0.05, Math.min(1, row.speedUpFraction))
      : seed.speedUpFraction
  const price =
    typeof row.price === "number" && Number.isFinite(row.price)
      ? Math.max(1, Math.round(row.price))
      : seed.price
  return {
    id: row.id,
    name: typeof row.name === "string" && row.name.trim() ? row.name : seed.name,
    description:
      typeof row.description === "string" && row.description.trim()
        ? row.description
        : seed.description,
    speedUpFraction,
    price,
    active: row.active !== false,
  }
}

function normalizePlantOffers(value: unknown): PlantGrowthOffers {
  if (!value || typeof value !== "object") return defaultPlantOffers()
  const row = value as Partial<PlantGrowthOffers>

  // Migrate legacy global shape { bundles, boosters } without species map.
  const bundlesRaw = Array.isArray(row.bundles) ? row.bundles : []
  const boostersRaw = Array.isArray(row.boosters) ? row.boosters : []

  const bundles = DEFAULT_BUNDLE_OFFERS.map((seed) => {
    const found = bundlesRaw
      .map(normalizeBundle)
      .find((b) => b?.kind === seed.kind)
    return found ?? { ...seed }
  })

  const boosterIds = new Set<string>()
  const boosters: BoosterOffer[] = []
  for (const raw of boostersRaw) {
    const next = normalizeBooster(raw)
    if (!next || boosterIds.has(next.id)) continue
    if (REMOVED_BOOSTER_IDS.has(next.id)) continue
    boosterIds.add(next.id)
    boosters.push(next)
  }
  for (const seed of DEFAULT_BOOSTER_OFFERS) {
    if (REMOVED_BOOSTER_IDS.has(seed.id)) continue
    if (!boosterIds.has(seed.id)) boosters.push({ ...seed })
  }

  return { bundles, boosters }
}

function isLegacyGlobalOffers(value: unknown): value is PlantGrowthOffers {
  if (!value || typeof value !== "object") return false
  const row = value as Record<string, unknown>
  return Array.isArray(row.bundles) || Array.isArray(row.boosters)
}

function normalizeCatalog(value: unknown): GrowthOffersCatalog {
  if (!value || typeof value !== "object") return {}

  // Old global format → empty catalog (callers seed per plant on read).
  if (isLegacyGlobalOffers(value)) {
    const legacy = normalizePlantOffers(value)
    // Keep as template under "*" then copy on first per-plant read.
    return { "*": legacy }
  }

  const catalog: GrowthOffersCatalog = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d+$/.test(key) && key !== "*") continue
    catalog[key] = normalizePlantOffers(raw)
  }
  return catalog
}

export function loadGrowthOffersCatalog(): GrowthOffersCatalog {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(GROWTH_OFFERS_STORAGE_KEY)
    if (!raw) return {}
    return normalizeCatalog(JSON.parse(raw) as unknown)
  } catch {
    return {}
  }
}

export function saveGrowthOffersCatalog(catalog: GrowthOffersCatalog) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(
    GROWTH_OFFERS_STORAGE_KEY,
    JSON.stringify(catalog),
  )
  notifyOffersUpdated()
}

export function getPlantGrowthOffers(speciesId: number): PlantGrowthOffers {
  const catalog = loadGrowthOffersCatalog()
  const key = String(speciesId)
  if (catalog[key]) return catalog[key]
  if (catalog["*"]) return catalog["*"]
  return defaultPlantOffers()
}

export function savePlantGrowthOffers(
  speciesId: number,
  offers: PlantGrowthOffers,
) {
  const catalog = loadGrowthOffersCatalog()
  catalog[String(speciesId)] = normalizePlantOffers(offers)
  saveGrowthOffersCatalog(catalog)
}

export function getActiveBundleOffers(speciesId: number) {
  return getPlantGrowthOffers(speciesId).bundles.filter((b) => b.active)
}

export function getActiveBoosterOffers(speciesId: number) {
  return getPlantGrowthOffers(speciesId).boosters.filter(
    (b) => b.active && !REMOVED_BOOSTER_IDS.has(b.id),
  )
}

export function getBundleOffer(speciesId: number, kind: BundleKind) {
  return (
    getPlantGrowthOffers(speciesId).bundles.find((b) => b.kind === kind) ?? null
  )
}

export function getBoosterOffer(speciesId: number, id: string) {
  return (
    getPlantGrowthOffers(speciesId).boosters.find((b) => b.id === id) ?? null
  )
}

/** @deprecated Use getPlantGrowthOffers / savePlantGrowthOffers. */
export function loadGrowthOffers(): PlantGrowthOffers {
  return defaultPlantOffers()
}

/** @deprecated Use savePlantGrowthOffers. */
export function saveGrowthOffers(_state: PlantGrowthOffers) {
  // no-op — per-plant API only
}

export function subscribeGrowthOffersUpdated(onUpdate: () => void) {
  if (typeof window === "undefined") return () => {}

  function onStorage(event: StorageEvent) {
    if (event.key === GROWTH_OFFERS_STORAGE_KEY) onUpdate()
  }

  window.addEventListener(GROWTH_OFFERS_UPDATED_EVENT, onUpdate)
  window.addEventListener("storage", onStorage)
  window.addEventListener("focus", onUpdate)

  let channel: BroadcastChannel | null = null
  try {
    channel = new BroadcastChannel(GROWTH_OFFERS_BROADCAST)
    channel.onmessage = () => onUpdate()
  } catch {
    channel = null
  }

  return () => {
    window.removeEventListener(GROWTH_OFFERS_UPDATED_EVENT, onUpdate)
    window.removeEventListener("storage", onStorage)
    window.removeEventListener("focus", onUpdate)
    channel?.close()
  }
}
