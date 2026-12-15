import {
  canPurchaseBundle,
  getBoosterOffer,
  getBundleOffer,
  priceForBundle,
  REMOVED_BOOSTER_IDS,
  type BundleKind,
} from "@/lib/mock/growth-offers"
import {
  getNextPlant,
  getPlantById,
  getUnlockedPlant,
} from "@/lib/mock/plant-species"
import {
  getPackageCatalog,
  getPackageStageBand,
  growthPercentFromPrice,
  planCyclesFromDuration,
  type WateringPackage,
} from "@/lib/mock/packages"
import { CURRENT_MEMBER_ID, isMemberSuspended } from "@/lib/mock/members"
import {
  chargePlantEarnings,
  chargeWallet,
  creditEarnings,
  loadWalletState,
} from "@/lib/mock/wallet"

export type BubbleSize = "small" | "medium" | "large"

export type PlantPurchase = {
  id: string
  packageId: string
  packageName: string
  /** Snapshot of package photo at purchase time. */
  imageDataUrl: string | null
  /** Max plant growth exp from this package (from package price). */
  growthPercent: number
  /** Exp granted so far — rises with the watering timer, full when it ends. */
  appliedGrowth: number
  /** Admin-set earnings % used for claim amount. */
  earningsPercent: number
  /** Claimable peso amount after watering completes (price × earnings %). */
  claimAmount: number
  durationMinutes: number
  price: number
  purchasedAt: string
  claimed: boolean
  bubbleSize: BubbleSize
  /** Percent positions inside the plant-growth frame. */
  bubbleX: number
  bubbleY: number
  /** Auto-grow plan this cycle belongs to, if any. */
  planId: string | null
  /** 1-based cycle index within the plan. */
  cycleIndex: number
}

export type AutoGrowPlanStatus = "active" | "completed"

export type AutoGrowPlan = {
  id: string
  packageId: string
  packageName: string
  imageDataUrl: string | null
  price: number
  durationMinutes: number
  growthPercent: number
  earningsPercent: number
  claimAmount: number
  cyclesTotal: number
  cyclesCompleted: number
  status: AutoGrowPlanStatus
  startedAt: string
}

export type ClaimBubble = {
  id: string
  label: string
  amount: number
  size: BubbleSize
  x: number
  y: number
  /** Purchase this chip belongs to. */
  purchaseId: string
}

export type HarvestChip = {
  id: string
  purchaseId: string
  label: string
  amount: number
  claimed: boolean
  size: BubbleSize
  x: number
  y: number
  /** Unix ms when this chip becomes visible. */
  appearsAt: number
}

export type PlantGrowth = {
  totalPercent: number
  /** Progress within the current growth cycle (0–100). Stays at 100 until next plant. */
  progress: number
  /** Highest plant unlock level reached (advances when starting the next plant). */
  level: number
  stage: PlantStage
  stageLabel: string
  purchases: PlantPurchase[]
  activeSessions: WateringSession[]
  completedPurchases: PlantPurchase[]
  claimableBubbles: ClaimBubble[]
  /** Levels gained during this sync (for toasts). */
  levelsGained: number
}

export type PlantMeta = {
  /** Completed full-growth cycles. */
  level: number
  /** Growth % already folded into finished cycles. */
  consumedGrowth: number
}

export const PLANT_META_STORAGE_KEY = "plantito-user-plant-meta"

export type WateringSession = {
  purchase: PlantPurchase
  endsAt: number
  totalMs: number
  remainingMs: number
  elapsedMs: number
  progress: number
}

export type PlantStage =
  | "seed"
  | "sprout"
  | "seedling"
  | "young"
  | "thriving"
  | "mature"

export const PLANT_PURCHASES_STORAGE_KEY = "plantito-user-purchases"
export const AUTO_GROW_PLAN_STORAGE_KEY = "plantito-user-auto-grow-plan"
const PENDING_PLANT_START_STORAGE_KEY = "plantito-pending-plant-start"
export const HARVEST_CHIPS_STORAGE_KEY = "plantito-user-harvest-chips"
export const PLANT_UPDATED_EVENT = "plantito-plant-updated"

/**
 * Wall-clock ms per package minute.
 * Real time: 1 plan minute = 1 wall-clock minute.
 */
export const PACKAGE_MINUTE_MS = 60_000

export const PLANT_GROWTH_STAGES: {
  stage: PlantStage
  min: number
  label: string
  shortLabel: string
  /** One-line stage meaning for headers / tooltips. */
  summary: string
}[] = [
  {
    stage: "seed",
    min: 0,
    label: "Seed",
    shortLabel: "Seed",
    summary: "Dormant in soil — start a plan to begin growth.",
  },
  {
    stage: "sprout",
    min: 10,
    label: "Sprout",
    shortLabel: "Sprout",
    summary: "A tender shoot breaks the surface.",
  },
  {
    stage: "seedling",
    min: 25,
    label: "Seedling",
    shortLabel: "Seedling",
    summary: "True leaves open and the stem firms up.",
  },
  {
    stage: "young",
    min: 50,
    label: "Young plant",
    shortLabel: "Young",
    summary: "Canopy fills out and early buds appear.",
  },
  {
    stage: "thriving",
    min: 75,
    label: "Thriving",
    shortLabel: "Thriving",
    summary: "Color deepens and blooms take hold.",
  },
  {
    stage: "mature",
    min: 90,
    label: "Mature",
    shortLabel: "Mature",
    summary: "Peak form — the full species silhouette.",
  },
]

const STAGE_THRESHOLDS = PLANT_GROWTH_STAGES

/** Spread claim bubbles around the foliage / pot area. */
const BUBBLE_SLOTS: { x: number; y: number }[] = [
  { x: 18, y: 20 },
  { x: 78, y: 16 },
  { x: 12, y: 42 },
  { x: 84, y: 38 },
  { x: 28, y: 12 },
  { x: 66, y: 48 },
  { x: 44, y: 8 },
  { x: 8, y: 28 },
  { x: 90, y: 26 },
  { x: 56, y: 18 },
]

export function parseGrowthPercent(growthBonus: string) {
  const match = growthBonus.match(/(\d+)/)
  return match ? Number(match[1]) : 0
}

/** @deprecated Use growthPercentFromPrice from packages. */
export function earningsPercentFromPrice(price: number) {
  return growthPercentFromPrice(price)
}

