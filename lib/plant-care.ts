import type { GardenStatus } from "@/lib/supabase/data"

/** Inclusive bounds for overlay delay after purchase / last care action. */
export const OVERLAY_DELAY_MIN_MS = 30 * 60 * 1000
export const OVERLAY_DELAY_MAX_MS = 90 * 60 * 1000
/** After care is due, how long the user has before the plant dies. */
export const CARE_DEATH_GRACE_MS = 60 * 1000 // TODO: raise after death flow is verified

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

/** Deterministic first-overlay delay (30–90 min) matching DB `plant_overlay_delay_seconds`. */
export function getInitialOverlayDelayMs(purchaseId: string) {
  const delaySeconds =
    OVERLAY_DELAY_MIN_SECONDS +
    (hashPurchaseId(purchaseId) % OVERLAY_DELAY_SPAN_SECONDS)
  return delaySeconds * 1000
}

/** Absolute due time for the next care overlay, or null if purchase time is invalid. */
export function getOverlayDueAtMs(
  purchaseId: string,
  purchasedAt: string,
  status: GardenStatus | undefined,
): number | null {
  const purchaseTimestamp = Date.parse(purchasedAt)
  if (!Number.isFinite(purchaseTimestamp)) return null

  const storedDueAt = status?.overlayDueAt
    ? Date.parse(status.overlayDueAt)
    : Number.NaN
  if (Number.isFinite(storedDueAt)) return storedDueAt
  return purchaseTimestamp + getInitialOverlayDelayMs(purchaseId)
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
