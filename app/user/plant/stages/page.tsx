"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"

import { PlantGrowthStory } from "@/components/plants/PlantGrowthStory"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberPlant } from "@/components/user/member-plant-context"

function PlantStagesContent() {
  const searchParams = useSearchParams()
  const speciesParam = searchParams.get("species") ?? ""
  const { plant, error } = useMemberPlant()
  if (error) return <p role="alert" className="p-4 text-rose-300">{error}</p>
  if (!plant) return <p className="p-4 text-slate-400">Loading stages…</p>
  const species = plant.species.find(item => item.name.toLowerCase() === speciesParam.toLowerCase())
    ?? (speciesParam ? undefined : plant.currentSpecies)
  if (!species) return <p className="p-4 text-slate-400">This plant is unavailable.</p>
  const level = plant.level

  const unlocked = Math.max(1, level) >= species.unlockLevel

  return (
    <UserPageFrame
      withBottomNav={false}
      gap="lg"
      header={
        <UserPageHeader
          title={`${species.name} stages`}
          description="Step-by-step growth from dormant seed to peak form."
          backHref="/user/plant"
          backLabel="Back to plant"
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      <section
        aria-label={`${species.name} growth stages`}
        className="login-enter login-enter-form rounded-[1.75rem] bg-slate-800/60 px-4 py-5 ring-1 ring-slate-700/60"
      >
        <PlantGrowthStory species={species} unlocked={unlocked} />
      </section>
    </UserPageFrame>
  )
}

export default function PlantStagesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
          Loading stages…
        </div>
      }
    >
      <PlantStagesContent />
    </Suspense>
  )
}
