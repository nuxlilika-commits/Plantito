import type { GardenStatus } from "@/lib/supabase/data"

/** Hours after care clock starts until the next care task appears. */
export const OVERLAY_DELAY_MIN_MS = 10 * 60 * 60 * 1000
export const OVERLAY_DELAY_MAX_MS = 10 * 60 * 60 * 1000
/** After care appears (overdue), user has this long before the plant dies. */
export const CARE_DEATH_GRACE_MS = 60 * 60 * 1000

const OVERLAY_DELAY_MIN_SECONDS = OVERLAY_DELAY_MIN_MS / 1000
const OVERLAY_DELAY_SPAN_SECONDS =
  (OVERLAY_DELAY_MAX_MS - OVERLAY_DELAY_MIN_MS) / 1000 + 1

export type PlantCareStage = "pruning" | "pesticide" | "watering" | null

const OVERLAY_KINDS: Exclude<PlantCareStage, null>[] = [
  "pruning",
  "pesticide",
  "watering",
]

function hashPurchaseId(purchaseId: string) {
  let seed = 2166136261
  for (let index = 0; index < purchaseId.length; index += 1) {
    seed ^= purchaseId.charCodeAt(index)
    seed = Math.imul(seed, 16777619)
  }
  return seed >>> 0
}

export function getInitialOverlayKind(purchaseId: string) {
  return OVERLAY_KINDS[hashPurchaseId(purchaseId) % OVERLAY_KINDS.length]
}

/** Deterministic first-overlay delay matching DB `plant_overlay_delay_seconds` (10h). */
export function getInitialOverlayDelayMs(purchaseId: string) {
  const delaySeconds =
    OVERLAY_DELAY_MIN_SECONDS +
    (hashPurchaseId(purchaseId) % OVERLAY_DELAY_SPAN_SECONDS)
  return delaySeconds * 1000
}

/**
 * Absolute due time for the next care overlay.
 * Care clock starts only after first earnings claim (stored overlay_due_at).
 * No purchase-time fallback — null means care has not started yet.
 */
export function getOverlayDueAtMs(
  _purchaseId: string,
  _purchasedAt: string,
  status: GardenStatus | undefined,
): number | null {
  const storedDueAt = status?.overlayDueAt
    ? Date.parse(status.overlayDueAt)
    : Number.NaN
  return Number.isFinite(storedDueAt) ? storedDueAt : null
}

export function resolveOverlayKind(
  purchaseId: string,
  status: GardenStatus | undefined,
): Exclude<PlantCareStage, null> {
  return status?.overlayKind ?? getInitialOverlayKind(purchaseId)
}

export function getPlantCareStage(
  purchaseId: string,
  purchasedAt: string,
  status: GardenStatus | undefined,
  overlayNow: number | null,
): PlantCareStage {
  if (overlayNow === null) return null
  const overlayDueAt = getOverlayDueAtMs(purchaseId, purchasedAt, status)
  if (overlayDueAt === null || overlayNow < overlayDueAt) return null
  return resolveOverlayKind(purchaseId, status)
}

/** True when care has been overdue longer than the death grace window. */
export function isPlantDeadFromNeglect(
  purchaseId: string,
  purchasedAt: string,
  status: GardenStatus | undefined,
  now: number,
): boolean {
  const overlayDueAt = getOverlayDueAtMs(purchaseId, purchasedAt, status)
  if (overlayDueAt === null) return false
  return now >= overlayDueAt + CARE_DEATH_GRACE_MS
}

export type PlantDeathGraceUi = {
  remainingMs: number
  /** 0 = care just became due, 100 = grace exhausted (plant eligible to die) */
  urgencyPercent: number
  graceExpired: boolean
}

/** UI while care is overdue (matches when the care tool is shown). */
export function getPlantDeathGraceUi(
  purchaseId: string,
  purchasedAt: string,
  status: GardenStatus | undefined,
  now: number,
): PlantDeathGraceUi | null {
  const overlayDueAt = getOverlayDueAtMs(purchaseId, purchasedAt, status)
  if (overlayDueAt === null || now < overlayDueAt) return null
  const deathAt = overlayDueAt + CARE_DEATH_GRACE_MS
  if (now >= deathAt) {
    return { remainingMs: 0, urgencyPercent: 100, graceExpired: true }
  }
  const remainingMs = deathAt - now
  const elapsed = now - overlayDueAt
  const urgencyPercent = Math.min(
    100,
    Math.max(0, (elapsed / CARE_DEATH_GRACE_MS) * 100),
  )
  return { remainingMs, urgencyPercent, graceExpired: false }
}

export function formatDeathGraceRemaining(remainingMs: number) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1_000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes > 0) {
    return `${minutes}:${String(seconds).padStart(2, "0")}`
  }
  return `${seconds}s`
}

export function careStageCopy(stage: Exclude<PlantCareStage, null>) {
  if (stage === "pruning") {
    return {
      title: "Needs vines removed",
      body: "Remove vines so growth can continue.",
      action: "Remove vines",
    }
  }
  if (stage === "pesticide") {
    return {
      title: "Needs pesticide",
      body: "Spray pesticide so earnings continue.",
      action: "Spray Pesticide",
    }
  }
  return {
    title: "Needs water",
    body: "Water so the plant keeps earning.",
    action: "Water plant",
  }
}
