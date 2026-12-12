"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useAnimationControls, useReducedMotion, motion } from "motion/react"
import { Check, ChevronLeft, ChevronRight, PhilippinePeso, TriangleAlert } from "lucide-react"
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
  claimPlantEarnings,
  saveGardenToolStatus,
  type GardenTool,
} from "@/lib/supabase/data"

import "./garden.module.css"

const beds = [
  { x: 23, y: 40, pathX: 39 },
  { x: 77, y: 40, pathX: 61 },
  { x: 23, y: 65, pathX: 39 },
  { x: 77, y: 65, pathX: 61 },
]
const gate = { x: 50, y: 86 }
const PLANT_OVERLAY_DELAY_MS = 5 * 60 * 60 * 1000
const PRUNE_DURATION_MS = PLANT_OVERLAY_DELAY_MS
const WATER_DURATION_MS = 3 * 60 * 60 * 1000

function hasOverlayDelayElapsed(purchasedAt: string, now: number | null) {
  if (now === null) return false
  const timestamp = Date.parse(purchasedAt)
  return Number.isFinite(timestamp) && now - timestamp >= PLANT_OVERLAY_DELAY_MS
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
  const [section, setSection] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [walkingId, setWalkingId] = useState<string | null>(null)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [facingLeft, setFacingLeft] = useState(false)
  const [selectedTool, setSelectedTool] = useState<GardenToolSelection | null>(null)
  const [prunedPlantIds, setPrunedPlantIds] = useState<Set<string>>(new Set())
  const [needsWaterIds, setNeedsWaterIds] = useState<Set<string>>(new Set())
  const [pesticideTreatedIds, setPesticideTreatedIds] = useState<Set<string>>(new Set())
  const [overlayNow, setOverlayNow] = useState<number | null>(null)
  const [toolEffect, setToolEffect] = useState<{
    id: string
    tool: GardenToolSelection
  } | null>(null)

  useEffect(() => () => {
    walkRequestRef.current += 1
    gardenerControls.stop()
    if (toolEffectTimerRef.current !== null) {
      window.clearTimeout(toolEffectTimerRef.current)
    }
  }, [gardenerControls])

  useEffect(() => {
    const now = Date.now()
    const databasePrunedIds = new Set(
      gardenStatuses.data
        ?.filter(({ prunedAt }) => {
          const timestamp = prunedAt ? Date.parse(prunedAt) : Number.NaN
          return Number.isFinite(timestamp) &&
            now - timestamp < PRUNE_DURATION_MS
        })
        .map(({ purchaseId }) => purchaseId) ?? [],
    )
    const syncPrunedPlants = () => setPrunedPlantIds(databasePrunedIds)
    syncPrunedPlants()
    const timer = window.setInterval(syncPrunedPlants, 30_000)
    return () => window.clearInterval(timer)
  }, [gardenStatuses.data])

  useEffect(() => {
    const syncOverlayTime = () => setOverlayNow(Date.now())
    syncOverlayTime()
    const timer = window.setInterval(syncOverlayTime, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const databasePesticideIds = new Set(
      gardenStatuses.data
        ?.filter(({ pesticideAt }) => pesticideAt)
        .map(({ purchaseId }) => purchaseId) ?? [],
    )
    const syncPesticideTreatments = () =>
      setPesticideTreatedIds(databasePesticideIds)
    syncPesticideTreatments()
    const timer = window.setInterval(syncPesticideTreatments, 30_000)
    return () => window.clearInterval(timer)
  }, [gardenStatuses.data])

  useEffect(() => {
    if (!plant) return
    const purchaseDates = new Map<string, number>()
    for (const purchase of history.data ?? []) {
      const timestamp = Date.parse(purchase.purchasedAt)
      if (Number.isFinite(timestamp)) purchaseDates.set(purchase.id, timestamp)
    }
    for (const { purchase } of plant.activeSessions) {
      const timestamp = Date.parse(purchase.purchasedAt)
      if (Number.isFinite(timestamp)) purchaseDates.set(purchase.id, timestamp)
    }
    for (const bubble of plant.bubbles) {
      if (!purchaseDates.has(bubble.purchaseId)) {
        const timestamp = Date.parse(
          (history.data ?? []).find(({ id }) => id === bubble.purchaseId)?.purchasedAt ?? "",
        )
        if (Number.isFinite(timestamp)) purchaseDates.set(bubble.purchaseId, timestamp)
      }
    }

    const syncNeedsWater = () => {
      const now = Date.now()
      const wateredAtByPurchase = new Map<string, number>()
      for (const status of gardenStatuses.data ?? []) {
        if (!status.wateredAt) continue
        const timestamp = Date.parse(status.wateredAt)
        if (Number.isFinite(timestamp)) {
          wateredAtByPurchase.set(status.purchaseId, timestamp)
        }
      }
      const next = new Set(
        [...purchaseDates.entries()]
          .filter(([id, purchasedAt]) => {
            const wateredAt = wateredAtByPurchase.get(id)
            const lastWateredAt =
              typeof wateredAt === "number" && Number.isFinite(wateredAt)
              ? wateredAt
              : purchasedAt
            return now - lastWateredAt >= WATER_DURATION_MS
          })
          .map(([id]) => id),
      )
      for (const status of gardenStatuses.data ?? []) {
        const timestamp = status.wateredAt
          ? Date.parse(status.wateredAt)
          : Number.NaN
        if (Number.isFinite(timestamp)) {
          if (now - timestamp >= WATER_DURATION_MS) {
            next.add(status.purchaseId)
          } else {
            next.delete(status.purchaseId)
          }
        }
      }
      setNeedsWaterIds(next)
    }
    syncNeedsWater()
    const timer = window.setInterval(syncNeedsWater, 30_000)
    return () => window.clearInterval(timer)
  }, [plant, history.data, gardenStatuses.data])

  if (!plant) {
    return <p role={error ? "alert" : "status"} className="p-4">{error ?? "Loading garden…"}</p>
  }

  const purchases = new Map((history.data ?? []).map((purchase) => [purchase.id, purchase]))
  const harvests = new Map(plant.bubbles.map((bubble) => [bubble.purchaseId, bubble]))
  const activePlanIds = new Set(plant.activeSessions.map(({ purchase }) => purchase.id))
  for (const { purchase } of plant.activeSessions) {
    if (!purchases.has(purchase.id)) {
      purchases.set(purchase.id, {
        id: purchase.id, name: purchase.packageName, purchasedAt: purchase.purchasedAt,
        imageUrl: null, completed: false,
      })
    }
  }
  for (const bubble of plant.bubbles) {
    if (!purchases.has(bubble.purchaseId)) {
      purchases.set(bubble.purchaseId, {
        id: bubble.purchaseId, name: bubble.label, purchasedAt: "",
        imageUrl: null, completed: false,
      })
    }
  }

  const plants = [...purchases.values()].sort((a, b) =>
    a.purchasedAt.localeCompare(b.purchasedAt) || a.id.localeCompare(b.id),
  )
  const lastSection = Math.max(0, Math.ceil(plants.length / beds.length) - 1)
  const currentSection = Math.min(section, lastSection)
  const visiblePlants = plants.slice(currentSection * beds.length, (currentSection + 1) * beds.length)
  const claimableTargets = plant.bubbles.flatMap(({ purchaseId }) => {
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
    const needsAction =
      hasOverlayDelayElapsed(purchasedAt, overlayNow) &&
      (needsWaterIds.has(id) ||
        !prunedPlantIds.has(id) ||
        !pesticideTreatedIds.has(id))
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
  const visibleBubbles = plant.bubbles.flatMap((bubble) => {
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
    setSelectedTool(null)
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
    setSelectedTool(null)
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

  async function applyGardenTool(id: string) {
    if (!selectedTool) return false
    if (id !== selectedId) {
      toast.error("Move the gardener to this plant first")
      return true
    }

    const pruneComplete = prunedPlantIds.has(id)
    const pesticideComplete = pesticideTreatedIds.has(id)
    const waterComplete = pesticideComplete && !needsWaterIds.has(id)
    const canUseTool =
      selectedTool === "scissors"
        ? !pruneComplete
        : selectedTool === "pesticide"
          ? pruneComplete && !pesticideComplete
          : pesticideComplete && !waterComplete
    if (!canUseTool) {
      toast.error("Complete the previous plant action first")
      return true
    }

    const tool = selectedTool
    const databaseTool: GardenTool =
      tool === "scissors" ? "prune" : tool
    try {
      await saveGardenToolStatus(id, databaseTool)
    } catch (error) {
      toast.error("Unable to save garden status", {
        description: error instanceof Error ? error.message : "Please try again.",
      })
      return true
    }
    setToolEffect({ id, tool })
    setSelectedTool(null)
    if (tool === "scissors") {
      setPrunedPlantIds((current) => {
        const next = new Set(current)
        next.add(id)
        return next
      })
    }
    if (tool === "watering") {
      setNeedsWaterIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
    if (tool === "pesticide") {
      setPesticideTreatedIds((current) => {
        const next = new Set(current)
        next.add(id)
        return next
      })
    }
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

  const gardenerAtPlant = selectedId !== null && walkingId === null
  const gardenerNeedsAction = gardenerAtPlant && selectedId !== null && (
    needsWaterIds.has(selectedId) ||
    !prunedPlantIds.has(selectedId) ||
    !pesticideTreatedIds.has(selectedId)
  )
  const pruneComplete = selectedId !== null && prunedPlantIds.has(selectedId)
  const pesticideComplete = selectedId !== null && pesticideTreatedIds.has(selectedId)
  const waterComplete = pesticideComplete && selectedId !== null &&
    !needsWaterIds.has(selectedId)
  const pruneAvailable = !pruneComplete
  const pesticideAvailable = pruneComplete && !pesticideComplete
  const waterAvailable = pesticideComplete && !waterComplete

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
            const overlayReady = hasOverlayDelayElapsed(purchase.purchasedAt, overlayNow)
            return (
              <button
                type="button"
                key={purchase.id}
                onClick={() => {
                  void applyGardenTool(purchase.id).then((handled) => {
                    if (handled) return
                    if (ready) {
                      void claimHarvest(purchase.id)
                    } else {
                      walkTo(index, purchase.id)
                    }
                  })
                }}
                disabled={claimingId === purchase.id}
                aria-busy={claimingId === purchase.id}
                aria-label={ready ? `Claim ${purchase.name} harvest` : purchase.name}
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
                    needsWaterIds.has(purchase.id) && "needsWater",
                  ].filter(Boolean).join(" ")}
                />
                {overlayReady && !prunedPlantIds.has(purchase.id) && (
                  <Image
                    src="/garden/plant-overlay.png"
                    alt=""
                    width={360}
                    height={280}
                    sizes="160px"
                    className="plantOverlay"
                  />
                )}
                {overlayReady &&
                  prunedPlantIds.has(purchase.id) &&
                  !pesticideTreatedIds.has(purchase.id) && (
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
                {toolEffect?.id === purchase.id && (
                  <Image
                    src={toolImages[toolEffect.tool]}
                    alt=""
                    width={64}
                    height={64}
                    className={`toolEffect toolEffect-${toolEffect.tool}`}
                  />
                )}
                {!needsWaterIds.has(purchase.id) &&
                  prunedPlantIds.has(purchase.id) &&
                  pesticideTreatedIds.has(purchase.id) && (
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
            {gardenerNeedsAction && (
              <div className="speedDial speedDialOpen">
                {pruneComplete
                  ? (
                      <span
                        className="speedDialAction speedDialScissors speedDialStatus"
                        aria-label="Pruning complete"
                      >
                        <Check aria-hidden="true" />
                      </span>
                    )
                  : (
                      <button
                        type="button"
                        className="speedDialAction speedDialScissors"
                        aria-label="Prune plant"
                        title="Prune plant"
                        aria-pressed={selectedTool === "scissors"}
                        disabled={!pruneAvailable}
                        onClick={() => setSelectedTool("scissors")}
                      >
                        <Image
                          src="/garden/prunning-sheer.png"
                          alt=""
                          width={64}
                          height={64}
                          className="toolImage"
                        />
                      </button>
                    )}
                {pesticideComplete
                  ? (
                      <span
                        className="speedDialAction speedDialPesticide speedDialStatus"
                        aria-label="Pesticide complete"
                      >
                        <Check aria-hidden="true" />
                      </span>
                    )
                  : (
                      <button
                        type="button"
                        className="speedDialAction speedDialPesticide"
                        aria-label="Apply pesticide"
                        title="Apply pesticide"
                        aria-pressed={selectedTool === "pesticide"}
                        disabled={!pesticideAvailable}
                        onClick={() => setSelectedTool("pesticide")}
                      >
                        <Image
                          src="/garden/pestecide.png"
                          alt=""
                          width={64}
                          height={64}
                          className="toolImage"
                        />
                      </button>
                    )}
                {waterComplete
                  ? (
                      <span
                        className="speedDialAction speedDialWatering speedDialStatus"
                        aria-label="Watering complete"
                      >
                        <Check aria-hidden="true" />
                      </span>
                    )
                  : (
                      <button
                        type="button"
                        className="speedDialAction speedDialWatering"
                        aria-label="Water plant"
                        title="Water plant"
                        aria-pressed={selectedTool === "watering"}
                        disabled={!waterAvailable}
                        onClick={() => setSelectedTool("watering")}
                      >
                        <Image
                          src="/garden/watering-can.png"
                          alt=""
                          width={64}
                          height={64}
                          className="toolImage"
                        />
                      </button>
                    )}
              </div>
            )}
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
