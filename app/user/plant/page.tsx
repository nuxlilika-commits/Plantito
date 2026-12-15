"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { toast } from "sonner"

import {
  ClaimBubblesLayer,
  type ClaimBubbleResult,
} from "@/components/plants/ClaimBubblesLayer"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import { MemberHeaderAvatar } from "@/components/user/member-header-avatar"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useSharedResource } from "@/hooks/use-shared-resource"
import {
  gardenResource,
  gardenStatusResource,
  plantMarketResource,
  plantResource,
} from "@/lib/member-data-warm"
import { buildPlantPackageBoardsFromState } from "@/lib/mock/milestone-plans"
import { syncCareNotifications } from "@/lib/care-notifications"
import {
  careStageCopy,
  formatDeathGraceRemaining,
  getPlantCareStage,
  getPlantDeathGraceUi,
  isPlantDeadFromNeglect,
  type PlantCareStage,
} from "@/lib/plant-care"
import { syncDeadPlantsFromServer } from "@/lib/plant-death-sync"
import { formatCountdownSeconds } from "@/lib/mock/plant"
import { cn } from "cn"
import {
  PLANT_EARNINGS_PROGRESS_EVENT,
  accrueHealthyPlantEarnings,
  claimPlantEarnings,
  discardDeadPlant,
  saveGardenToolStatus,
  type GardenOverlaySchedule,
  type GardenStatus,
  type GardenTool,
  type PlantEarningsProgress,
} from "@/lib/supabase/data"

const CARE_CLEAR_MS = 1_000

function normalizePlantPackageName(name: string) {
  return name
    .trim()
    .replace(/\s+·\s+(?:mature|seed)$/i, "")
    .toLowerCase()
}

function getFallbackHealthySeconds(
  purchaseId: string,
  purchasedAt: string,
  durationMinutes: number,
  status: GardenStatus | undefined,
  now: number,
) {
  const purchaseTimestamp = Date.parse(purchasedAt)
  if (!Number.isFinite(purchaseTimestamp)) return 0

  const earningsStartAt =
    purchaseTimestamp + Math.max(0, durationMinutes) * 60_000
  // Care clock starts after first claim (stored due). Until then, stay healthy.
  const storedOverlayAt = status?.overlayDueAt
    ? Date.parse(status.overlayDueAt)
    : Number.NaN
  const overlayAt = Number.isFinite(storedOverlayAt)
    ? storedOverlayAt
    : Number.POSITIVE_INFINITY
  const resolvedTimestamps = [
    status?.prunedAt,
    status?.pesticideAt,
    status?.wateredAt,
  ]
    .map((timestamp) => (timestamp ? Date.parse(timestamp) : Number.NaN))
    .filter(Number.isFinite)
  const resolvedTimestamp = resolvedTimestamps.length
    ? Math.max(...resolvedTimestamps)
    : Number.NaN
  const initialHealthySeconds = Math.max(
    0,
    Math.min(now, overlayAt) -
      Math.max(purchaseTimestamp, earningsStartAt),
  ) / 1_000
  const recentHealthySeconds = Number.isFinite(resolvedTimestamp)
    ? Math.max(
        0,
        Math.min(now, overlayAt) -
          Math.max(resolvedTimestamp, earningsStartAt),
      ) / 1_000
    : 0
  return initialHealthySeconds + recentHealthySeconds
}

type GardenToolSelection = "watering" | "pesticide" | "scissors"
const toolImages: Record<GardenToolSelection, string> = {
  watering: "/garden/watering-can.png",
  pesticide: "/garden/pestecide.png",
  scissors: "/garden/prunning-sheer.png",
}

const pesoWholeFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

function careStageToTool(
  stage: Exclude<PlantCareStage, null>,
): GardenToolSelection {
  return stage === "pruning" ? "scissors" : stage
}

