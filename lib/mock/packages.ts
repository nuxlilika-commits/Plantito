import {
  SEED_PLANT_SPECIES,
  getPlantSpeciesCatalog,
} from "@/lib/mock/plant-species"

export type PackageStatus = "active" | "unavailable"

/** Mature plant package — one buyable plan per species. */
export type PackageGrowthStage = "mature"

/** Single mature package band (0% → 100%). */
export const PACKAGE_GROWTH_STAGES: {
  stage: PackageGrowthStage
  label: string
  from: number
  target: number
  /** Full-cycle exp granted by the mature package. */
  exp: number
  defaultDurationMinutes: number
  defaultEarningsPercent: number
  defaultPrice: number
}[] = [
  {
    stage: "mature",
    label: "Mature",
    from: 0,
    target: 100,
    exp: 100,
    defaultDurationMinutes: 1,
    defaultEarningsPercent: 100,
    defaultPrice: 500,
  },
]

/** Admin earnings floor — no upper cap. */
export const MIN_PACKAGE_EARNINGS_PERCENT = 1

/** Prior seed defaults — migrate untouched rows up to 100%. */
const LEGACY_DEFAULT_EARNINGS: Record<PackageGrowthStage, number> = {
  mature: 26,
}

/** One-shot snap of stored grow times to the 1-minute default. */
const DURATION_ONE_MINUTE_MIGRATION_KEY = "plantito-packages-duration-1min-v1"

function shouldResetDurationsToOneMinute() {
  if (typeof window === "undefined") return true
  return window.localStorage.getItem(DURATION_ONE_MINUTE_MIGRATION_KEY) !== "1"
}

function markDurationsResetToOneMinute() {
  if (typeof window === "undefined") return
  window.localStorage.setItem(DURATION_ONE_MINUTE_MIGRATION_KEY, "1")
}

/**
 * Pesos per 1 exp by plant unlock level: Lv1 = ₱5, Lv2 = ₱10, Lv3 = ₱15…
 */
export function pesosPerExp(unlockLevel = 1) {
  const level = Math.max(1, Math.floor(Number(unlockLevel)) || 1)
  return 5 * level
}

/** @deprecated Prefer pesosPerExp — same as pesosPerExp(level) / 5. */
export function stagePriceMultiplier(unlockLevel: number) {
  return pesosPerExp(unlockLevel) / 5
}

/** Default suggested start before admin edits — always the member minimum. */
export function priceForPackageStage(
  _stage: PackageGrowthStage,
  _unlockLevel = 1,
) {
  return MIN_PACKAGE_PRICE
}

function unlockLevelForSpeciesId(speciesId: number | null | undefined) {
  if (typeof speciesId !== "number" || !Number.isFinite(speciesId)) return 1
  return (
    getPlantSpeciesCatalog().find((plant) => plant.id === speciesId)
      ?.unlockLevel ?? 1
  )
}

export function getPackageStageBand(stage: PackageGrowthStage) {
  return PACKAGE_GROWTH_STAGES.find((entry) => entry.stage === stage) ?? null
}

export function isPackageGrowthStage(
  value: unknown,
): value is PackageGrowthStage {
  return PACKAGE_GROWTH_STAGES.some((entry) => entry.stage === value)
}

export function formatPackageGrowthStage(
  stage: PackageGrowthStage | null | undefined,
) {
  if (!stage) return "Any stage"
  return (
    PACKAGE_GROWTH_STAGES.find((entry) => entry.stage === stage)?.label ??
    stage
  )
}

export function plantStagePackageId(
  speciesId: number,
  stage: PackageGrowthStage,
) {
  return `pkg-p${speciesId}-${stage}`
}

export function parsePlantStagePackageId(id: string): {
  speciesId: number
  stage: PackageGrowthStage
} | null {
  const match = /^pkg-p(\d+)-([a-z]+)$/.exec(id)
  if (!match) return null
  const speciesId = Number(match[1])
  const stage = match[2]
  if (!Number.isFinite(speciesId) || !isPackageGrowthStage(stage)) return null
  return { speciesId, stage }
}