/** Growth exp for a package — stage band exp when bound; else price ÷ pesosPerExp. */
export function growthPercentFromPackage(
  pkg: Pick<WateringPackage, "price" | "growthStage" | "speciesId">,
) {
  if (pkg.growthStage) {
    const band = getPackageStageBand(pkg.growthStage)
    if (band) return band.exp
  }
  const unlockLevel =
    typeof pkg.speciesId === "number"
      ? (getPlantById(pkg.speciesId)?.unlockLevel ?? 1)
      : 1
  return growthPercentFromPrice(pkg.price, unlockLevel)
}

/** Admin-set earnings % for claim payouts. */
export function earningsPercentFromPackage(
  pkg: Pick<WateringPackage, "earningsPercent" | "price">,
) {
  if (
    typeof pkg.earningsPercent === "number" &&
    Number.isFinite(pkg.earningsPercent)
  ) {
    return Math.max(1, Math.round(pkg.earningsPercent))
  }
  return growthPercentFromPrice(pkg.price)
}

/** Claimable pesos = price + (price × earnings%). */
export function claimAmountFromPercent(price: number, percent: number) {
  const safePrice = Math.max(0, price)
  const profit = (safePrice * Math.max(0, percent)) / 100
  return Number((safePrice + profit).toFixed(2))
}

export function claimAmountFromPrice(price: number) {
  return claimAmountFromPercent(price, growthPercentFromPrice(price))
}

export function claimAmountFromPackage(
  pkg: Pick<WateringPackage, "earningsPercent" | "price">,
) {
  return claimAmountFromPercent(pkg.price, earningsPercentFromPackage(pkg))
}

export function bubbleSizeFromAmount(amount: number): BubbleSize {
  if (amount >= 50) return "large"
  if (amount >= 15) return "medium"
  return "small"
}

function hashId(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return hash
}

export function bubbleSlotForId(id: string, used = new Set<number>()) {
  const start = hashId(id) % BUBBLE_SLOTS.length
  for (let offset = 0; offset < BUBBLE_SLOTS.length; offset += 1) {
    const index = (start + offset) % BUBBLE_SLOTS.length
    if (!used.has(index)) {
      used.add(index)
      return { index, ...BUBBLE_SLOTS[index] }
    }
  }
  return { index: start, ...BUBBLE_SLOTS[start] }
}

export function getPurchaseDurationMs(durationMinutes: number) {
  return Math.max(1, durationMinutes) * PACKAGE_MINUTE_MS
}

export function getPurchaseEndsAt(purchase: PlantPurchase) {
  return (
    new Date(purchase.purchasedAt).getTime() +
    getPurchaseDurationMs(purchase.durationMinutes)
  )
}

/**
 * Exp granted for a purchase at `now` — scales with watering timer elapsed.
 * 0% at buy → 100% of growthPercent when the timer ends.
 */
export function appliedGrowthForPurchase(
  purchase: PlantPurchase,
  now = Date.now(),
) {
  const session = getWateringSession(purchase, now)
  if (session.remainingMs <= 0 || session.totalMs <= 0) {
    return purchase.growthPercent
  }
  const fraction = Math.min(1, Math.max(0, session.elapsedMs / session.totalMs))
  return Math.min(
    purchase.growthPercent,
    Math.floor(purchase.growthPercent * fraction),
  )
}

export function getWateringSession(
  purchase: PlantPurchase,
  now = Date.now(),
): WateringSession {
  const totalMs = getPurchaseDurationMs(purchase.durationMinutes)
  if (
    typeof window !== "undefined" &&
    window.localStorage.getItem(PENDING_PLANT_START_STORAGE_KEY) === purchase.id
  ) {
    return {
      purchase,
      endsAt: now + totalMs,
      totalMs,
      remainingMs: totalMs,
      elapsedMs: 0,
      progress: 0,
    }
  }
  const endsAt = getPurchaseEndsAt(purchase)
  const remainingMs = Math.max(0, endsAt - now)
  const elapsedMs = Math.min(totalMs, totalMs - remainingMs)
  const progress = totalMs <= 0 ? 1 : Math.min(1, elapsedMs / totalMs)

  return {
    purchase,
    endsAt,
    totalMs,
    remainingMs,
    elapsedMs,
    progress,
  }
}

export function isPurchaseComplete(purchase: PlantPurchase, now = Date.now()) {
  return getWateringSession(purchase, now).remainingMs <= 0
}

export function formatCountdown(remainingMs: number) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  return formatCountdownSeconds(totalSeconds)
}

