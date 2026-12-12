"use client"

import { Fragment, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useAnimationControls, useReducedMotion, motion } from "motion/react"
import { ChevronLeft, ChevronRight, PhilippinePeso, TriangleAlert } from "lucide-react"
import { toast } from "sonner"

import {
  ClaimBubblesLayer,
  type ClaimBubbleResult,
} from "@/components/plants/ClaimBubblesLayer"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useSharedResource } from "@/hooks/use-shared-resource"
import { gardenResource, gardenStatusResource } from "@/lib/member-data-warm"
import {
  PLANT_EARNINGS_AWARDED_EVENT,
  PLANT_EARNINGS_PROGRESS_EVENT,
  accrueHealthyPlantEarnings,
  claimPlantEarnings,
  saveGardenToolStatus,
  type GardenOverlaySchedule,
  type GardenStatus,
  type GardenTool,
  type PlantEarningsAward,
  type PlantEarningsProgress,
} from "@/lib/supabase/data"

import "./garden.module.css"

const beds = [
  { x: 23, y: 40, pathX: 39 },
  { x: 77, y: 40, pathX: 61 },
  { x: 23, y: 65, pathX: 39 },
  { x: 77, y: 65, pathX: 61 },
]
const gate = { x: 50, y: 86 }
const OVERLAY_DELAY_MS = 15 * 60 * 1000

type PlantCareStage = "pruning" | "pesticide" | "watering" | null
const OVERLAY_KINDS: Exclude<PlantCareStage, null>[] = [
  "pruning",
  "pesticide",
  "watering",
]

function getInitialOverlayKind(purchaseId: string) {
  let seed = 2166136261
  for (let index = 0; index < purchaseId.length; index += 1) {
    seed ^= purchaseId.charCodeAt(index)
    seed = Math.imul(seed, 16777619)
  }
  return OVERLAY_KINDS[(seed >>> 0) % OVERLAY_KINDS.length]
}

function getPlantCareStage(
  purchaseId: string,
  purchasedAt: string,
  status: GardenStatus | undefined,
  overlayNow: number | null,
) {
  if (overlayNow === null) return null
  const purchaseTimestamp = Date.parse(purchasedAt)
  if (!Number.isFinite(purchaseTimestamp)) return null

  const storedDueAt = status?.overlayDueAt
    ? Date.parse(status.overlayDueAt)
    : Number.NaN
  const overlayDueAt = Number.isFinite(storedDueAt)
    ? storedDueAt
    : purchaseTimestamp + OVERLAY_DELAY_MS
  if (overlayNow < overlayDueAt) return null
  return status?.overlayKind ?? getInitialOverlayKind(purchaseId)
}