export type WateringPackage = {
  id: string
  name: string
  durationMinutes: number
  price: number
  /** Display label; kept in sync with growthPercentFromPrice(price). */
  growthBonus: string
  /** Admin-set earnings rate used for claim amount (price × %). */
  earningsPercent: number
  description: string
  /** Free-text promo / status label, e.g. "Sale 90%", "New", "Limited". */
  notes: string
  /** When set, notes auto-clear at this unix ms (e.g. auto "New" for 1 day). */
  notesExpiresAt: number | null
  /** Admin-uploaded package photo as a compressed data URL. */
  imageDataUrl: string | null
  /**
   * Which /user/package stage investment this row powers.
   * Null = legacy global fallback.
   */
  growthStage: PackageGrowthStage | null
  /** Plant this stage belongs to. Null = legacy global fallback. */
  speciesId: number | null
  status: PackageStatus
}

export const PACKAGES_UPDATED_EVENT = "plantito-packages-updated"
const PACKAGES_BROADCAST_CHANNEL = "plantito-packages"

const PACKAGE_IMAGE_MAX_EDGE = 320
const PACKAGE_IMAGE_QUALITY = 0.72
const PACKAGE_IMAGE_MAX_BYTES = 180_000

function isPackageImageDataUrl(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("data:image/") &&
    value.length > 32 &&
    value.length <= PACKAGE_IMAGE_MAX_BYTES * 2
  )
}

/** Resize + compress an image file for localStorage-backed package photos. */
export async function readPackageImageFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.")
  }

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(
    1,
    PACKAGE_IMAGE_MAX_EDGE / Math.max(bitmap.width, bitmap.height),
  )
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    bitmap.close()
    throw new Error("Could not process that image.")
  }
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  let quality = PACKAGE_IMAGE_QUALITY
  let dataUrl = canvas.toDataURL("image/jpeg", quality)
  while (dataUrl.length > PACKAGE_IMAGE_MAX_BYTES && quality > 0.4) {
    quality -= 0.08
    dataUrl = canvas.toDataURL("image/jpeg", quality)
  }
  if (dataUrl.length > PACKAGE_IMAGE_MAX_BYTES) {
    throw new Error("Image is too large. Try a smaller photo.")
  }
  return dataUrl
}

export const AUTO_NEW_PACKAGE_NOTES = "New"
export const AUTO_NEW_PACKAGE_NOTES_TTL_MS = 24 * 60 * 60 * 1000

export const PACKAGES_STORAGE_KEY = "pay-yaman-admin-packages"

/** Lowest package price members can be offered. */
export const MIN_PACKAGE_PRICE = 500
export const MIN_PACKAGE_DURATION_MINUTES = 1

/** Plant growth exp from price at a plant’s unlock level. */
export function growthPercentFromPrice(price: number, unlockLevel = 1) {
  const rate = pesosPerExp(unlockLevel)
  return Math.max(0, Math.floor(price / rate))
}

export function formatGrowthBonus(value: number) {
  return `+${value} exp`
}

export function formatEarningsPercent(value: number) {
  return `+${value}% earnings`
}

export function parsePercentLabel(label: string) {
  const match = label.match(/(\d+)/)
  return match ? Number(match[1]) : 0
}

const DURATION_HOUR_MINUTES = 60
const DURATION_DAY_MINUTES = 60 * 24
/** Display month ≈ 30 days. Storage stays in minutes. */
const DURATION_MONTH_MINUTES = DURATION_DAY_MINUTES * 30

/**
 * Compact grow window for member/admin copy.
 * Ladder: minutes → hours → days → months (30-day months).
 */