/** Compact remaining-time label. Uses days once the window hits 24h+. */
export function formatCountdownSeconds(totalSeconds: number) {
  const safe = Math.max(0, Math.ceil(totalSeconds))
  const days = Math.floor(safe / 86_400)
  const hours = Math.floor((safe % 86_400) / 3_600)
  const minutes = Math.floor((safe % 3_600) / 60)
  const seconds = safe % 60

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`
  }
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

function normalizePurchase(row: Partial<PlantPurchase> & { id: string }): PlantPurchase | null {
  if (
    typeof row.packageId !== "string" ||
    typeof row.packageName !== "string" ||
    typeof row.durationMinutes !== "number" ||
    typeof row.price !== "number" ||
    typeof row.purchasedAt !== "string"
  ) {
    return null
  }

  const catalogPkg = getPackageCatalog().find((pkg) => pkg.id === row.packageId)
  const growthPercent =
    typeof row.growthPercent === "number"
      ? row.growthPercent
      : catalogPkg
        ? growthPercentFromPackage(catalogPkg)
        : growthPercentFromPrice(row.price)
  const earningsPercent =
    typeof row.earningsPercent === "number"
      ? row.earningsPercent
      : catalogPkg
        ? earningsPercentFromPackage(catalogPkg)
        : growthPercent
  const claimAmount =
    typeof row.claimAmount === "number"
      ? row.claimAmount
      : catalogPkg
        ? claimAmountFromPackage(catalogPkg)
        : claimAmountFromPercent(row.price, earningsPercent)
  const bubbleSize =
    row.bubbleSize === "small" ||
    row.bubbleSize === "medium" ||
    row.bubbleSize === "large"
      ? row.bubbleSize
      : bubbleSizeFromAmount(claimAmount)
  const slot = bubbleSlotForId(row.id)
  const appliedGrowth =
    typeof row.appliedGrowth === "number" && Number.isFinite(row.appliedGrowth)
      ? Math.max(0, Math.min(growthPercent, Math.floor(row.appliedGrowth)))
      : 0

  const imageDataUrl =
    typeof row.imageDataUrl === "string" &&
    row.imageDataUrl.startsWith("data:image/")
      ? row.imageDataUrl
      : catalogPkg?.imageDataUrl ?? null

  const planId =
    typeof row.planId === "string" && row.planId.length > 0 ? row.planId : null
  const cycleIndex =
    typeof row.cycleIndex === "number" &&
    Number.isFinite(row.cycleIndex) &&
    row.cycleIndex >= 1
      ? Math.floor(row.cycleIndex)
      : 1

  return {
    id: row.id,
    packageId: row.packageId,
    packageName: row.packageName,
    imageDataUrl,
    growthPercent,
    appliedGrowth,
    earningsPercent,
    claimAmount,
    durationMinutes: row.durationMinutes,
    price: row.price,
    purchasedAt: row.purchasedAt,
    claimed: Boolean(row.claimed),
    bubbleSize,
    bubbleX: typeof row.bubbleX === "number" ? row.bubbleX : slot.x,
    bubbleY: typeof row.bubbleY === "number" ? row.bubbleY : slot.y,
    planId,
    cycleIndex,
  }
}

function normalizeAutoGrowPlanStatus(value: unknown): AutoGrowPlanStatus | null {
  if (value === "active" || value === "completed") return value
  // Legacy cancelled plans.
  if (value === "stopped") return "completed"
  return null
}

function normalizeAutoGrowPlan(value: unknown): AutoGrowPlan | null {
  if (!value || typeof value !== "object") return null
  const row = value as Partial<AutoGrowPlan> & { status?: unknown }
  const status = normalizeAutoGrowPlanStatus(row.status)
  if (
    typeof row.id !== "string" ||
    typeof row.packageId !== "string" ||
    typeof row.packageName !== "string" ||
    typeof row.price !== "number" ||
    typeof row.durationMinutes !== "number" ||
    typeof row.growthPercent !== "number" ||
    typeof row.earningsPercent !== "number" ||
    typeof row.claimAmount !== "number" ||
    typeof row.cyclesTotal !== "number" ||
    typeof row.cyclesCompleted !== "number" ||
    typeof row.startedAt !== "string" ||
    !status
  ) {
    return null
  }

  return {
    id: row.id,
    packageId: row.packageId,
    packageName: row.packageName,
    imageDataUrl:
      typeof row.imageDataUrl === "string" &&
      row.imageDataUrl.startsWith("data:image/")
        ? row.imageDataUrl
        : null,
    price: row.price,
    durationMinutes: row.durationMinutes,
    growthPercent: row.growthPercent,
    earningsPercent: row.earningsPercent,
    claimAmount: row.claimAmount,
    // Plans are always one cycle; clamp legacy multi-cycle rows.
    cyclesTotal: 1,
    cyclesCompleted: Math.max(0, Math.min(1, Math.floor(row.cyclesCompleted))),
    status,
    startedAt: row.startedAt,
  }
}

export function loadAutoGrowPlan(): AutoGrowPlan | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(AUTO_GROW_PLAN_STORAGE_KEY)
    if (!raw) return null
    return normalizeAutoGrowPlan(JSON.parse(raw))
  } catch {
    return null
  }
}

function saveAutoGrowPlan(plan: AutoGrowPlan | null, notify = true) {
  if (typeof window === "undefined") return
  if (!plan) {
    window.localStorage.removeItem(AUTO_GROW_PLAN_STORAGE_KEY)
  } else {
    window.localStorage.setItem(AUTO_GROW_PLAN_STORAGE_KEY, JSON.stringify(plan))
  }
  if (notify) notifyPlantUpdated()
}

/** Active auto-grow plan still running (or finishing its last cycle). */
export function getActiveAutoGrowPlan(): AutoGrowPlan | null {
  const plan = loadAutoGrowPlan()
  if (!plan || plan.status !== "active") return null
  return plan
}

function createPlanCyclePurchase(
  plan: AutoGrowPlan,
  cycleIndex: number,
  purchasedAt: string,
): PlantPurchase {
  const purchaseId = `plan-${plan.id}-c${cycleIndex}-${Date.now()}`
  const usedSlots = new Set(
    loadPlantPurchases().map((purchase) => {
      const match = BUBBLE_SLOTS.findIndex(
        (slot) => slot.x === purchase.bubbleX && slot.y === purchase.bubbleY,
      )
      return match >= 0 ? match : hashId(purchase.id) % BUBBLE_SLOTS.length
    }),
  )
  const slot = bubbleSlotForId(purchaseId, usedSlots)

  return {
    id: purchaseId,
    packageId: plan.packageId,
    packageName: plan.packageName,
    imageDataUrl: plan.imageDataUrl,
    growthPercent: plan.growthPercent,
    appliedGrowth: 0,
    earningsPercent: plan.earningsPercent,
    claimAmount: plan.claimAmount,
    durationMinutes: plan.durationMinutes,
    price: plan.price,
    purchasedAt,
    claimed: false,
    bubbleSize: bubbleSizeFromAmount(plan.claimAmount),
    bubbleX: slot.x,
    bubbleY: slot.y,
    planId: plan.id,
    cycleIndex,
  }
}

/**
 * When a plan cycle ends, mark progress and auto-start the next cycle
 * until the term finishes.
 */
export function advanceAutoGrowPlan(now = Date.now()): AutoGrowPlan | null {
  const plan = loadAutoGrowPlan()
  if (!plan || plan.status !== "active") return plan

  const purchases = loadPlantPurchases().filter(
    (purchase) => purchase.planId === plan.id,
  )
  const completed = purchases.filter((purchase) =>
    isPurchaseComplete(purchase, now),
  ).length
  const hasActive = purchases.some(
    (purchase) => !isPurchaseComplete(purchase, now),
  )

  let next: AutoGrowPlan = {
    ...plan,
    cyclesCompleted: Math.max(plan.cyclesCompleted, completed),
  }

  if (hasActive) {
    if (next.cyclesCompleted !== plan.cyclesCompleted) {
      saveAutoGrowPlan(next, false)
    }
    return next
  }

  if (next.cyclesCompleted >= next.cyclesTotal) {
    next = {
      ...next,
      status: "completed",
    }
    saveAutoGrowPlan(next, false)
    return next
  }

  // Term still open and idle — spawn the next prepaid cycle.
  const cycleIndex = next.cyclesCompleted + 1
  const purchase = createPlanCyclePurchase(
    next,
    cycleIndex,
    new Date(now).toISOString(),
  )
  savePlantPurchases([purchase, ...loadPlantPurchases()], false)
  saveAutoGrowPlan(next, false)
  return next
}

function notifyPlantUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(PLANT_UPDATED_EVENT))
}

export function loadPlantPurchases(): PlantPurchase[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(PLANT_PURCHASES_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((row) => {
        if (!row || typeof row !== "object") return null
        const partial = row as Partial<PlantPurchase>
        if (typeof partial.id !== "string") return null
        return normalizePurchase(partial as Partial<PlantPurchase> & { id: string })
      })
      .filter((row): row is PlantPurchase => Boolean(row))
  } catch {
    return []
  }
}

export function getPlantInvestmentTotal(
  purchases: PlantPurchase[] = loadPlantPurchases(),
) {
  return purchases.reduce((total, purchase) => {
    // Later auto-grow cycles reuse the original investment.
    if (purchase.planId !== null && purchase.cycleIndex !== 1) return total
    return total + purchase.price
  }, 0)
}

export function savePlantPurchases(purchases: PlantPurchase[], notify = true) {
  window.localStorage.setItem(
    PLANT_PURCHASES_STORAGE_KEY,
    JSON.stringify(purchases),
  )
  if (notify) notifyPlantUpdated()
}

/** Start a just-purchased plan when its destination plant page is ready. */
export function activatePendingPlantStart(now = Date.now()) {
  if (typeof window === "undefined") return false
  const pendingId = window.localStorage.getItem(PENDING_PLANT_START_STORAGE_KEY)
  if (!pendingId) return false

  const purchases = loadPlantPurchases()
  const pendingPurchase = purchases.find((purchase) => purchase.id === pendingId)
  if (!pendingPurchase) {
    window.localStorage.removeItem(PENDING_PLANT_START_STORAGE_KEY)
    return false
  }

  const startedAt = new Date(now).toISOString()
  savePlantPurchases(
    purchases.map((purchase) =>
      purchase.id === pendingId ? { ...purchase, purchasedAt: startedAt } : purchase,
    ),
    false,
  )
  const plan = loadAutoGrowPlan()
  if (plan && plan.id === pendingPurchase.planId) {
    saveAutoGrowPlan({ ...plan, startedAt }, false)
  }
  window.localStorage.removeItem(PENDING_PLANT_START_STORAGE_KEY)
  notifyPlantUpdated()
  return true
}

export type PurchasePackageResult =
  | {
      ok: true
      purchase: PlantPurchase
      plan: AutoGrowPlan
      deposit: number
      earnings: number
      session: WateringSession
    }
  | {
      ok: false
      error: "insufficient_funds" | "suspended" | "rate_limited"
      deposit: number
      earnings: number
      /** Present when another watering session is still running. */
      activeSession?: WateringSession
      activePlan?: AutoGrowPlan
    }

/** Earliest-ending in-progress watering session, if any. */
export function getActiveWateringSession(
  now = Date.now(),
): WateringSession | null {
  const active = loadPlantPurchases()
    .map((purchase) => getWateringSession(purchase, now))
    .filter((session) => session.remainingMs > 0)
    .sort((a, b) => a.endsAt - b.endsAt)
  return active[0] ?? null
}

export type PurchasePayment =
  | { source: "wallet" }
  | {
      source: "external"
      methodName: string
      reference: string
    }

/** Start a prepaid auto-grow plan (first cycle begins immediately). */
export function purchasePackage(
  pkg: WateringPackage,
  payment: PurchasePayment = { source: "wallet" },
  options: { deferStartUntilPlantPage?: boolean } = {},
): PurchasePackageResult {
  const wallet = loadWalletState()

  if (isMemberSuspended(CURRENT_MEMBER_ID)) {
    return {
      ok: false,
      error: "suspended",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const activePlan = getActiveAutoGrowPlan()
  if (activePlan) {
    return {
      ok: false,
      error: "rate_limited",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
      activePlan,
      activeSession: getActiveWateringSession() ?? undefined,
    }
  }

  const activeSession = getActiveWateringSession()
  if (activeSession) {
    return {
      ok: false,
      error: "rate_limited",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
      activeSession,
    }
  }

  // Buying the next plant at 100% advances the cycle (bar resets to 0).
  let shouldAdvanceToSpecies: number | null = null
  if (typeof pkg.speciesId === "number") {
    const growth = getPlantGrowth()
    const currentLevel = effectivePlantLevel(growth.level)
    const current = getUnlockedPlant(currentLevel)
    const next = getNextPlant(currentLevel)
    if (next && pkg.speciesId === next.id) {
      if (growth.progress < 100) {
        return {
          ok: false,
          error: "rate_limited",
          deposit: wallet.deposit,
          earnings: wallet.earnings,
        }
      }
      shouldAdvanceToSpecies = pkg.speciesId
    } else if (growth.progress >= 100 && pkg.speciesId === current.id) {
      // Current plant is finished — invest on the next plant instead.
      return {
        ok: false,
        error: "rate_limited",
        deposit: wallet.deposit,
        earnings: wallet.earnings,
      }
    }
  }

  const planId = `plan-${pkg.id}-${Date.now()}`
  let purchasedAt = new Date().toISOString()
  let deposit = wallet.deposit
  let earnings = wallet.earnings

  if (payment.source === "wallet") {
    const charge = chargeWallet({
      id: `buy-${planId}`,
      amount: pkg.price,
      label: pkg.name,
      kind: "package",
      fee: 0,
    })

    if (!charge.ok) {
      return {
        ok: false,
        error: "insufficient_funds",
        deposit: charge.deposit,
        earnings: charge.earnings,
      }
    }

    purchasedAt = charge.activity.at
    deposit = charge.deposit
    earnings = charge.earnings
  } else {
    const reference = payment.reference.trim()
    if (!reference) {
      return {
        ok: false,
        error: "insufficient_funds",
        deposit: wallet.deposit,
        earnings: wallet.earnings,
      }
    }
  }

  if (shouldAdvanceToSpecies != null) {
    const advanced = advanceToNextPlantCycle(shouldAdvanceToSpecies)
    if (!advanced.ok) {
      return {
        ok: false,
        error: "rate_limited",
        deposit,
        earnings,
      }
    }
  }

  const growthPercent = growthPercentFromPackage(pkg)
  const earningsPercent = earningsPercentFromPackage(pkg)
  const claimAmount = claimAmountFromPercent(pkg.price, earningsPercent)
  const plan: AutoGrowPlan = {
    id: planId,
    packageId: pkg.id,
    packageName: pkg.name,
    imageDataUrl: pkg.imageDataUrl,
    price: pkg.price,
    durationMinutes: pkg.durationMinutes,
    growthPercent,
    earningsPercent,
    claimAmount,
    cyclesTotal: planCyclesFromDuration(),
    cyclesCompleted: 0,
    status: "active",
    startedAt: purchasedAt,
  }

  const purchase = createPlanCyclePurchase(plan, 1, purchasedAt)
  if (options.deferStartUntilPlantPage && typeof window !== "undefined") {
    window.localStorage.setItem(PENDING_PLANT_START_STORAGE_KEY, purchase.id)
  }
  savePlantPurchases([purchase, ...loadPlantPurchases()])
  saveAutoGrowPlan(plan, false)

  return {
    ok: true,
    purchase,
    plan,
    deposit,
    earnings,
    session: getWateringSession(purchase),
  }
}

export type ClaimResult =
  | { ok: true; amount: number; earnings: number; deposit: number }
  | { ok: false; error: "not_found" | "still_watering" | "already_claimed" }

/** Persist timer-based appliedGrowth (full grant once watering ends). */
function syncAppliedGrowth(
  purchases: PlantPurchase[],
  now = Date.now(),
): PlantPurchase[] {
  let changed = false
  const next = purchases.map((purchase) => {
    const applied = appliedGrowthForPurchase(purchase, now)
    if (applied === purchase.appliedGrowth) return purchase
    changed = true
    return { ...purchase, appliedGrowth: applied }
  })
  if (changed) savePlantPurchases(next)
  return next
}

function mulberry32(seed: number) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

/** Split a harvest total into random chip amounts that still sum exactly. */
export function splitHarvestAmounts(total: number, seedKey: string): number[] {
  const cents = Math.round(Math.max(0, total) * 100)
  if (cents <= 0) return []

  const rand = mulberry32(hashId(seedKey) || 1)
  let count = 1
  if (cents > 100) count = 2 + Math.floor(rand() * 2) // 2–3
  if (cents > 500) count = 3 + Math.floor(rand() * 3) // 3–5
  if (cents > 2000) count = 4 + Math.floor(rand() * 4) // 4–7
  count = Math.min(count, cents)

  const weights = Array.from({ length: count }, () => 0.35 + rand())
  const weightSum = weights.reduce((sum, value) => sum + value, 0)
  const chunks: number[] = []
  let allocated = 0
  for (let i = 0; i < count - 1; i += 1) {
    const share = Math.max(1, Math.floor((cents * weights[i]) / weightSum))
    const next = Math.min(share, cents - allocated - (count - i - 1))
    chunks.push(next)
    allocated += next
  }
  chunks.push(cents - allocated)

  // Shuffle so larger chunks aren't always first.
  for (let i = chunks.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[chunks[i], chunks[j]] = [chunks[j], chunks[i]]
  }

  return chunks.map((value) => Number((value / 100).toFixed(2)))
}

function normalizeHarvestChip(value: unknown): HarvestChip | null {
  if (!value || typeof value !== "object") return null
  const row = value as Partial<HarvestChip>
  if (
    typeof row.id !== "string" ||
    typeof row.purchaseId !== "string" ||
    typeof row.label !== "string" ||
    typeof row.amount !== "number" ||
    typeof row.x !== "number" ||
    typeof row.y !== "number" ||
    typeof row.appearsAt !== "number"
  ) {
    return null
  }
  const size =
    row.size === "small" || row.size === "medium" || row.size === "large"
      ? row.size
      : bubbleSizeFromAmount(row.amount)
  return {
    id: row.id,
    purchaseId: row.purchaseId,
    label: row.label,
    amount: row.amount,
    claimed: Boolean(row.claimed),
    size,
    x: row.x,
    y: row.y,
    appearsAt: row.appearsAt,
  }
}

export function loadHarvestChips(): HarvestChip[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(HARVEST_CHIPS_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map(normalizeHarvestChip)
      .filter((chip): chip is HarvestChip => Boolean(chip))
  } catch {
    return []
  }
}

function saveHarvestChips(chips: HarvestChip[], notify = true) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(HARVEST_CHIPS_STORAGE_KEY, JSON.stringify(chips))
  if (notify) notifyPlantUpdated()
}

function buildHarvestChipsForPurchase(
  purchase: PlantPurchase,
  usedSlots: Set<number>,
): HarvestChip[] {
  const amounts = splitHarvestAmounts(
    purchase.claimAmount,
    `${purchase.id}:harvest`,
  )
  if (amounts.length === 0) return []

  const startsAt = new Date(purchase.purchasedAt).getTime()
  const endsAt = getPurchaseEndsAt(purchase)
  const span = Math.max(1, endsAt - startsAt)
  const rand = mulberry32(hashId(`${purchase.id}:spawn`) || 1)

  // Spread appear times randomly across the whole grow window.
  const appearTimes = amounts
    .map(() => {
      const t = 0.04 + rand() * 0.92 // keep a little padding at both ends
      return startsAt + Math.floor(span * t)
    })
    .sort((a, b) => a - b)

  return amounts.map((amount, index) => {
    const slot = bubbleSlotForId(`${purchase.id}-chip-${index}`, usedSlots)
    return {
      id: `${purchase.id}-chip-${index}`,
      purchaseId: purchase.id,
      label: `${purchase.packageName} harvest`,
      amount,
      claimed: false,
      size: bubbleSizeFromAmount(amount),
      x: slot.x + (rand() * 6 - 3),
      y: slot.y + (rand() * 6 - 3),
      appearsAt: appearTimes[index] ?? startsAt,
    }
  })
}

function chipsScheduledAfterEnd(
  chips: HarvestChip[],
  purchase: PlantPurchase,
): boolean {
  if (chips.length === 0) return false
  const endsAt = getPurchaseEndsAt(purchase)
  return chips.every((chip) => chip.appearsAt >= endsAt)
}

/** Create harvest chips as soon as a plan starts; they pop in over the timer. */
export function ensureHarvestChips(
  purchases: PlantPurchase[],
): HarvestChip[] {
  let existing = loadHarvestChips()
  const usedSlots = new Set<number>()
  for (const chip of existing) {
    const match = BUBBLE_SLOTS.findIndex(
      (slot) =>
        Math.abs(slot.x - chip.x) < 4 && Math.abs(slot.y - chip.y) < 4,
    )
    if (match >= 0) usedSlots.add(match)
  }

  let changed = false
  const created: HarvestChip[] = []

  for (const purchase of purchases) {
    if (purchase.claimed || purchase.claimAmount <= 0) continue

    const current = existing.filter((chip) => chip.purchaseId === purchase.id)
    const anyClaimed = current.some((chip) => chip.claimed)

    // Rebuild legacy end-only schedules if nothing has been claimed yet.
    if (current.length > 0 && !anyClaimed && chipsScheduledAfterEnd(current, purchase)) {
      existing = existing.filter((chip) => chip.purchaseId !== purchase.id)
      changed = true
    } else if (current.length > 0) {
      continue
    }

    const chips = buildHarvestChipsForPurchase(purchase, usedSlots)
    created.push(...chips)
  }

  if (!changed && created.length === 0) return existing
  const next = [...existing, ...created]
  saveHarvestChips(next, false)
  return next
}

export function getVisibleHarvestChips(now = Date.now()): HarvestChip[] {
  return ensureHarvestChips(loadPlantPurchases()).filter(
    (chip) => !chip.claimed && chip.appearsAt <= now,
  )
}

/** True while chips are still waiting to pop into view. */
export function hasPendingHarvestReveal(now = Date.now()): boolean {
  return ensureHarvestChips(loadPlantPurchases()).some(
    (chip) => !chip.claimed && chip.appearsAt > now,
  )
}

export function claimHarvestChip(chipId: string): ClaimResult {
  const chips = loadHarvestChips()
  const chipIndex = chips.findIndex((chip) => chip.id === chipId)
  if (chipIndex < 0) return { ok: false, error: "not_found" }

  const chip = chips[chipIndex]
  if (chip.claimed) return { ok: false, error: "already_claimed" }
  if (chip.appearsAt > Date.now()) return { ok: false, error: "still_watering" }

  const purchases = loadPlantPurchases()
  const purchase = purchases.find((row) => row.id === chip.purchaseId)
  if (!purchase) return { ok: false, error: "not_found" }
  if (purchase.claimed) return { ok: false, error: "already_claimed" }

  const credit = creditEarnings({
    id: `earn-${chip.id}`,
    amount: chip.amount,
    label: chip.label,
  })

  const nextChips = chips.map((row, index) =>
    index === chipIndex ? { ...row, claimed: true } : row,
  )
  saveHarvestChips(nextChips, false)

  const purchaseChips = nextChips.filter(
    (row) => row.purchaseId === purchase.id,
  )
  const allClaimed = purchaseChips.every((row) => row.claimed)
  if (allClaimed) {
    savePlantPurchases(
      purchases.map((row) =>
        row.id === purchase.id ? { ...row, claimed: true } : row,
      ),
      false,
    )
  }

  notifyPlantUpdated()

  return {
    ok: true,
    amount: chip.amount,
    earnings: credit.earnings,
    deposit: credit.deposit,
  }
}

/** @deprecated Prefer claimHarvestChip — kept for older call sites. */
export function claimPurchaseEarnings(purchaseId: string): ClaimResult {
  const chips = ensureHarvestChips(loadPlantPurchases()).filter(
    (chip) => chip.purchaseId === purchaseId && !chip.claimed,
  )
  if (chips.length === 0) {
    // Legacy single-bubble path before chips existed.
    const purchases = loadPlantPurchases()
    const index = purchases.findIndex((purchase) => purchase.id === purchaseId)
    if (index < 0) return { ok: false, error: "not_found" }

    const purchase = purchases[index]
    if (!isPurchaseComplete(purchase)) {
      return { ok: false, error: "still_watering" }
    }
    if (purchase.claimed) {
      return { ok: false, error: "already_claimed" }
    }

    const credit = creditEarnings({
      id: `earn-${purchase.id}`,
      amount: purchase.claimAmount,
      label: `${purchase.packageName} harvest`,
    })

    savePlantPurchases(
      purchases.map((row, rowIndex) =>
        rowIndex === index ? { ...row, claimed: true } : row,
      ),
    )

    return {
      ok: true,
      amount: purchase.claimAmount,
      earnings: credit.earnings,
      deposit: credit.deposit,
    }
  }

  return claimHarvestChip(chips[0].id)
}

export function getStageForProgress(progress: number) {
  let current = STAGE_THRESHOLDS[0]
  for (const entry of STAGE_THRESHOLDS) {
    if (progress >= entry.min) current = entry
  }
  return current
}

/**
 * Visual stage index 0–5 aligned to PLANT_GROWTH_STAGES milestones
 * (0 / 10 / 25 / 50 / 75 / 90), not evenly spaced /20 buckets.
 */
export function visualStageFromProgress(progress: number) {
  const value = Math.max(0, Math.min(100, progress))
  let index = 0
  for (let i = 0; i < STAGE_THRESHOLDS.length; i += 1) {
    if (value >= STAGE_THRESHOLDS[i].min) index = i
  }
  return index
}

/**
 * Characteristic preview % for a gameplay stage index.
 * Uses ~70% into the stage so features unlocked at `min` are clearly visible.
 */
export function progressForVisualStage(stageIndex: number) {
  const i = Math.max(0, Math.min(STAGE_THRESHOLDS.length - 1, stageIndex))
  const start = STAGE_THRESHOLDS[i].min
  const end =
    i < STAGE_THRESHOLDS.length - 1 ? STAGE_THRESHOLDS[i + 1].min : 100
  return Math.round(start + (end - start) * 0.7)
}

/** 0–1 blend from the current milestone toward the next (for live tap growth). */
export function milestoneBlend(progress: number) {
  const value = Math.max(0, Math.min(100, progress))
  const stage = visualStageFromProgress(value)
  const start = STAGE_THRESHOLDS[stage].min
  const end =
    stage < STAGE_THRESHOLDS.length - 1
      ? STAGE_THRESHOLDS[stage + 1].min
      : 100
  if (end <= start) return 1
  return Math.max(0, Math.min(1, (value - start) / (end - start)))
}

function defaultPlantMeta(): PlantMeta {
  return { level: 0, consumedGrowth: 0 }
}

function isPlantMeta(value: unknown): value is PlantMeta {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<PlantMeta>
  return (
    typeof row.level === "number" &&
    row.level >= 0 &&
    typeof row.consumedGrowth === "number" &&
    row.consumedGrowth >= 0
  )
}

export function loadPlantMeta(): PlantMeta {
  if (typeof window === "undefined") return defaultPlantMeta()
  try {
    const raw = window.localStorage.getItem(PLANT_META_STORAGE_KEY)
    if (!raw) return defaultPlantMeta()
    const parsed: unknown = JSON.parse(raw)
    return isPlantMeta(parsed) ? parsed : defaultPlantMeta()
  } catch {
    return defaultPlantMeta()
  }
}

export function savePlantMeta(meta: PlantMeta, notify = true) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(PLANT_META_STORAGE_KEY, JSON.stringify(meta))
  if (notify) notifyPlantUpdated()
}

/** Transient levels gained from advanceToNextPlantCycle (read once by getPlantGrowth). */
let pendingLevelsGained = 0

/**
 * Fold watering growth into the current cycle bar.
 * Progress caps at 100% and does not auto-reset — starting the next plant does.
 */
export function syncPlantGrowthCycles(totalPercent: number): {
  meta: PlantMeta
  progress: number
  levelsGained: number
} {
  const meta = loadPlantMeta()
  const { level } = meta
  let consumedGrowth = meta.consumedGrowth

  // Growth model may shrink totalPercent (e.g. completed→tapped). Rebase so
  // new taps can move the bar instead of staying stuck at 0 forever.
  if (consumedGrowth > totalPercent) {
    consumedGrowth = totalPercent
  }

  const available = Math.max(0, totalPercent - consumedGrowth)
  const progress = Math.min(100, Math.floor(available))

  if (consumedGrowth !== meta.consumedGrowth) {
    savePlantMeta({ level, consumedGrowth }, false)
  }

  const levelsGained = pendingLevelsGained
  pendingLevelsGained = 0

  return {
    meta: { level, consumedGrowth },
    progress,
    levelsGained,
  }
}

/** Effective catalog level (starter plants use unlockLevel 1). */
export function effectivePlantLevel(level: number) {
  return Math.max(1, Math.floor(Number(level)) || 1)
}

/**
 * When the current plant is at 100%, buying the next plant consumes that
 * cycle: level advances and the bar returns to 0 for the new plant.
 */
export function advanceToNextPlantCycle(speciesId: number): {
  ok: boolean
  levelsGained: number
  level: number
} {
  const meta = loadPlantMeta()
  const level = effectivePlantLevel(meta.level)
  const current = getUnlockedPlant(level)
  const next = getNextPlant(level)

  if (!next || next.id !== speciesId) {
    return { ok: false, levelsGained: 0, level: meta.level }
  }
  if (current.id === speciesId) {
    return { ok: false, levelsGained: 0, level: meta.level }
  }

  const purchases = syncAppliedGrowth(loadPlantPurchases())
  const totalPercent = purchases.reduce(
    (sum, purchase) =>
      sum +
      Math.min(
        appliedGrowthForPurchase(purchase),
        purchase.growthPercent,
      ),
    0,
  )
  const available = Math.max(0, totalPercent - meta.consumedGrowth)
  if (available < 100) {
    return { ok: false, levelsGained: 0, level: meta.level }
  }

  const nextLevel = Math.max(level + 1, next.unlockLevel)
  savePlantMeta(
    {
      level: nextLevel,
      consumedGrowth: meta.consumedGrowth + 100,
    },
    false,
  )
  pendingLevelsGained += 1
  return { ok: true, levelsGained: 1, level: nextLevel }
}

export function getPlantLevel() {
  return loadPlantMeta().level
}

export function getPlantGrowth(now = Date.now()): PlantGrowth {
  advanceAutoGrowPlan(now)
  const purchases = syncAppliedGrowth(loadPlantPurchases(), now)
  const sessions = purchases.map((purchase) =>
    getWateringSession(purchase, now),
  )
  const activeSessions = sessions
    .filter((session) => session.remainingMs > 0)
    .sort((a, b) => a.endsAt - b.endsAt)
  const completedPurchases = sessions
    .filter((session) => session.remainingMs <= 0)
    .map((session) => session.purchase)

  // Exp is released over the watering timer (0 → growthPercent).
  const totalPercent = purchases.reduce(
    (sum, purchase) =>
      sum +
      Math.min(
        appliedGrowthForPurchase(purchase, now),
        purchase.growthPercent,
      ),
    0,
  )
  const { meta, progress, levelsGained } = syncPlantGrowthCycles(totalPercent)
  const displayProgress = Math.min(100, progress)
  const stage = getStageForProgress(displayProgress)

  const harvestChips = ensureHarvestChips(purchases)
  const claimableBubbles: ClaimBubble[] = harvestChips
    .filter((chip) => !chip.claimed && chip.appearsAt <= now)
    .map((chip) => ({
      id: chip.id,
      purchaseId: chip.purchaseId,
      label: chip.label,
      amount: chip.amount,
      size: chip.size,
      x: chip.x,
      y: chip.y,
    }))

  return {
    totalPercent,
    progress: displayProgress,
    level: meta.level,
    stage: stage.stage,
    stageLabel: stage.label,
    purchases,
    activeSessions,
    completedPurchases,
    claimableBubbles,
    levelsGained,
  }
}

/** Resolve purchase rows against the current package catalog when needed. */
export function getPurchasedPackages(): WateringPackage[] {
  const catalog = getPackageCatalog()
  const byId = new Map(catalog.map((pkg) => [pkg.id, pkg]))
  return loadPlantPurchases()
    .map((purchase) => byId.get(purchase.packageId))
    .filter((pkg): pkg is WateringPackage => Boolean(pkg))
}

export type PurchaseBundleResult =
  | {
      ok: true
      kind: BundleKind
      speciesId: number
      grantedPercent: number
      progress: number
      level: number
      deposit: number
      earnings: number
      price: number
    }
  | {
      ok: false
      error:
        | "unavailable"
        | "insufficient_funds"
        | "suspended"
        | "payment_proof_required"
        | "already_there"
        | "wrong_plant"
      deposit: number
      earnings: number
    }

export function isInstantBundleAvailable(
  kind: BundleKind,
  speciesId: number,
) {
  const growth = getPlantGrowth()
  const currentLevel = effectivePlantLevel(growth.level)
  const current = getUnlockedPlant(currentLevel)
  const nextSpecies = getNextPlant(currentLevel)
  const isNextSpecies = nextSpecies?.id === speciesId

  if (isNextSpecies && growth.progress < 100) return false
  if (!isNextSpecies && current.id !== speciesId) return false

  const progressBefore = isNextSpecies ? 0 : growth.progress
  const offer = getBundleOffer(speciesId, kind)
  return Boolean(
    offer?.active && canPurchaseBundle(kind, progressBefore),
  )
}

/**
 * Instant cycle progress for the current plant.
 * Half growth → +exp to 50%. Instant Growth → +exp to 100%.
 * Only while still on Seed stage (under 10%). Grants growth after payment;
 * there is no timer or harvest chip.
 */
export function purchaseInstantBundle(
  kind: BundleKind,
  speciesId: number,
  payment: PurchasePayment,
): PurchaseBundleResult {
  const wallet = loadWalletState()
  if (isMemberSuspended(CURRENT_MEMBER_ID)) {
    return {
      ok: false,
      error: "suspended",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const growth = getPlantGrowth()
  const currentLevel = effectivePlantLevel(growth.level)
  const current = getUnlockedPlant(currentLevel)
  const nextSpecies = getNextPlant(currentLevel)

  let shouldAdvance = false
  // Bundle on the next plant is allowed only when current is finished at 100%.
  if (nextSpecies && speciesId === nextSpecies.id) {
    if (growth.progress < 100) {
      return {
        ok: false,
        error: "wrong_plant",
        deposit: wallet.deposit,
        earnings: wallet.earnings,
      }
    }
    shouldAdvance = true
  } else if (current.id !== speciesId) {
    return {
      ok: false,
      error: "wrong_plant",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const progressBefore = shouldAdvance ? 0 : growth.progress
  const offer = getBundleOffer(speciesId, kind)
  if (!offer?.active) {
    return {
      ok: false,
      error: "unavailable",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const target = offer.targetProgress
  if (!canPurchaseBundle(kind, progressBefore)) {
    return {
      ok: false,
      error: "already_there",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const needed = Math.max(1, target - progressBefore)
  const price = priceForBundle(kind, speciesId)
  const plantName =
    getPlantById(speciesId)?.name ?? current.name

  let deposit = wallet.deposit
  let earnings = wallet.earnings
  if (payment.source === "wallet") {
    const charge = chargePlantEarnings({
      id: `bundle-${speciesId}-${kind}-${Date.now()}`,
      amount: price,
      label: `${plantName} · ${offer.name}`,
      kind: "package",
      fee: 0,
    })
    if (!charge.ok) {
      return {
        ok: false,
        error: "insufficient_funds",
        deposit: charge.deposit,
        earnings: charge.earnings,
      }
    }
    deposit = charge.deposit
    earnings = charge.earnings
  } else if (!payment.reference.trim()) {
    return {
      ok: false,
      error: "payment_proof_required",
      deposit,
      earnings,
    }
  }

  if (shouldAdvance) {
    const advanced = advanceToNextPlantCycle(speciesId)
    if (!advanced.ok) {
      return {
        ok: false,
        error: "wrong_plant",
        deposit,
        earnings,
      }
    }
  }

  const durationMinutes = 1
  const purchasedAt = new Date(
    Date.now() - getPurchaseDurationMs(durationMinutes) - 1_000,
  ).toISOString()
  const purchase: PlantPurchase = {
    id: `bundle-${speciesId}-${kind}-${Date.now()}`,
    packageId: `offer-bundle-${speciesId}-${kind}`,
    packageName: `${plantName} · ${offer.name}`,
    imageDataUrl: null,
    growthPercent: needed,
    appliedGrowth: needed,
    earningsPercent: 0,
    claimAmount: 0,
    durationMinutes,
    price,
    purchasedAt,
    claimed: true,
    bubbleSize: "small",
    bubbleX: 50,
    bubbleY: 50,
    planId: null,
    cycleIndex: 0,
  }
  savePlantPurchases([purchase, ...loadPlantPurchases()])
  const updated = getPlantGrowth()
  return {
    ok: true,
    kind,
    speciesId,
    grantedPercent: needed,
    progress: updated.progress,
    level: updated.level,
    deposit,
    earnings,
    price,
  }
}

export type ApplyBoosterResult =
  | {
      ok: true
      boosterId: string
      speciesId: number
      remainingMs: number
      deposit: number
      earnings: number
      price: number
    }
  | {
      ok: false
      error:
        | "unavailable"
        | "insufficient_funds"
        | "suspended"
        | "no_active_timer"
        | "wrong_plant"
      deposit: number
      earnings: number
    }

function speciesIdForPurchase(purchase: PlantPurchase): number | null {
  const catalog = getPackageCatalog()
  const pkg = catalog.find((row) => row.id === purchase.packageId)
  if (typeof pkg?.speciesId === "number") return pkg.speciesId
  const match = /^offer-bundle-(\d+)-/.exec(purchase.packageId)
  if (match) return Number(match[1])
  const parsed = /^pkg-p(\d+)-/.exec(purchase.packageId)
  if (parsed) return Number(parsed[1])
  return null
}

/** Speed up the active watering timer for this plant. */
export function applyGrowthBooster(
  boosterId: string,
  speciesId: number,
): ApplyBoosterResult {
  const wallet = loadWalletState()
  if (isMemberSuspended(CURRENT_MEMBER_ID)) {
    return {
      ok: false,
      error: "suspended",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const offer = getBoosterOffer(speciesId, boosterId)
  if (!offer?.active || REMOVED_BOOSTER_IDS.has(offer.id)) {
    return {
      ok: false,
      error: "unavailable",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const now = Date.now()
  const session = getActiveWateringSession(now)
  if (!session || session.remainingMs <= 0) {
    return {
      ok: false,
      error: "no_active_timer",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const sessionSpeciesId = speciesIdForPurchase(session.purchase)
  if (sessionSpeciesId != null && sessionSpeciesId !== speciesId) {
    return {
      ok: false,
      error: "wrong_plant",
      deposit: wallet.deposit,
      earnings: wallet.earnings,
    }
  }

  const charge = chargeWallet({
    id: `boost-${speciesId}-${boosterId}-${Date.now()}`,
    amount: offer.price,
    label: offer.name,
    kind: "package",
    fee: 0,
  })
  if (!charge.ok) {
    return {
      ok: false,
      error: "insufficient_funds",
      deposit: charge.deposit,
      earnings: charge.earnings,
    }
  }

  const fraction = Math.max(0, Math.min(1, offer.speedUpFraction))
  const remainingMs = Math.max(
    0,
    Math.floor(session.remainingMs * (1 - fraction)),
  )
  const endsAt = now + remainingMs
  const purchasedAt = new Date(endsAt - session.totalMs).toISOString()
  const purchases = loadPlantPurchases().map((row) =>
    row.id === session.purchase.id ? { ...row, purchasedAt } : row,
  )
  savePlantPurchases(purchases)
  getPlantGrowth(now)

  return {
    ok: true,
    boosterId,
    speciesId,
    remainingMs,
    deposit: charge.deposit,
    earnings: charge.earnings,
    price: offer.price,
  }
}