function getFallbackHealthySeconds(
  purchasedAt: string,
  durationMinutes: number,
  status: GardenStatus | undefined,
  now: number,
) {
  const purchaseTimestamp = Date.parse(purchasedAt)
  if (!Number.isFinite(purchaseTimestamp)) return 0

  const earningsStartAt =
    purchaseTimestamp + Math.max(0, durationMinutes) * 60_000
  const firstOverlayAt = purchaseTimestamp + OVERLAY_DELAY_MS
  const storedOverlayAt = status?.overlayDueAt
    ? Date.parse(status.overlayDueAt)
    : Number.NaN
  const overlayAt = Number.isFinite(storedOverlayAt)
    ? storedOverlayAt
    : firstOverlayAt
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
    Math.min(now, firstOverlayAt) -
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

export default function PlantPage() {
  const { plant, error, refresh } = useMemberPlant()
  const history = useSharedResource(gardenResource)
  const gardenStatuses = useSharedResource(gardenStatusResource)
  const reduceMotion = useReducedMotion()
  const gardenerControls = useAnimationControls()
  const positionRef = useRef(gate)
  const walkRequestRef = useRef(0)
  const toolEffectTimerRef = useRef<number | null>(null)
  const thresholdSyncInFlightRef = useRef(false)
  const lastThresholdSyncAtRef = useRef(0)
  const thresholdRetryDelayRef = useRef(1_000)
  const thresholdErrorShownRef = useRef(false)
  const earningPulseTimersRef = useRef(new Set<number>())
  const earningPulseSequenceRef = useRef(0)
  const [section, setSection] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [walkingId, setWalkingId] = useState<string | null>(null)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [facingLeft, setFacingLeft] = useState(false)
  const [gardenStatusOverrides, setGardenStatusOverrides] = useState<
    Map<string, GardenStatus>
  >(new Map())
  const [overlayNow, setOverlayNow] = useState<number | null>(null)
  const [toolEffect, setToolEffect] = useState<{
    id: string
    tool: GardenToolSelection
  } | null>(null)
  const [earningPulses, setEarningPulses] = useState<
    (PlantEarningsAward & { pulseId: number })[]
  >([])
  const [earningProgress, setEarningProgress] = useState<
    (PlantEarningsProgress & { syncedAt: number })[]
  >([])
  const [earningClockNow, setEarningClockNow] = useState(0)

  useEffect(() => () => {
    walkRequestRef.current += 1
    gardenerControls.stop()
    if (toolEffectTimerRef.current !== null) {
      window.clearTimeout(toolEffectTimerRef.current)
    }
    for (const timer of earningPulseTimersRef.current) {
      window.clearTimeout(timer)
    }
    earningPulseTimersRef.current.clear()
  }, [gardenerControls])

  useEffect(() => {
    const handleEarningsAwarded = (event: Event) => {
      const awards = (
        event as CustomEvent<{ awards: PlantEarningsAward[] }>
      ).detail?.awards
      if (!Array.isArray(awards)) return

      const pulses = awards.map((award) => ({
        ...award,
        pulseId: ++earningPulseSequenceRef.current,
      }))
      setEarningPulses((current) => [...current, ...pulses])
      for (const pulse of pulses) {
        const timer = window.setTimeout(() => {
          setEarningPulses((current) =>
            current.filter(({ pulseId }) => pulseId !== pulse.pulseId),
          )
          earningPulseTimersRef.current.delete(timer)
        }, 1_500)
        earningPulseTimersRef.current.add(timer)
      }
    }

    window.addEventListener(PLANT_EARNINGS_AWARDED_EVENT, handleEarningsAwarded)
    return () =>
      window.removeEventListener(
        PLANT_EARNINGS_AWARDED_EVENT,
        handleEarningsAwarded,
      )
  }, [])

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
    const timer = window.setInterval(syncOverlayTime, 5_000)
    return () => window.clearInterval(timer)
  }, [])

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
    return <p role={error ? "alert" : "status"} className="p-4">{error ?? "Loading garden…"}</p>
  }

  type GardenPurchase = {
    id: string
    name: string
    imageUrl: string | null
    purchasedAt: string
    durationMinutes: number
    completed: boolean
  }
  const purchasesByName = new Map<string, GardenPurchase>()
  const purchases = new Map<string, GardenPurchase>()
  for (const purchase of history.data ?? []) {
    const normalizedName = purchase.name.trim().toLowerCase()
    if (!purchasesByName.has(normalizedName)) {
      purchasesByName.set(normalizedName, purchase)
      purchases.set(purchase.id, purchase)
    }
  }
  for (const { purchase } of plant.activeSessions) {
    const normalizedName = purchase.packageName.trim().toLowerCase()
    if (!purchasesByName.has(normalizedName)) {
      purchasesByName.set(normalizedName, {
        id: purchase.id,
        name: purchase.packageName,
        imageUrl: null,
        purchasedAt: purchase.purchasedAt,
        durationMinutes: purchase.durationMinutes,
        completed: false,
      })
      purchases.set(purchase.id, {
        id: purchase.id, name: purchase.packageName, purchasedAt: purchase.purchasedAt,
        imageUrl: null, durationMinutes: purchase.durationMinutes, completed: false,
      })
    }
  }
  for (const bubble of plant.bubbles) {
    const normalizedName = bubble.label.trim().toLowerCase()
    if (!purchasesByName.has(normalizedName)) {
      purchasesByName.set(normalizedName, {
        id: bubble.purchaseId,
        name: bubble.label,
        purchasedAt: "",
        durationMinutes: 0,
        imageUrl: null,
        completed: false,
      })
      purchases.set(bubble.purchaseId, {
        id: bubble.purchaseId, name: bubble.label, purchasedAt: "",
        imageUrl: null, durationMinutes: 0, completed: false,
      })
    }
  }

  const canonicalBubbles = plant.bubbles.flatMap((bubble) => {
    const canonical = purchasesByName.get(bubble.label.trim().toLowerCase())
    if (!canonical) return []
    return [{
      ...bubble,
      purchaseId: canonical.id,
    }]
  })
  const harvests = new Map(canonicalBubbles.map((bubble) => [bubble.purchaseId, bubble]))
  const activePlanIds = new Set(
    plant.activeSessions.flatMap(({ purchase }) => {
      const canonical = purchasesByName.get(purchase.packageName.trim().toLowerCase())
      return canonical ? [canonical.id] : []
    }),
  )

  const plants = [...purchases.values()].sort((a, b) =>
    a.purchasedAt.localeCompare(b.purchasedAt) || a.id.localeCompare(b.id),
  )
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
  const lastSection = Math.max(0, Math.ceil(plants.length / beds.length) - 1)
  const currentSection = Math.min(section, lastSection)
  const visiblePlants = plants.slice(currentSection * beds.length, (currentSection + 1) * beds.length)
  const claimableTargets = canonicalBubbles.flatMap(({ purchaseId }) => {
    const index = plants.findIndex(({ id }) => id === purchaseId)
    if (index < 0) return []
    return [{
      section: Math.floor(index / beds.length),
      bedIndex: index % beds.length,
    }]
  })
  const claimableToLeft = claimableTargets
    .filter(({ section }) => section < currentSection)
    .sort((a, b) => b.section - a.section)[0]
  const claimableToRight = claimableTargets
    .filter(({ section }) => section > currentSection)
    .sort((a, b) => a.section - b.section)[0]
  const actionTargets = plants.flatMap(({ id, purchasedAt }, index) => {
    const needsAction = getPlantCareStage(
      id,
      purchasedAt,
      gardenStatusByPurchase.get(id),
      overlayNow,
    ) !== null
    if (!needsAction) return []
    return [{
      section: Math.floor(index / beds.length),
      bedIndex: index % beds.length,
    }]
  })
  const actionToLeft = actionTargets
    .filter(({ section }) => section < currentSection)
    .sort((a, b) => b.section - a.section)[0]
  const actionToRight = actionTargets
    .filter(({ section }) => section > currentSection)
    .sort((a, b) => a.section - b.section)[0]
  const visibleBubbles = canonicalBubbles.flatMap((bubble) => {
    const index = visiblePlants.findIndex(({ id }) => id === bubble.purchaseId)
    if (index < 0) return []
    const bed = beds[index]
    return [{ ...bubble, x: bed.x, y: bed.y - 12 }]
  })

  function walkTo(index: number, id: string, fromGate = false) {
    const bed = beds[index]
    const request = ++walkRequestRef.current
    const destination = { x: bed.pathX, y: bed.y }

    setSelectedId(null)
    setWalkingId(id)
    setFacingLeft(destination.x < positionRef.current.x)
    gardenerControls.stop()

    if (fromGate) {
      positionRef.current = gate
      gardenerControls.set({ left: `${gate.x}%`, top: `${gate.y}%` })
    }

    if (reduceMotion) {
      positionRef.current = destination
      gardenerControls.set({ left: `${destination.x}%`, top: `${destination.y}%` })
      setSelectedId(id)
      setWalkingId(null)
      return
    }

    const start = positionRef.current
    gardenerControls.set({ left: `${start.x}%`, top: `${start.y}%` })
    void gardenerControls.start({
      left: [`${start.x}%`, "50%", "50%", `${destination.x}%`],
      top: [`${start.y}%`, `${start.y}%`, `${destination.y}%`, `${destination.y}%`],
      transition: {
        duration: 0.85,
        times: [0, 0.23, 0.77, 1],
        ease: "linear",
      },
    }).finally(() => {
      if (walkRequestRef.current !== request) return
      positionRef.current = destination
      gardenerControls.set({ left: `${destination.x}%`, top: `${destination.y}%` })
      setSelectedId(id)
      setWalkingId(null)
    })
  }

  function changeSection(next: number) {
    walkRequestRef.current += 1
    gardenerControls.stop()
    positionRef.current = gate
    gardenerControls.set({ left: `${gate.x}%`, top: `${gate.y}%` })
    setSection(next)
    setSelectedId(null)
    setWalkingId(null)
    setFacingLeft(false)
    setToolEffect(null)
  }

  async function claimHarvest(id: string): Promise<ClaimBubbleResult> {
    if (claimingId) return { ok: false, message: "A harvest is already being claimed" }
    setClaimingId(id)
    try {
      const amount = await claimPlantEarnings(id)
      await refresh({ sync: true })
      toast.success("Harvest claimed", {
        description: `₱${amount.toLocaleString("en-PH", { maximumFractionDigits: 2 })} added to earnings.`,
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

  async function applyGardenTool(id: string, tool: GardenToolSelection) {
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
    setToolEffect({ id, tool })
    const syncedAt = earningClockNow
    setEarningProgress((current) =>
      current.map((progress) =>
        progress.purchaseId === id
          ? { ...progress, healthy: true, syncedAt }
          : progress,
      ),
    )
    setEarningClockNow(syncedAt)
    if (toolEffectTimerRef.current !== null) {
      window.clearTimeout(toolEffectTimerRef.current)
    }
    toolEffectTimerRef.current = window.setTimeout(() => {
      setToolEffect(null)
      toolEffectTimerRef.current = null
    }, 900)

    if (tool === "watering") {
      toast.success("Plant watered", {
        description: "The plant was watered.",
      })
    } else if (tool === "pesticide") {
      toast.success("Pesticide applied", {
        description: "The plant received a growth boost.",
      })
    } else {
      toast.success("Plant pruned", {
        description: "The mature plant was trimmed.",
      })
    }
    return true
  }

  return (
    <UserPageFrame header={<UserPageHeader hideAvatar flush showBottomRule />}>
      <div className="mx-auto w-full max-w-lg space-y-3">
        <section className="garden" aria-label="Walkable garden">
          {currentSection < lastSection && (
            <button
              type="button"
              className="nursery"
              aria-label="Next garden"
              title="Next garden"
              onClick={() => changeSection(currentSection + 1)}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          )}
          {currentSection > 0 && (
            <button
              type="button"
              className="nursery previousNursery"
              aria-label="Previous garden"
              title="Previous garden"
              onClick={() => changeSection(currentSection - 1)}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
          )}
          {beds.map((bed, index) => {
            const purchase = visiblePlants[index]
            const coordinate = { left: `${bed.x}%`, top: `${bed.y}%` }
            if (!purchase) return null
            const species = plant.species.find(({ name }) => name === purchase.name)
            const ready = !purchase.completed && harvests.has(purchase.id)
            const activePlan = activePlanIds.has(purchase.id)
            const status = gardenStatusByPurchase.get(purchase.id)
            const careStage = getPlantCareStage(
              purchase.id,
              purchase.purchasedAt,
              status,
              overlayNow,
            )
            const needsWater = careStage === "watering"
            const plantProgress = earningProgress.find(
              (progress) =>
                progress.purchaseId === purchase.id ||
                progress.packageName.trim().toLowerCase() ===
                  purchase.name.trim().toLowerCase(),
            )
            const fallbackEligibleSeconds = getFallbackHealthySeconds(
              purchase.purchasedAt,
              purchase.durationMinutes,
              status,
              earningClockNow,
            )
            const purchaseTimestamp = Date.parse(purchase.purchasedAt)
            const growthDurationMs = purchase.durationMinutes * 60_000
            const growthEndsAt = purchaseTimestamp + growthDurationMs
            const isGrowing =
              Number.isFinite(growthEndsAt) && earningClockNow < growthEndsAt
            const growthRemainingSeconds = Math.max(
              0,
              Math.ceil((growthEndsAt - earningClockNow) / 1_000),
            )
            const growthRemainingText = `${String(Math.floor(growthRemainingSeconds / 60)).padStart(2, "0")}:${String(growthRemainingSeconds % 60).padStart(2, "0")}`
            const timerHealthy =
              !isGrowing &&
              careStage === null &&
              (plantProgress?.healthy ?? true)
            const earnedSeconds = Math.min(
              599,
              plantProgress
                ? plantProgress.progressSeconds +
                    (timerHealthy
                      ? Math.max(0, earningClockNow - plantProgress.syncedAt) /
                        1_000
                      : 0)
                : fallbackEligibleSeconds % 600,
            )
            const earningProgressPercent = (earnedSeconds / 600) * 100
            const growthProgressPercent =
              growthDurationMs > 0
                ? Math.max(
                    0,
                    Math.min(
                      100,
                      ((earningClockNow - purchaseTimestamp) /
                        growthDurationMs) *
                        100,
                    ),
                  )
                : 100
            const timerProgressPercent = isGrowing
              ? growthProgressPercent
              : earningProgressPercent
            const secondsUntilPeso = Math.ceil(600 - earnedSeconds)
            const earningTimerText = `${String(Math.floor(secondsUntilPeso / 60)).padStart(2, "0")}:${String(secondsUntilPeso % 60).padStart(2, "0")}`
            const plantTimerLabel = isGrowing
              ? `${purchase.name}, growing; ₱1 earnings start in ${growthRemainingText}`
              : `${purchase.name}, ₱1 in ${earningTimerText}${timerHealthy ? "" : ", timer paused"}`
            const matchingEarnings = earningPulses.filter(
              (award) =>
                award.purchaseId === purchase.id ||
                award.packageName.trim().toLowerCase() ===
                  purchase.name.trim().toLowerCase(),
            )
            const earnedAmount = matchingEarnings.reduce(
              (total, award) => total + award.amount,
              0,
            )
            const earningPulseKey = matchingEarnings
              .map(({ pulseId }) => pulseId)
              .join("-")
            return (
              <Fragment key={purchase.id}>
              <button
                type="button"
                key={purchase.id}
                onClick={() => {
                  if (ready) {
                    void claimHarvest(purchase.id)
                  } else {
                    walkTo(index, purchase.id)
                  }
                }}
                disabled={claimingId === purchase.id}
                aria-busy={claimingId === purchase.id}
                aria-label={
                  ready
                    ? `Claim ${purchase.name} harvest`
                    : plantTimerLabel
                }
                aria-pressed={purchase.id === selectedId || purchase.id === walkingId}
                className="bed"
                style={coordinate}
              >
                <PlantMatureImage
                  species={{
                    name: purchase.name,
                    skin: species?.skin ?? "Sprout",
                    imageUrl: purchase.imageUrl || species?.imageUrl || undefined,
                  }}
                  className={[
                    "plant",
                    activePlan && "activePlant",
                    needsWater && "needsWater",
                  ].filter(Boolean).join(" ")}
                />
                <span
                  className={[
                    "plantEarningTimer",
                    !timerHealthy && "plantEarningTimerPaused",
                  ].filter(Boolean).join(" ")}
                  style={{
                    background: `conic-gradient(${timerHealthy ? "#e8ff93" : "#94a3b8"} ${timerProgressPercent}%, rgb(255 255 255 / 28%) ${timerProgressPercent}% 100%)`,
                  }}
                  aria-hidden="true"
                >
                  <span className="plantEarningTimerInner">
                    <span className="plantEarningTimerAmount">
                      {isGrowing ? "Grow" : "₱1"}
                    </span>
                    <span className="plantEarningTimerCountdown">
                      {isGrowing ? growthRemainingText : earningTimerText}
                    </span>
                  </span>
                </span>
                {careStage === "pruning" && (
                  <Image
                    src="/garden/plant-overlay.png"
                    alt=""
                    width={360}
                    height={280}
                    sizes="160px"
                    className="plantOverlay"
                  />
                )}
                {careStage === "pesticide" && (
                  <div className="insectOverlayLayer" aria-hidden="true">
                    <Image
                      src="/garden/insect-overlay-1.png"
                      alt=""
                      width={480}
                      height={430}
                      sizes="80px"
                      className="insectOverlay insectOverlayOne"
                    />
                    <Image
                      src="/garden/insect-overlay-2.png"
                      alt=""
                      width={470}
                      height={450}
                      sizes="80px"
                      className="insectOverlay insectOverlayTwo"
                    />
                    <Image
                      src="/garden/insect-overlay-3.png"
                      alt=""
                      width={470}
                      height={460}
                      sizes="80px"
                      className="insectOverlay insectOverlayThree"
                    />
                  </div>
                )}
                {earnedAmount > 0 && (
                  <span
                    key={earningPulseKey}
                    className="plantEarningsPop"
                    aria-label={`Plant earned ₱${earnedAmount}`}
                  >
                    +₱{earnedAmount}
                  </span>
                )}
                {toolEffect?.id === purchase.id && (
                  <Image
                    src={toolImages[toolEffect.tool]}
                    alt=""
                    width={64}
                    height={64}
                    className={`toolEffect toolEffect-${toolEffect.tool}`}
                  />
                )}
                {careStage === null &&
                  status?.prunedAt &&
                  status.pesticideAt && (
                    <span className="plantSparkles" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                <svg className="plantName" aria-hidden="true" viewBox="0 0 120 40">
                  <defs>
                    <path
                      id={`plant-name-path-${currentSection}-${index}`}
                      d="M 10 34 Q 60 -8 110 34"
                    />
                  </defs>
                  <text>
                    <textPath
                      href={`#plant-name-path-${currentSection}-${index}`}
                      startOffset="50%"
                      textAnchor="middle"
                    >
                      {purchase.name}
                    </textPath>
                  </text>
                </svg>
              </button>
              {careStage && (
                <button
                  type="button"
                  className={`plantToolButton plantTool-${careStage}`}
                  style={{
                    left: `${bed.x}%`,
                    top: `${Math.max(12, bed.y - 12)}%`,
                  }}
                  aria-label={
                    careStage === "pruning"
                      ? `Prune ${purchase.name}`
                      : careStage === "pesticide"
                        ? `Apply pesticide to ${purchase.name}`
                        : `Water ${purchase.name}`
                  }
                  title={
                    careStage === "pruning"
                      ? "Prune plant"
                      : careStage === "pesticide"
                        ? "Apply pesticide"
                        : "Water plant"
                  }
                  onClick={() => {
                    const tool =
                      careStage === "pruning"
                        ? "scissors"
                        : careStage
                    void applyGardenTool(purchase.id, tool)
                  }}
                >
                  <Image
                    src={toolImages[
                      careStage === "pruning"
                        ? "scissors"
                        : careStage
                    ]}
                    alt=""
                    width={64}
                    height={64}
                    className="toolImage"
                  />
                </button>
              )}
              </Fragment>
            )
          })}
          <ClaimBubblesLayer
            bubbles={visibleBubbles}
            onClaim={(bubbleId) => claimHarvest(bubbleId)}
          />
          {claimableToLeft && (
            <span
              className="harvestEdgeIndicator harvestEdgeIndicatorLeft"
              style={{ top: `${beds[claimableToLeft.bedIndex].y}%` }}
              aria-hidden="true"
            >
              <PhilippinePeso aria-hidden="true" />
            </span>
          )}
          {claimableToRight && (
            <span
              className="harvestEdgeIndicator harvestEdgeIndicatorRight"
              style={{ top: `${beds[claimableToRight.bedIndex].y}%` }}
              aria-hidden="true"
            >
              <PhilippinePeso aria-hidden="true" />
            </span>
          )}
          {actionToLeft && (
            <span
              className="actionEdgeIndicator actionEdgeIndicatorLeft"
              style={{ top: `${beds[actionToLeft.bedIndex].y}%` }}
              aria-hidden="true"
            >
              <TriangleAlert aria-hidden="true" />
            </span>
          )}
          {actionToRight && (
            <span
              className="actionEdgeIndicator actionEdgeIndicatorRight"
              style={{ top: `${beds[actionToRight.bedIndex].y}%` }}
              aria-hidden="true"
            >
              <TriangleAlert aria-hidden="true" />
            </span>
          )}
          <motion.div
            className={facingLeft ? "gardener facingLeft" : "gardener"}
            initial={false}
            animate={gardenerControls}
            style={{ left: `${gate.x}%`, top: `${gate.y}%` }}
            onUpdate={(latest) => {
              const left = Number.parseFloat(String(latest.left))
              const top = Number.parseFloat(String(latest.top))
              if (Number.isFinite(left) && Number.isFinite(top)) {
                positionRef.current = { x: left, y: top }
              }
            }}
          >
            <Image
              src="/garden/gardener.webp"
              alt=""
              width={120}
              height={180}
              className={walkingId ? "walking" : undefined}
            />
          </motion.div>
        </section>

        {history.error && (
          <p role="alert" className="text-sm text-rose-300">
            Unable to load garden history.{" "}
            <button type="button" className="underline" onClick={() => void history.refresh({ force: true })}>Retry</button>
          </p>
        )}
      </div>
    </UserPageFrame>
  )
}
