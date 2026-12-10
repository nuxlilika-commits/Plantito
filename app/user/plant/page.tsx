"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { useReducedMotion, motion } from "motion/react"
import { ArrowLeft, ArrowRight, Sprout } from "lucide-react"
import { toast } from "sonner"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useSharedResource } from "@/hooks/use-shared-resource"
import { cancelHarvestNotification } from "@/lib/harvest-notifications"
import { gardenResource } from "@/lib/member-data-warm"
import { formatCountdown } from "@/lib/mock/plant"
import { claimPlantEarnings } from "@/lib/supabase/data"

import styles from "./garden.module.css"

const beds = [
  { x: 23, y: 40, pathX: 39 },
  { x: 77, y: 40, pathX: 61 },
  { x: 23, y: 65, pathX: 39 },
  { x: 77, y: 65, pathX: 61 },
]
const gate = { x: 50, y: 86 }
const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" })

export default function PlantPage() {
  const { plant, error, refresh } = useMemberPlant()
  const history = useSharedResource(gardenResource)
  const reduceMotion = useReducedMotion()
  const [section, setSection] = useState(0)
  const [position, setPosition] = useState(gate)
  const [destination, setDestination] = useState<{ id: string; x: number; y: number } | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [claiming, setClaiming] = useState(false)
  const [claimedIds, setClaimedIds] = useState<Set<string>>(() => new Set())

  if (!plant) {
    return <p role={error ? "alert" : "status"} className="p-4">{error ?? "Loading garden…"}</p>
  }

  const purchases = new Map((history.data ?? []).map((purchase) => [purchase.id, purchase]))
  const growing = new Map(plant.activeSessions.map((session) => [session.purchase.id, session]))
  const harvests = new Map(plant.bubbles.map((bubble) => [bubble.purchaseId, bubble]))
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
  const readyIndex = plants.findIndex(({ id, completed }) =>
    !completed && !claimedIds.has(id) && harvests.has(id),
  )
  const lastSection = Math.max(0, Math.ceil(plants.length / beds.length) - 1)
  const currentSection = Math.min(section, lastSection)
  const visiblePlants = plants.slice(currentSection * beds.length, (currentSection + 1) * beds.length)
  const selected = selectedId ? visiblePlants.find(({ id }) => id === selectedId) : undefined
  const completed = Boolean(selected && (selected.completed || claimedIds.has(selected.id)))
  const active = selected && !completed ? growing.get(selected.id) : undefined
  const harvest = selected && !completed ? harvests.get(selected.id) : undefined

  function walkTo(index: number, id: string, fromGate = false) {
    const bed = beds[index]
    setSelectedId(null)
    if (fromGate) setPosition(gate)
    if (reduceMotion) {
      setPosition({ x: bed.pathX, y: bed.y })
      setSelectedId(id)
      return
    }
    setDestination({ id, x: bed.pathX, y: bed.y })
  }

  function changeSection(next: number) {
    setSection(next)
    setSelectedId(null)
    setPosition(gate)
  }

  async function claim(id: string) {
    setClaiming(true)
    try {
      const amount = await claimPlantEarnings(id)
      setClaimedIds((ids) => new Set(ids).add(id))
      void cancelHarvestNotification(id)
      toast.success("Harvest claimed", {
        description: `${peso.format(amount)} added to your earnings balance.`,
      })
      await Promise.all([refresh({ sync: true }), history.refresh({ force: true })])
    } catch (claimError) {
      toast.error(claimError instanceof Error ? claimError.message : "Unable to claim harvest.")
      void refresh({ sync: true })
    } finally {
      setClaiming(false)
    }
  }

  return (
    <UserPageFrame header={<UserPageHeader hideAvatar flush showBottomRule />}>
      <div className="mx-auto w-full max-w-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold">My Garden</h1>
          {readyIndex >= 0 && (
            <button type="button" className={styles.sectionButton} disabled={Boolean(destination) || claiming}
              onClick={() => {
                const next = Math.floor(readyIndex / beds.length)
                setSection(next)
                walkTo(readyIndex % beds.length, plants[readyIndex].id, next !== currentSection)
              }}>
              Find harvest
            </button>
          )}
        </div>
        <section className={styles.garden} aria-label="Walkable garden">
          <Link href="/user/package" className={styles.nursery}>Nursery</Link>
          {beds.map((bed, index) => {
            const purchase = visiblePlants[index]
            const coordinate = { left: `${bed.x}%`, top: `${bed.y}%` }
            if (!purchase) return null
            const species = plant.species.find(({ name }) => name === purchase.name)
            const ready = !purchase.completed && !claimedIds.has(purchase.id) && harvests.has(purchase.id)
            return (
              <button
                type="button"
                key={purchase.id}
                disabled={Boolean(destination) || claiming}
                onClick={() => walkTo(index, purchase.id)}
                aria-label={ready ? `${purchase.name}, harvest ready` : purchase.name}
                aria-pressed={purchase.id === selectedId}
                className={styles.bed}
                style={coordinate}
              >
                <PlantMatureImage
                  species={{
                    name: purchase.name,
                    skin: species?.skin ?? "Sprout",
                    imageUrl: purchase.imageUrl || species?.imageUrl || undefined,
                  }}
                  className={styles.plant}
                />
                {ready && <span className={styles.ready}>Ready</span>}
                <span className={styles.plantName}>{purchase.name}</span>
              </button>
            )
          })}
          <motion.div
            aria-hidden
            className={styles.gardener}
            initial={false}
            animate={destination ? {
              left: [`${position.x}%`, "50%", "50%", `${destination.x}%`],
              top: [`${position.y}%`, `${position.y}%`, `${destination.y}%`, `${destination.y}%`],
            } : { left: `${position.x}%`, top: `${position.y}%` }}
            transition={destination ? { duration: 0.85, times: [0, 0.23, 0.77, 1], ease: "linear" } : { duration: 0 }}
            onAnimationComplete={() => {
              if (!destination) return
              setPosition({ x: destination.x, y: destination.y })
              setSelectedId(destination.id)
              setDestination(null)
            }}
          >
            <Image
              src="/garden/gardener.webp"
              alt=""
              width={120}
              height={180}
              className={destination ? styles.walking : undefined}
            />
          </motion.div>
        </section>

        {lastSection > 0 && (
          <nav className="flex items-center justify-between" aria-label="Garden sections">
            <button type="button" aria-label="Previous garden section" className={styles.sectionButton}
              disabled={currentSection === 0 || Boolean(destination) || claiming}
              onClick={() => changeSection(currentSection - 1)}><ArrowLeft size={18} /></button>
            <span className="text-sm">Garden {currentSection + 1} of {lastSection + 1}</span>
            <button type="button" aria-label="Next garden section" className={styles.sectionButton}
              disabled={currentSection === lastSection || Boolean(destination) || claiming}
              onClick={() => changeSection(currentSection + 1)}><ArrowRight size={18} /></button>
          </nav>
        )}

        {selected ? (
          <div className={styles.details} aria-label={`${selected.name} details`}>
            <div>
              <h2 className="font-semibold">{selected.name}</h2>
              <p className="text-sm text-emerald-900">
                {harvest ? "Harvest ready" : active ? `Growing · ${formatCountdown(active.remainingMs)}` : completed ? "Harvested" : "No harvest available"}
              </p>
            </div>
            {harvest && (
              <button type="button" className={styles.claim} disabled={claiming}
                onClick={() => void claim(harvest.purchaseId)}>
                {claiming ? "Claiming…" : `Claim ${peso.format(harvest.amount)}`}
              </button>
            )}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-slate-300">
            <Sprout size={16} aria-hidden />
            {plants.length ? "Tap a plant to walk over and check it." : history.data ? "Visit the nursery to start your first plant plan." : "Loading your plants…"}
          </p>
        )}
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