export default function PlantPage() {
  const { plant, error, refresh } = useMemberPlant()
  const history = useSharedResource(gardenResource)
  const gardenStatuses = useSharedResource(gardenStatusResource)
  const market = useSharedResource(plantMarketResource)
  const thresholdSyncInFlightRef = useRef(false)
  const lastThresholdSyncAtRef = useRef(0)
  const thresholdRetryDelayRef = useRef(1_000)
  const thresholdErrorShownRef = useRef(false)
  const [focusIndex, setFocusIndex] = useState(0)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [gardenStatusOverrides, setGardenStatusOverrides] = useState<
    Map<string, GardenStatus>
  >(new Map())
  const [overlayNow, setOverlayNow] = useState<number | null>(null)
  const [earningProgress, setEarningProgress] = useState<
    (PlantEarningsProgress & { syncedAt: number })[]
  >([])
  const [earningClockNow, setEarningClockNow] = useState(0)
  const [clearingCare, setClearingCare] = useState<{
    purchaseId: string
    stage: Exclude<PlantCareStage, null>
  } | null>(null)
  const [discardingDeadId, setDiscardingDeadId] = useState<string | null>(null)

  useEffect(() => {
    const handleEarningsProgress = (event: Event) => {
      const plants = (
        event as CustomEvent<{ plants: PlantEarningsProgress[] }>
      ).detail?.plants
      if (!Array.isArray(plants)) return
      const syncedAt = Date.now()
      setEarningProgress(
        plants.map((progress) => ({ ...progress, syncedAt })),
      )
      setEarningClockNow(syncedAt)
    }

    window.addEventListener(
      PLANT_EARNINGS_PROGRESS_EVENT,
      handleEarningsProgress,
    )
    return () =>
      window.removeEventListener(
        PLANT_EARNINGS_PROGRESS_EVENT,
        handleEarningsProgress,
      )
  }, [])

  useEffect(() => {
    const timer = window.setInterval(
      () => setEarningClockNow(Date.now()),
      1_000,
    )
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const syncOverlayTime = () => setOverlayNow(Date.now())
    syncOverlayTime()
    const timer = window.setInterval(syncOverlayTime, 1_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!plant) return
    void syncDeadPlantsFromServer()
    const timer = window.setInterval(
      () => void syncDeadPlantsFromServer(),
      10_000,
    )
    return () => window.clearInterval(timer)
  }, [plant])

  useEffect(() => {
    if (!plant || overlayNow === null) return
    const statusById = new Map(
      (gardenStatuses.data ?? []).map((status) => [status.purchaseId, status]),
    )
    const neglected = (history.data ?? []).some((purchase) =>
      isPlantDeadFromNeglect(
        purchase.id,
        purchase.purchasedAt,
        statusById.get(purchase.id),
        overlayNow,
      ),
    )
    if (neglected) void syncDeadPlantsFromServer()
  }, [gardenStatuses.data, history.data, overlayNow, plant])

  useEffect(() => {
    const now = earningClockNow || Date.now()
    const statusesByPurchase = new Map(
      (gardenStatuses.data ?? []).map((status) => [
        status.purchaseId,
        status,
      ]),
    )
    for (const [purchaseId, override] of gardenStatusOverrides) {
      const stored = statusesByPurchase.get(purchaseId)
      const storedDueAt = stored?.overlayDueAt
        ? Date.parse(stored.overlayDueAt)
        : Number.NEGATIVE_INFINITY
      if (Date.parse(override.overlayDueAt ?? "") >= storedDueAt) {
        statusesByPurchase.set(purchaseId, override)
      }
    }
    const purchasesToCheck = new Map<
      string,
      {
        id: string
        name: string
        purchasedAt: string
        durationMinutes: number
      }
    >()

    for (const purchase of history.data ?? []) {
      purchasesToCheck.set(purchase.id, purchase)
    }
    for (const { purchase } of plant?.activeSessions ?? []) {
      if (!purchasesToCheck.has(purchase.id)) {
        purchasesToCheck.set(purchase.id, {
          id: purchase.id,
          name: purchase.packageName,
          purchasedAt: purchase.purchasedAt,
          durationMinutes: purchase.durationMinutes,
        })
      }
    }

    const thresholdPurchaseIds = new Set(
      [...purchasesToCheck.values()]
        .filter((purchase) => {
          const status = statusesByPurchase.get(purchase.id)
          const earningsStartAt =
            Date.parse(purchase.purchasedAt) +
            purchase.durationMinutes * 60_000
          if (now < earningsStartAt) return false
          if (
            getPlantCareStage(purchase.id, purchase.purchasedAt, status, now) !==
            null
          ) {
            return false
          }
          const progress = earningProgress.find(
            (item) =>
              item.purchaseId === purchase.id ||
              item.packageName.trim().toLowerCase() ===
                purchase.name.trim().toLowerCase(),
          )
          if (progress?.healthy === false) return false
          const earnedSeconds = progress
            ? progress.progressSeconds +
              Math.max(0, now - progress.syncedAt) / 1_000
            : getFallbackHealthySeconds(
                purchase.id,
                purchase.purchasedAt,
                purchase.durationMinutes,
                status,
                now,
              ) % 600
          return earnedSeconds >= 599
        })
        .map(({ id }) => id),
    )
    if (
      thresholdPurchaseIds.size === 0 ||
      document.visibilityState === "hidden" ||
      thresholdSyncInFlightRef.current ||
      Date.now() - lastThresholdSyncAtRef.current <
        thresholdRetryDelayRef.current
    ) {
      return
    }

    thresholdSyncInFlightRef.current = true
    lastThresholdSyncAtRef.current = Date.now()
    void accrueHealthyPlantEarnings()
      .then(({ amount, plants }) => {
        thresholdErrorShownRef.current = false
        const duePlants = plants.filter((progress) =>
          thresholdPurchaseIds.has(progress.purchaseId),
        )
        const stillAtThreshold = duePlants.some(
          (progress) => progress.healthy && progress.progressSeconds >= 599,
        )
        thresholdRetryDelayRef.current =
          duePlants.length === 0
            ? 60_000
            : amount === 0 && stillAtThreshold
              ? Math.min(thresholdRetryDelayRef.current * 2, 30_000)
              : 1_000
      })
      .catch((error) => {
        thresholdRetryDelayRef.current = Math.min(
          Math.max(thresholdRetryDelayRef.current * 2, 5_000),
          60_000,
        )
        if (thresholdErrorShownRef.current) return
        toast.error("Unable to update plant earnings", {
          description:
            error instanceof Error ? error.message : "Please try again.",
        })
        thresholdErrorShownRef.current = true
      })
      .finally(() => {
        thresholdSyncInFlightRef.current = false
      })
  }, [
    earningClockNow,
    earningProgress,
    gardenStatusOverrides,
    gardenStatuses.data,
    history.data,
    plant,
  ])

  if (!plant) {
    return <p role={error ? "alert" : "status"} className="p-4">{error ?? "Loading plant…"}</p>
  }

  type GardenPurchase = {
    id: string
    name: string
    imageUrl: string | null
    purchasedAt: string
    durationMinutes: number
    claimAmount: number
    completed: boolean
    dead: boolean
  }
  const purchasesByName = new Map<string, GardenPurchase>()
  const purchases = new Map<string, GardenPurchase>()
  for (const purchase of history.data ?? []) {
    purchases.set(purchase.id, {
      ...purchase,
      claimAmount: Number(purchase.claimAmount) || 0,
      dead: purchase.dead ?? false,
    })
    const normalizedName = purchase.name.trim().toLowerCase()
    if (!purchasesByName.has(normalizedName) || purchase.dead !== true) {
      const existing = purchasesByName.get(normalizedName)
      if (!existing || existing.dead) {
        purchasesByName.set(normalizedName, {
          ...purchase,
          claimAmount: Number(purchase.claimAmount) || 0,
          dead: purchase.dead ?? false,
        })
      }
    }
  }
  for (const { purchase } of plant.activeSessions) {
    const normalizedName = purchase.packageName.trim().toLowerCase()
    const claimAmount = Number(purchase.claimAmount) || 0
    const existingByName = purchasesByName.get(normalizedName)
    const existingById = purchases.get(purchase.id)
    if (existingById && !(existingById.claimAmount > 0) && claimAmount > 0) {
      purchases.set(purchase.id, { ...existingById, claimAmount })
    }
    if (existingByName && !(existingByName.claimAmount > 0) && claimAmount > 0) {
      purchasesByName.set(normalizedName, { ...existingByName, claimAmount })
    }
    if (!purchasesByName.has(normalizedName) || purchasesByName.get(normalizedName)?.dead) {
      purchasesByName.set(normalizedName, {
        id: purchase.id,
        name: purchase.packageName,
        imageUrl: null,
        purchasedAt: purchase.purchasedAt,
        durationMinutes: purchase.durationMinutes,
        claimAmount,
        completed: false,
        dead: false,
      })
      purchases.set(purchase.id, {
        id: purchase.id,
        name: purchase.packageName,
        purchasedAt: purchase.purchasedAt,
        imageUrl: null,
        durationMinutes: purchase.durationMinutes,
        claimAmount,
        completed: false,
        dead: false,
      })
    }
  }
  for (const bubble of plant.bubbles) {
    const normalizedName = bubble.label.trim().toLowerCase()
    if (!purchasesByName.has(normalizedName) || purchasesByName.get(normalizedName)?.dead) {
      purchasesByName.set(normalizedName, {
        id: bubble.purchaseId,
        name: bubble.label,
        purchasedAt: "",
        durationMinutes: 0,
        claimAmount: Number(bubble.amount) || 0,
        imageUrl: null,
        completed: false,
        dead: false,
      })
      purchases.set(bubble.purchaseId, {
        id: bubble.purchaseId,
        name: bubble.label,
        purchasedAt: "",
        imageUrl: null,
        durationMinutes: 0,
        claimAmount: Number(bubble.amount) || 0,
        completed: false,
        dead: false,
      })
    }
  }

  const listedPackageNames = new Set(
    market.data
      ? buildPlantPackageBoardsFromState({
          species: market.data.state.species,
          templates: market.data.state.packages,
        }).boards
          .filter((board) => board.pkg != null)
          .map((board) => normalizePlantPackageName(board.species.name))
      : [],
  )

  const canonicalBubbles = plant.bubbles.flatMap((bubble) => {
    const canonical = purchasesByName.get(bubble.label.trim().toLowerCase())
    if (!canonical) return []
    return [{
      ...bubble,
      purchaseId: canonical.id,
    }]
  })
  const livingNames = new Set(
    [...purchases.values()]
      .filter((purchase) => !purchase.dead)
      .map((purchase) => normalizePlantPackageName(purchase.name)),
  )
  const isPurchaseGrowing = (purchase: GardenPurchase) => {
    if (purchase.dead || purchase.completed) return false
    if (!earningClockNow) return false
    const startedAt = Date.parse(purchase.purchasedAt)
    if (!Number.isFinite(startedAt) || purchase.durationMinutes <= 0) return false
    return (
      earningClockNow < startedAt + purchase.durationMinutes * 60_000
    )
  }
  const plants = [...purchases.values()]
    .filter((purchase) =>
      !market.data
        ? true
        : listedPackageNames.has(normalizePlantPackageName(purchase.name)),
    )
    // After rebuy, hide the sealed dead copy — living plant takes over.
    .filter(
      (purchase) =>
        !purchase.dead ||
        !livingNames.has(normalizePlantPackageName(purchase.name)),
    )
    .sort((a, b) => {
      const aGrowing = isPurchaseGrowing(a) ? 0 : 1
      const bGrowing = isPurchaseGrowing(b) ? 0 : 1
      if (aGrowing !== bGrowing) return aGrowing - bGrowing
      return (
        a.purchasedAt.localeCompare(b.purchasedAt) || a.id.localeCompare(b.id)
      )
    })
  const gardenStatusByPurchase = new Map(
    (gardenStatuses.data ?? []).map((status) => [status.purchaseId, status]),
  )
  for (const [purchaseId, override] of gardenStatusOverrides) {
    const stored = gardenStatusByPurchase.get(purchaseId)
    const storedDueAt = stored?.overlayDueAt
      ? Date.parse(stored.overlayDueAt)
      : Number.NEGATIVE_INFINITY
    const overrideDueAt = Date.parse(override.overlayDueAt ?? "")
    if (!stored || overrideDueAt >= storedDueAt) {
      gardenStatusByPurchase.set(purchaseId, override)
    }
  }
  const activeFocusIndex =
    plants.length === 0 ? 0 : Math.min(focusIndex, plants.length - 1)
  const focusedPurchase = plants[activeFocusIndex] ?? null

  const focusedBubble =
    focusedPurchase == null
      ? null
      : (canonicalBubbles.find(
          (bubble) => bubble.purchaseId === focusedPurchase.id,
        ) ?? null)
  const focusedCareStage = focusedPurchase
    ? getPlantCareStage(
        focusedPurchase.id,
        focusedPurchase.purchasedAt,
        gardenStatusByPurchase.get(focusedPurchase.id),
        overlayNow,
      )
    : null
  const primaryClaim = focusedBubble
  const primaryCare =
    focusedPurchase && focusedCareStage
      ? { purchase: focusedPurchase, stage: focusedCareStage, index: activeFocusIndex }
      : null
  const focusedProgress = focusedPurchase
    ? earningProgress.find(
        (progress) =>
          progress.purchaseId === focusedPurchase.id ||
          progress.packageName.trim().toLowerCase() ===
            focusedPurchase.name.trim().toLowerCase(),
      )
    : undefined
  const focusedPurchaseTimestamp = focusedPurchase
    ? Date.parse(focusedPurchase.purchasedAt)
    : Number.NaN
  const focusedGrowthDurationMs = focusedPurchase
    ? focusedPurchase.durationMinutes * 60_000
    : 0
  const focusedGrowthEndsAt = focusedPurchaseTimestamp + focusedGrowthDurationMs
  const focusedIsGrowing =
    Boolean(focusedPurchase) &&
    Number.isFinite(focusedGrowthEndsAt) &&
    earningClockNow < focusedGrowthEndsAt
  const focusedGrowthRemainingSeconds = Math.max(
    0,
    Math.ceil((focusedGrowthEndsAt - earningClockNow) / 1_000),
  )
  const focusedTimerHealthy =
    !focusedIsGrowing &&
    focusedCareStage === null &&
    (focusedProgress?.healthy ?? true)
  const focusedFallbackSeconds = focusedPurchase
    ? getFallbackHealthySeconds(
        focusedPurchase.id,
        focusedPurchase.purchasedAt,
        focusedPurchase.durationMinutes,
        gardenStatusByPurchase.get(focusedPurchase.id),
        earningClockNow,
      )
    : 0
  const focusedEarnedSeconds = Math.min(
    599,
    focusedProgress
      ? focusedProgress.progressSeconds +
          (focusedTimerHealthy
            ? Math.max(0, earningClockNow - focusedProgress.syncedAt) / 1_000
            : 0)
      : focusedFallbackSeconds % 600,
  )
  const focusedSecondsUntilPeso = Math.ceil(600 - focusedEarnedSeconds)
  const focusedGrowthProgressPercent =
    focusedGrowthDurationMs > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((earningClockNow - focusedPurchaseTimestamp) /
              focusedGrowthDurationMs) *
              100,
          ),
        )
      : 100
  // Earning only: progress toward next ₱1 (10 min). Growing uses the bar below.
  const focusedEarningProgressPercent = (focusedEarnedSeconds / 600) * 100
  const showEarningsTimer = Boolean(focusedPurchase) && !primaryClaim
  const focusedTimerCountdown = focusedIsGrowing
    ? formatCountdownSeconds(focusedGrowthRemainingSeconds)
    : formatCountdownSeconds(focusedSecondsUntilPeso)

  function showPlant(index: number) {
    if (plants.length === 0) return
    setFocusIndex(Math.max(0, Math.min(plants.length - 1, index)))
  }

  async function claimHarvest(id: string): Promise<ClaimBubbleResult> {
    if (claimingId) {
      return { ok: false, message: "A harvest is already being claimed" }
    }
    setClaimingId(id)
    try {
      const amount = await claimPlantEarnings(id)
      await refresh({ sync: true })
      toast.success("Harvest claimed", {
        description: `${pesoWholeFormatter.format(amount)} added to your earnings.`,
      })
      return { ok: true, amount }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again."
      toast.error("Unable to claim harvest", {
        description: message,
      })
      return { ok: false, message }
    } finally {
      setClaimingId(null)
    }
  }

  async function applyPrimaryCare() {
    if (!primaryCare || clearingCare) return
    await applyGardenTool(
      primaryCare.purchase.id,
      careStageToTool(primaryCare.stage),
    )
  }

  async function applyGardenTool(id: string, tool: GardenToolSelection) {
    if (clearingCare) return true
    const deathUi = getPlantDeathGraceUi(
      id,
      purchases.get(id)?.purchasedAt ?? "",
      gardenStatusByPurchase.get(id),
      overlayNow ?? Date.now(),
    )
    if (deathUi?.graceExpired) return true
    const purchase = purchases.get(id)
    const stage = purchase
      ? getPlantCareStage(
          id,
          purchase.purchasedAt,
          gardenStatusByPurchase.get(id),
          overlayNow,
        )
      : null
    const selectedStage =
      tool === "scissors"
        ? "pruning"
        : tool === "pesticide"
          ? "pesticide"
          : "watering"
    if (stage !== selectedStage) {
      toast.error("Complete the previous plant action first")
      return true
    }

    const databaseTool: GardenTool =
      tool === "scissors" ? "prune" : tool
    let schedule: GardenOverlaySchedule
    try {
      schedule = await saveGardenToolStatus(id, databaseTool)
    } catch (error) {
      toast.error("Unable to save garden status", {
        description: error instanceof Error ? error.message : "Please try again.",
      })
      return true
    }

    setClearingCare({ purchaseId: id, stage: selectedStage })
    await new Promise((resolve) => {
      window.setTimeout(resolve, CARE_CLEAR_MS)
    })

    const previousStatus = gardenStatusByPurchase.get(id)
    const nextStatus: GardenStatus = {
      purchaseId: id,
      prunedAt:
        tool === "scissors"
          ? schedule.resolvedAt
          : previousStatus?.prunedAt ?? null,
      pesticideAt:
        tool === "pesticide"
          ? schedule.resolvedAt
          : previousStatus?.pesticideAt ?? null,
      wateredAt:
        tool === "watering"
          ? schedule.resolvedAt
          : previousStatus?.wateredAt ?? null,
      overlayKind: schedule.overlayKind,
      overlayDueAt: schedule.overlayDueAt,
    }
    setGardenStatusOverrides((current) =>
      new Map(current).set(id, nextStatus),
    )
    const nextStatuses = Array.from(
      new Map(
        [...(gardenStatuses.data ?? []), nextStatus].map((status) => [
          status.purchaseId,
          status,
        ]),
      ).values(),
    )
    void syncCareNotifications(history.data ?? [], nextStatuses)
    const syncedAt = Date.now()
    setEarningProgress((current) =>
      current.map((progress) =>
        progress.purchaseId === id
          ? { ...progress, healthy: true, syncedAt }
          : progress,
      ),
    )
    setEarningClockNow(syncedAt)
    setClearingCare(null)

    if (tool === "watering") {
      toast.success("Plant watered", {
        description: "Good — this plant can keep earning now.",
      })
    } else if (tool === "pesticide") {
      toast.success("Pesticide sprayed", {
        description: "Pests cleared — earnings can continue.",
      })
    } else {
      toast.success("Vines removed", {
        description: "Vines cleared — the plant can keep growing.",
      })
    }
    return true
  }

  const primaryCareCopy = primaryCare
    ? careStageCopy(primaryCare.stage)
    : null
  const isClearingFocused =
    Boolean(focusedPurchase) &&
    clearingCare?.purchaseId === focusedPurchase?.id
  const careTimingNow = overlayNow ?? (earningClockNow || Date.now())
  const focusedGardenStatus = focusedPurchase
    ? gardenStatusByPurchase.get(focusedPurchase.id)
    : undefined
  const focusedDeathGrace = (() => {
    if (!focusedPurchase) return null
    const fromDue = getPlantDeathGraceUi(
      focusedPurchase.id,
      focusedPurchase.purchasedAt,
      focusedGardenStatus,
      careTimingNow,
    )
    if (fromDue) return fromDue
    return null
  })()
  const plantSealedDead =
    Boolean(focusedPurchase?.dead) ||
    Boolean(focusedDeathGrace?.graceExpired)

  return (
    <UserPageFrame
      gap="none"
      bodyClassName="bg-[#f4f7f0] text-slate-900 !gap-0 min-h-0 flex-1 flex-col h-full overflow-hidden"
      header={
        <UserPageHeader
          hideAvatar
          flush
          transparent={false}
          showBottomRule={false}
          className="!py-0"
          brand={<MemberHeaderAvatar srOnlyLabel="My Plant" />}
        />
      }
    >
      <section aria-label="My Plant" className="shrink-0 space-y-2.5 pb-3">
        <h1 className="font-brand text-[1.75rem] font-bold leading-[1.1] tracking-tight text-slate-50">
          My <span className="text-lime-700">Plant</span>
        </h1>
        <p className="max-w-[20rem] text-[15px] leading-snug text-slate-500">
          Care for your garden, clear overlays, and claim harvests here.
        </p>
      </section>

      <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
        {!focusedPurchase ? (
          <section
            aria-label="Garden status"
            className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-white px-6 pb-8 pt-10 text-center shadow-[0_6px_18px_rgba(31,44,28,0.08)]"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(63,95,52,0.1),transparent_55%)]"
            />
            <div className="relative z-10 flex w-full max-w-sm flex-col items-center">
              <div className="relative mb-6 flex h-44 w-full items-end justify-center">
                <Image
                  src="/plants/Punla.png"
                  alt=""
                  width={220}
                  height={220}
                  className="h-full w-auto max-w-[70%] object-contain drop-shadow-[0_12px_28px_rgba(15,23,42,0.2)]"
                  priority
                />
              </div>
              <h2 className="font-brand text-3xl font-bold tracking-tight text-slate-50">
                Your garden is empty
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Plant a seed to start growing. Care for it here and watch it
                earn.
              </p>
              <Link
                href="/user/package"
                className="mt-6 flex h-12 w-full items-center justify-center bg-lime-400 px-4 text-base font-bold tracking-wide text-slate-950 transition-colors hover:bg-lime-300"
              >
                Plant a seed
              </Link>
            </div>
          </section>
        ) : null}

        {focusedPurchase ? (
          <section
            aria-label={focusedPurchase.name}
            className="relative flex min-h-0 flex-1 flex-col overflow-visible bg-white shadow-[0_6px_18px_rgba(31,44,28,0.08)]"
          >
            <div
              className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
              aria-hidden
            >
              <Image
                src="/garden/plant-bg-sun.jpg"
                alt=""
                fill
                sizes="(max-width: 430px) 100vw, 430px"
                className="scale-110 object-cover object-bottom blur-[8px]"
                priority
              />
            </div>
            {plants.length > 1 ? (
              <>
                <button
                  type="button"
                  aria-label="Previous plant"
                  disabled={activeFocusIndex <= 0}
                  onClick={() => showPlant(activeFocusIndex - 1)}
                  className="absolute top-1/2 left-2 z-30 flex size-10 -translate-y-1/2 items-center justify-center bg-slate-50 text-slate-950 shadow-[0_4px_14px_rgba(31,44,28,0.22)] ring-1 ring-slate-200/90 transition-colors hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronLeft className="size-6" strokeWidth={2.5} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Next plant"
                  disabled={activeFocusIndex >= plants.length - 1}
                  onClick={() => showPlant(activeFocusIndex + 1)}
                  className="absolute top-1/2 right-2 z-30 flex size-10 -translate-y-1/2 items-center justify-center bg-slate-50 text-slate-950 shadow-[0_4px_14px_rgba(31,44,28,0.22)] ring-1 ring-slate-200/90 transition-colors hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronRight className="size-6" strokeWidth={2.5} aria-hidden />
                </button>
              </>
            ) : null}
            <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-end gap-3 px-4 pt-12 pb-4">
              {primaryCare && primaryCareCopy && !plantSealedDead ? (
                <div
                  className={`absolute top-3 right-3 z-20 flex w-max max-w-[9.5rem] flex-col items-end gap-1 ${
                    isClearingFocused ? "care-tool-clear" : ""
                  }`}
                >
                  {!isClearingFocused ? (
                    <p className="text-right text-xs font-semibold text-lime-700">
                      Tap to {primaryCareCopy.action.toLowerCase()}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void applyPrimaryCare()}
                    aria-label={primaryCareCopy.action}
                    disabled={isClearingFocused}
                    className={`${
                      isClearingFocused ? "" : "tool-glow"
                    } flex size-24 items-center justify-center disabled:pointer-events-none`}
                  >
                    <Image
                      src={toolImages[careStageToTool(primaryCare.stage)]}
                      alt=""
                      width={96}
                      height={96}
                      className="size-24 object-contain"
                    />
                  </button>
                </div>
              ) : null}
              <div className="relative mt-auto flex min-h-[12rem] w-full max-w-[90%] flex-1 items-end justify-center">
                <div className="relative flex h-full w-full items-end justify-center">
                  <div className="relative h-full w-auto max-w-full translate-y-4">
                    <PlantMatureImage
                      species={{
                        name: focusedPurchase.name,
                        skin:
                          plant.species.find(
                            ({ name }) => name === focusedPurchase.name,
                          )?.skin ?? "Sprout",
                        imageUrl:
                          focusedPurchase.imageUrl ||
                          plant.species.find(
                            ({ name }) => name === focusedPurchase.name,
                          )?.imageUrl ||
                          undefined,
                      }}
                      sizes="320px"
                      className={
                        plantSealedDead
                          ? "plant-dead-wilt h-full w-auto max-w-full"
                          : focusedCareStage === "watering" && isClearingFocused
                            ? "care-plant-recover h-full w-auto max-w-full"
                            : focusedCareStage === "watering"
                              ? "plant-needs-water relative z-0 h-full w-auto max-w-full"
                              : "h-full w-auto max-w-full"
                      }
                    />
                    {plantSealedDead ? (
                      <div
                        className="plant-dead-stamp"
                        role="status"
                        aria-label="Plant marked dead"
                      >
                        <span>DEAD</span>
                        <span>Sealed</span>
                      </div>
                    ) : null}
                  </div>
                  {primaryClaim && !plantSealedDead ? (
                    <ClaimBubblesLayer
                      bubbles={[
                        {
                          ...primaryClaim,
                          // Keep the bubble over the foliage in the single-plant view.
                          x: 52,
                          y: 28,
                          size: "large",
                        },
                      ]}
                      onClaim={async (bubbleId) => {
                        const bubble =
                          bubbleId === primaryClaim.id
                            ? primaryClaim
                            : canonicalBubbles.find((item) => item.id === bubbleId)
                        if (!bubble) {
                          return { ok: false, message: "Harvest unavailable" }
                        }
                        return claimHarvest(bubble.purchaseId)
                      }}
                    />
                  ) : null}
                </div>
                {focusedCareStage === null && !isClearingFocused && !plantSealedDead ? (
                  <div className="plant-twinkles" aria-hidden>
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                ) : null}
                {focusedCareStage === "watering" && !isClearingFocused && !plantSealedDead ? (
                  <Image
                    src="/garden/dry-leaves.png"
                    alt=""
                    width={512}
                    height={512}
                    sizes="320px"
                    className="pointer-events-none absolute bottom-0 left-1/2 z-20 h-[30%] w-[110%] max-w-none -translate-x-1/2 translate-y-10 object-cover object-bottom"
                    aria-hidden
                  />
                ) : null}
                {focusedCareStage === "watering" && isClearingFocused && !plantSealedDead ? (
                  <div className="care-clear-mist absolute inset-0 translate-y-4" aria-hidden>
                    <span style={{ left: "28%", animationDelay: "0ms" }} />
                    <span style={{ left: "40%", animationDelay: "80ms" }} />
                    <span style={{ left: "52%", animationDelay: "140ms" }} />
                    <span style={{ left: "34%", animationDelay: "220ms" }} />
                    <span style={{ left: "48%", animationDelay: "300ms" }} />
                    <span style={{ left: "58%", animationDelay: "180ms" }} />
                  </div>
                ) : null}
                {focusedCareStage === "pruning" && !plantSealedDead ? (
                  <Image
                    src="/garden/plant-overlay.png"
                    alt=""
                    width={360}
                    height={280}
                    sizes="280px"
                    className={`pointer-events-none absolute inset-0 m-auto h-[110%] w-auto max-w-[110%] translate-y-4 object-contain ${
                      isClearingFocused ? "care-trim-dissolve" : ""
                    }`}
                  />
                ) : null}
                {focusedCareStage === "pesticide" && !plantSealedDead ? (
                  <div
                    className="pointer-events-none absolute inset-0 translate-y-4"
                    aria-hidden
                  >
                    <span
                      className={`${
                        isClearingFocused ? "insect-flee-nw" : "insect-spin"
                      } absolute top-[10%] left-[10%]`}
                    >
                      <Image
                        src="/garden/insect-overlay-1.png"
                        alt=""
                        width={52}
                        height={52}
                      />
                    </span>
                    <span
                      className={`${
                        isClearingFocused ? "insect-flee-ne" : "insect-spin-slow"
                      } absolute top-[6%] right-[8%]`}
                    >
                      <Image
                        src="/garden/insect-overlay-2.png"
                        alt=""
                        width={52}
                        height={52}
                      />
                    </span>
                    <span
                      className={`${
                        isClearingFocused ? "insect-flee-sw" : "insect-spin-fast"
                      } absolute bottom-[14%] left-[30%]`}
                    >
                      <Image
                        src="/garden/insect-overlay-3.png"
                        alt=""
                        width={52}
                        height={52}
                      />
                    </span>
                    <span
                      className={`${
                        isClearingFocused ? "insect-flee-se" : "insect-spin-sm"
                      } absolute top-[28%] right-[18%]`}
                    >
                      <Image
                        src="/garden/insect-overlay-1.png"
                        alt=""
                        width={36}
                        height={36}
                      />
                    </span>
                    <span
                      className={`${
                        isClearingFocused ? "insect-flee-up" : "insect-spin-xs"
                      } absolute top-[40%] left-[14%]`}
                    >
                      <Image
                        src="/garden/insect-overlay-2.png"
                        alt=""
                        width={26}
                        height={26}
                      />
                    </span>
                    <span
                      className={`${
                        isClearingFocused ? "insect-flee-se" : "insect-spin-sm"
                      } absolute bottom-[22%] right-[22%]`}
                    >
                      <Image
                        src="/garden/insect-overlay-3.png"
                        alt=""
                        width={36}
                        height={36}
                      />
                    </span>
                    <span
                      className={`${
                        isClearingFocused ? "insect-flee-up" : "insect-spin-xs"
                      } absolute top-[18%] left-[42%]`}
                    >
                      <Image
                        src="/garden/insect-overlay-3.png"
                        alt=""
                        width={26}
                        height={26}
                      />
                    </span>
                  </div>
                ) : null}
              </div>
              {plantSealedDead ? (
                <div className="w-full space-y-3 text-center">
                  <div className="mx-auto w-full max-w-sm space-y-2.5 rounded-lg bg-[#f4f7f0] px-3 py-3 text-slate-950 ring-1 ring-slate-200/80">
                    <p className="text-sm font-medium leading-snug text-slate-700">
                      This plant died. Remove it so you can plant again.
                    </p>
                    <button
                      type="button"
                      disabled={discardingDeadId === focusedPurchase.id}
                      onClick={() => {
                        const purchaseId = focusedPurchase.id
                        const packageName = focusedPurchase.name
                        void (async () => {
                          setDiscardingDeadId(purchaseId)
                          try {
                            await syncDeadPlantsFromServer()
                            await discardDeadPlant(purchaseId)
                            await Promise.allSettled([
                              gardenResource.refresh({ force: true }),
                              plantMarketResource.refresh({ force: true }),
                              plantResource.refresh({ force: true }),
                              history.refresh({ force: true }),
                            ])
                            toast.success(`"${packageName}" removed`, {
                              description: "You can plant it again anytime.",
                            })
                            setFocusIndex(0)
                          } catch (error) {
                            toast.error("Could not remove this plant", {
                              description:
                                error instanceof Error
                                  ? error.message
                                  : "Please try again.",
                            })
                          } finally {
                            setDiscardingDeadId(null)
                          }
                        })()
                      }}
                      className="h-11 w-full bg-rose-600 px-4 text-base font-bold text-white transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-rose-600/50 disabled:text-white/80"
                    >
                      {discardingDeadId === focusedPurchase.id
                        ? "Removing…"
                        : "Remove"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
            {showEarningsTimer &&
            !plantSealedDead &&
            focusedIsGrowing &&
            focusedPurchase ? (
              <div className="relative z-10 mt-auto shrink-0 border-t border-[#d1d5db] bg-[#f4f7f0]/95 px-4 py-4 backdrop-blur-[2px]">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-600">
                      Growing
                    </p>
                    <p className="mt-0.5 truncate text-base font-semibold text-black">
                      {focusedPurchase.name}
                    </p>
                  </div>
                  <p
                    className="shrink-0 font-mono text-base tabular-nums text-cyan-700"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {focusedTimerCountdown}
                  </p>
                </div>
                <div
                  className="relative mt-3 h-2.5 overflow-hidden bg-white ring-1 ring-lime-200"
                  role="progressbar"
                  aria-valuenow={Math.round(focusedGrowthProgressPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${focusedPurchase.name} growth progress`}
                >
                  <div
                    aria-hidden
                    className="grow-progress-empty pointer-events-none absolute inset-0"
                  />
                  <div
                    className="relative h-full bg-lime-500 transition-[width] duration-700 ease-out"
                    style={{ width: `${focusedGrowthProgressPercent}%` }}
                  />
                </div>
                <p className="mt-2.5 text-sm text-slate-500">
                  {Number.isFinite(focusedPurchase.claimAmount) &&
                  focusedPurchase.claimAmount > 0
                    ? `Harvest ${pesoWholeFormatter.format(focusedPurchase.claimAmount)} when ready`
                    : "Claim when ready"}
                </p>
              </div>
            ) : null}
            {showEarningsTimer &&
            !plantSealedDead &&
            !focusedIsGrowing &&
            focusedPurchase ? (
              <div className="relative z-10 mt-auto shrink-0 border-t border-[#d1d5db] bg-[#f4f7f0]/95 px-4 py-4 backdrop-blur-[2px]">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-600">
                      {focusedTimerHealthy ? "Next ₱1" : "Earnings paused"}
                    </p>
                    <p className="mt-0.5 truncate text-base font-semibold text-black">
                      {focusedPurchase.name}
                    </p>
                  </div>
                  <p
                    className={cn(
                      "shrink-0 font-mono text-base tabular-nums",
                      focusedTimerHealthy ? "text-lime-700" : "text-slate-500",
                    )}
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {focusedTimerCountdown}
                  </p>
                </div>
                <div
                  className="relative mt-3 h-2.5 overflow-hidden bg-white ring-1 ring-lime-200"
                  role="progressbar"
                  aria-valuenow={Math.round(focusedEarningProgressPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={
                    focusedTimerHealthy
                      ? `Next peso in ${focusedTimerCountdown}`
                      : `Earnings paused, ${focusedTimerCountdown} remaining`
                  }
                >
                  <div
                    aria-hidden
                    className="grow-progress-empty pointer-events-none absolute inset-0"
                  />
                  <div
                    className={cn(
                      "relative h-full transition-[width] duration-700 ease-out",
                      focusedTimerHealthy ? "bg-lime-500" : "bg-slate-400",
                    )}
                    style={{ width: `${focusedEarningProgressPercent}%` }}
                  />
                </div>
                <p className="mt-2.5 text-sm text-slate-500">
                  {focusedTimerHealthy
                    ? "Next ₱1 every 10 min when this hits 00:00"
                    : "Paused — care for the plant"}
                </p>
              </div>
            ) : null}
            {focusedDeathGrace && !focusedDeathGrace.graceExpired ? (
              <div className="relative z-10 mt-auto shrink-0 border-t border-rose-500/40 bg-slate-950/90 px-4 py-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-rose-300">
                    Care overdue — plant dying
                  </span>
                  <span className="font-mono text-lg font-bold tabular-nums text-white">
                    {formatDeathGraceRemaining(focusedDeathGrace.remainingMs)}
                  </span>
                </div>
                <div className="h-4 w-full overflow-hidden rounded-full bg-slate-700 ring-1 ring-slate-600">
                  <div
                    role="progressbar"
                    aria-label="Time before plant dies from missed care"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(focusedDeathGrace.urgencyPercent)}
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-[width] duration-1000 ease-linear"
                    style={{ width: `${focusedDeathGrace.urgencyPercent}%` }}
                  />
                </div>
                <p className="mt-3 text-center text-sm leading-snug text-slate-300">
                  {formatDeathGraceRemaining(focusedDeathGrace.remainingMs)} to
                  save this plant
                </p>
              </div>
            ) : null}
          </section>
        ) : null}

        {history.error && (
          <p role="alert" className="mt-2 text-base text-rose-600">
            Unable to load plant details.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void history.refresh({ force: true })}
            >
              Retry
            </button>
          </p>
        )}
      </div>
    </UserPageFrame>
  )
}