export function formatDuration(minutes: number) {
  const total = Math.max(0, Math.round(minutes))
  if (total <= 0) return "0m"

  if (total < DURATION_HOUR_MINUTES) return `${total}m`

  if (total < DURATION_DAY_MINUTES) {
    const hours = Math.floor(total / DURATION_HOUR_MINUTES)
    const mins = total % DURATION_HOUR_MINUTES
    return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`
  }

  if (total < DURATION_MONTH_MINUTES) {
    const days = Math.floor(total / DURATION_DAY_MINUTES)
    const rem = total % DURATION_DAY_MINUTES
    const hours = Math.floor(rem / DURATION_HOUR_MINUTES)
    return hours === 0 ? `${days}d` : `${days}d ${hours}h`
  }

  const months = Math.floor(total / DURATION_MONTH_MINUTES)
  const rem = total % DURATION_MONTH_MINUTES
  const days = Math.floor(rem / DURATION_DAY_MINUTES)
  return days === 0 ? `${months}mo` : `${months}mo ${days}d`
}

/** Each plan runs exactly one grow cycle. */
export function planCyclesFromDuration(_minutes?: number) {
  return 1
}

export function formatPlanTerm(minutes: number) {
  return formatDuration(minutes)
}

/** Clear notes once notesExpiresAt has passed. */
export function expirePackageNotes(
  pkg: WateringPackage,
  now = Date.now(),
): WateringPackage {
  if (
    pkg.notesExpiresAt != null &&
    Number.isFinite(pkg.notesExpiresAt) &&
    now >= pkg.notesExpiresAt
  ) {
    return { ...pkg, notes: "", notesExpiresAt: null }
  }
  return pkg
}

/** Auto "New" tag for admin-created packages (blank notes), lasting 1 day. */
export function createPackageNotes(formNotes: string, now = Date.now()) {
  const trimmed = formNotes.trim()
  if (trimmed) {
    return { notes: trimmed, notesExpiresAt: null as number | null }
  }
  return {
    notes: AUTO_NEW_PACKAGE_NOTES,
    notesExpiresAt: now + AUTO_NEW_PACKAGE_NOTES_TTL_MS,
  }
}

export function buildPlantStagePackage(
  speciesId: number,
  speciesName: string,
  stage: PackageGrowthStage,
  overrides?: Partial<
    Pick<
      WateringPackage,
      "durationMinutes" | "earningsPercent" | "status" | "price"
    >
  > & { unlockLevel?: number },
): WateringPackage {
  const band = getPackageStageBand(stage)!
  const unlockLevel =
    overrides?.unlockLevel ?? unlockLevelForSpeciesId(speciesId)
  const price =
    overrides?.price ?? priceForPackageStage(stage, unlockLevel)
  return {
    id: plantStagePackageId(speciesId, stage),
    name: speciesName,
    durationMinutes:
      overrides?.durationMinutes ?? band.defaultDurationMinutes,
    price,
    growthBonus: formatGrowthBonus(band.exp),
    earningsPercent:
      overrides?.earningsPercent ?? band.defaultEarningsPercent,
    description: `${speciesName} plant package.`,
    notes: "",
    notesExpiresAt: null,
    imageDataUrl: null,
    growthStage: stage,
    speciesId,
    status: overrides?.status ?? "active",
  }
}

/** Full catalog: one mature package per plant. */
export function buildInitialPlantStagePackages(
  plants = SEED_PLANT_SPECIES,
): WateringPackage[] {
  return plants.flatMap((species) =>
    PACKAGE_GROWTH_STAGES.map((band) =>
      buildPlantStagePackage(species.id, species.name, band.stage, { unlockLevel: species.unlockLevel }),
    ),
  )
}

export const initialPackages: WateringPackage[] =
  buildInitialPlantStagePackages()

function isPackageStatus(value: unknown): value is PackageStatus {
  return value === "active" || value === "unavailable"
}

/** Normalize stored / legacy packages onto the current shape. */
export function normalizeWateringPackage(value: unknown): WateringPackage | null {
  if (!value || typeof value !== "object") return null
  const pkg = value as Partial<WateringPackage> & { growthBonus?: string }
  if (
    typeof pkg.id !== "string" ||
    typeof pkg.name !== "string" ||
    typeof pkg.durationMinutes !== "number" ||
    typeof pkg.price !== "number" ||
    typeof pkg.description !== "string" ||
    !isPackageStatus(pkg.status)
  ) {
    return null
  }

  const notesExpiresAt =
    typeof pkg.notesExpiresAt === "number" && Number.isFinite(pkg.notesExpiresAt)
      ? pkg.notesExpiresAt
      : null

  const parsedId = parsePlantStagePackageId(pkg.id)
  const growthStage = isPackageGrowthStage(pkg.growthStage)
    ? pkg.growthStage
    : (parsedId?.stage ?? null)
  const speciesId =
    typeof pkg.speciesId === "number" && Number.isFinite(pkg.speciesId)
      ? pkg.speciesId
      : (parsedId?.speciesId ?? null)

  const unlockLevel = unlockLevelForSpeciesId(speciesId)
  const earningsPercent =
    typeof pkg.earningsPercent === "number" && Number.isFinite(pkg.earningsPercent)
      ? Math.max(MIN_PACKAGE_EARNINGS_PERCENT, Math.round(pkg.earningsPercent))
      : typeof pkg.growthBonus === "string"
        ? Math.max(
            MIN_PACKAGE_EARNINGS_PERCENT,
            parsePercentLabel(pkg.growthBonus),
          )
        : growthPercentFromPrice(pkg.price, unlockLevel)

  // Keep admin-set price (never below member minimum); fall back when missing.
  const price =
    Number.isFinite(pkg.price) && pkg.price > 0
      ? Math.max(MIN_PACKAGE_PRICE, pkg.price)
      : growthStage
        ? priceForPackageStage(growthStage, unlockLevel)
        : MIN_PACKAGE_PRICE
  const growthBonus = growthStage
    ? formatGrowthBonus(getPackageStageBand(growthStage)?.exp ?? 100)
    : formatGrowthBonus(growthPercentFromPrice(price, unlockLevel))

  return expirePackageNotes({
    id: pkg.id,
    name: pkg.name,
    durationMinutes: pkg.durationMinutes,
    price,
    growthBonus,
    earningsPercent,
    description: pkg.description,
    notes: typeof pkg.notes === "string" ? pkg.notes : "",
    notesExpiresAt,
    imageDataUrl: isPackageImageDataUrl(pkg.imageDataUrl)
      ? pkg.imageDataUrl
      : null,
    growthStage,
    speciesId,
    status: pkg.status,
  })
}

/**
 * Ensure every plant has a mature package. Keeps admin price/duration/earnings.
 */
export function ensurePlantStageCatalog(
  packages: WateringPackage[],
): { packages: WateringPackage[]; changed: boolean } {
  const byId = new Map(packages.map((pkg) => [pkg.id, pkg]))
  let changed = false
  const next: WateringPackage[] = []
  const resetDurations = shouldResetDurationsToOneMinute()

  const plants = getPlantSpeciesCatalog()
  for (const species of plants) {
    for (const band of PACKAGE_GROWTH_STAGES) {
      const id = plantStagePackageId(species.id, band.stage)
      const existing = byId.get(id)
      if (existing) {
        const legacyEarnings = LEGACY_DEFAULT_EARNINGS[band.stage]
        const earningsPercent =
          existing.earningsPercent === legacyEarnings
            ? band.defaultEarningsPercent
            : Math.max(
                MIN_PACKAGE_EARNINGS_PERCENT,
                existing.earningsPercent,
              )
        const durationMinutes = resetDurations
          ? band.defaultDurationMinutes
          : Math.max(MIN_PACKAGE_DURATION_MINUTES, existing.durationMinutes)
        const price =
          Number.isFinite(existing.price) && existing.price > 0
            ? Math.max(MIN_PACKAGE_PRICE, existing.price)
            : priceForPackageStage(band.stage, species.unlockLevel)
        const synced: WateringPackage = {
          ...existing,
          speciesId: species.id,
          growthStage: band.stage,
          name: species.name,
          price,
          growthBonus: formatGrowthBonus(band.exp),
          earningsPercent,
          durationMinutes,
          description: `${species.name} plant package.`,
          imageDataUrl: existing.imageDataUrl,
          status: "active",
        }
        if (
          existing.speciesId !== synced.speciesId ||
          existing.growthStage !== synced.growthStage ||
          existing.name !== synced.name ||
          existing.price !== synced.price ||
          existing.growthBonus !== synced.growthBonus ||
          existing.earningsPercent !== synced.earningsPercent ||
          existing.durationMinutes !== synced.durationMinutes ||
          existing.description !== synced.description ||
          existing.status !== "active"
        ) {
          changed = true
        }
        next.push(synced)
        byId.delete(id)
      } else {
        changed = true
        next.push(
          buildPlantStagePackage(species.id, species.name, band.stage, {
            unlockLevel: species.unlockLevel,
          }),
        )
      }
    }
  }

  // Drop legacy non-mature / orphan rows so catalog stays one mature plan per plant.
  if (byId.size > 0) changed = true
  if (resetDurations) markDurationsResetToOneMinute()

  return { packages: next, changed }
}

export function loadStoredPackages(): WateringPackage[] | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(PACKAGES_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return null
    const normalized = parsed
      .map(normalizeWateringPackage)
      .filter((pkg): pkg is WateringPackage => pkg !== null)
    if (normalized.length === 0) return null

    const { packages: catalog, changed } = ensurePlantStageCatalog(normalized)

    const expiredCleared = catalog.some((pkg, index) => {
      const before = parsed[index] as Partial<WateringPackage> | undefined
      return (
        typeof before?.notes === "string" &&
        before.notes !== "" &&
        pkg.notes === "" &&
        before.notesExpiresAt != null
      )
    })
    if (expiredCleared || changed) {
      savePackages(catalog)
    }

    return catalog
  } catch {
    return null
  }
}

function notifyPackagesUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(PACKAGES_UPDATED_EVENT))
  try {
    const channel = new BroadcastChannel(PACKAGES_BROADCAST_CHANNEL)
    channel.postMessage({ type: PACKAGES_UPDATED_EVENT })
    channel.close()
  } catch {
    // BroadcastChannel unavailable — same-tab event + storage still work.
  }
}

export function savePackages(nextPackages: WateringPackage[]) {
  window.localStorage.setItem(
    PACKAGES_STORAGE_KEY,
    JSON.stringify(nextPackages),
  )
  notifyPackagesUpdated()
}

/**
 * Template for a plant's growth stage.
 * Prefers plant-specific row, then any matching stage, then fallbacks.
 */
export function getPackageTemplateForStage(
  stage: PackageGrowthStage | string,
  templates = getAvailablePackages(),
  speciesId?: number | null,
  fallbackIndex = 0,
): WateringPackage | null {
  if (templates.length === 0) return null

  if (typeof speciesId === "number") {
    const forPlant = templates.find(
      (pkg) => pkg.speciesId === speciesId && pkg.growthStage === stage,
    )
    if (forPlant) return forPlant
  }

  const exact = templates.find(
    (pkg) => pkg.growthStage === stage && pkg.speciesId == null,
  )
  if (exact) return exact

  const anyStage = templates.find((pkg) => pkg.growthStage === stage)
  if (anyStage) return anyStage

  const unstaged = templates.filter((pkg) => pkg.growthStage == null)
  if (unstaged.length > 0) {
    return unstaged[fallbackIndex % unstaged.length] ?? unstaged[0]
  }
  return templates[fallbackIndex % templates.length] ?? templates[0]
}

/** Mature package for one plant from the catalog. */
export function getPlantStagePackages(
  speciesId: number,
  catalog = getPackageCatalog(),
): WateringPackage[] {
  return PACKAGE_GROWTH_STAGES.map((band) => {
    const id = plantStagePackageId(speciesId, band.stage)
    return (
      catalog.find((pkg) => pkg.id === id) ??
      buildPlantStagePackage(
        speciesId,
        getPlantSpeciesCatalog().find((p) => p.id === speciesId)?.name ??
          "Plant",
        band.stage,
      )
    )
  })
}

/** Active mature package for a plant, if configured. */
export function getMaturePackageForSpecies(
  speciesId: number,
  catalog = getPackageCatalog(),
): WateringPackage | null {
  const matureId = plantStagePackageId(speciesId, "mature")
  return (
    catalog.find(
      (pkg) =>
        pkg.status === "active" &&
        (pkg.id === matureId ||
          (pkg.speciesId === speciesId && pkg.growthStage === "mature")),
    ) ?? null
  )
}

/** Catalog members can buy — active packages from admin storage (or seed). */
export function getAvailablePackages(): WateringPackage[] {
  const catalog = loadStoredPackages() ?? initialPackages
  return catalog.filter((pkg) => pkg.status === "active")
}

export function getPackageCatalog(): WateringPackage[] {
  return loadStoredPackages() ?? initialPackages
}

/** After admin adds a plant, fill missing Seed→Mature stage rows. */
export function syncPackageCatalogWithPlants() {
  const catalog = loadStoredPackages() ?? initialPackages
  const { packages, changed } = ensurePlantStageCatalog(catalog)
  if (changed) savePackages(packages)
  return packages
}
