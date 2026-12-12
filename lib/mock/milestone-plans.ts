import {
  getMaturePackageForSpecies,
  type WateringPackage,
} from "@/lib/mock/packages"
import type { PlantSpecies } from "@/lib/mock/plant-species"

export const MILESTONE_PLAN_ID_PREFIX = "ms-"

export type GrowthMilestoneGap = {
  target: number
  from: number
  expNeeded: number
  label: string
  shortLabel: string
  summary: string
  stageKey: string
}

export type StageInvestmentStatus = "done" | "active" | "locked"

export type StageInvestment = GrowthMilestoneGap & {
  status: StageInvestmentStatus
  pkg: WateringPackage | null
  templateId: string | null
}

export type MilestonePlanOffer = {
  pkg: WateringPackage
  species: PlantSpecies
  milestone: GrowthMilestoneGap
  templateId: string
}

export type PlantPackageBoard = {
  species: PlantSpecies
  progress: number
  level: number
  isCurrent: boolean
  finished: boolean
  owned: boolean
  stageLabel: string
  expNeeded: number
  /** Buyable mature package for this plant, if configured. */
  pkg: WateringPackage | null
  stages: StageInvestment[]
}

function packageOfferForSpecies(
  species: PlantSpecies,
  templates: WateringPackage[],
): WateringPackage | null {
  if (species.enabled === false) return null
  const template = getMaturePackageForSpecies(species.id, templates)
  if (!template || template.status !== "active") return null
  return {
    ...template,
    id: template.id,
    name: species.name,
    description: template.description || species.description,
    notes: template.notes ?? "",
    notesExpiresAt: template.notesExpiresAt ?? null,
    growthBonus: "+100 exp",
    growthStage: "mature",
    speciesId: species.id,
    status: "active",
    price: template.price,
    durationMinutes: template.durationMinutes,
    earningsPercent: template.earningsPercent,
  }
}

function boardForSpecies(
  species: PlantSpecies,
  templates: WateringPackage[],
  options?: {
    progress?: number
    isCurrent?: boolean
    owned?: boolean
  },
): PlantPackageBoard {
  const pkg = packageOfferForSpecies(species, templates)
  const progress = Math.max(0, Math.min(100, options?.progress ?? 0))
  const stages: StageInvestment[] = pkg
    ? [
        {
          from: 0,
          target: 100,
          expNeeded: 100,
          label: "Plant package",
          shortLabel: species.name,
          summary: `Invest in ${species.name}.`,
          stageKey: "mature",
          status: "active",
          pkg,
          templateId: pkg.id,
        },
      ]
    : []

  return {
    species,
    progress,
    level: species.unlockLevel,
    isCurrent: options?.isCurrent ?? false,
    finished: false,
    owned: options?.owned ?? false,
    stageLabel: "Ready to grow",
    expNeeded: 100,
    pkg,
    stages,
  }
}

/** Live mature packages only — hidden/unavailable plants are omitted from the market. */
export function buildPlantPackageBoardsFromState(input: {
  species: PlantSpecies[]
  templates: WateringPackage[]
  level?: number
  progress?: number
  currentSpeciesId?: number | null
  ownedSpeciesIds?: ReadonlySet<number>
}): {
  level: number
  progress: number
  current: PlantPackageBoard | null
  nextPlant: PlantSpecies | null
  boards: PlantPackageBoard[]
} {
  const boards = input.species
    .slice()
    .map((plant) =>
      boardForSpecies(plant, input.templates, {
        isCurrent: plant.id === input.currentSpeciesId,
        owned: input.ownedSpeciesIds?.has(plant.id) ?? false,
        progress:
          plant.id === input.currentSpeciesId ? (input.progress ?? 0) : 0,
      }),
    )
    .filter((board) => board.pkg != null || board.owned)
    .sort((left, right) => {
      const leftOrder = left.species.sortOrder ?? left.species.unlockLevel ?? 0
      const rightOrder =
        right.species.sortOrder ?? right.species.unlockLevel ?? 0
      if (leftOrder !== rightOrder) return leftOrder - rightOrder
      return left.species.id - right.species.id
    })

  return {
    level: Math.max(1, input.level ?? 1),
    progress: Math.max(0, Math.min(100, input.progress ?? 0)),
    current: boards.find((board) => board.isCurrent) ?? boards[0] ?? null,
    nextPlant: null,
    boards,
  }
}

export function isMilestonePlanId(id: string) {
  return id.startsWith(MILESTONE_PLAN_ID_PREFIX)
}

export function parseMilestonePlanId(id: string): {
  speciesId: number
  target: number
} | null {
  if (!isMilestonePlanId(id)) return null
  const match = /^ms-(\d+)-to-(\d+)$/.exec(id)
  if (!match) return null
  const speciesId = Number(match[1])
  const target = Number(match[2])
  if (!Number.isFinite(speciesId) || !Number.isFinite(target)) return null
  return { speciesId, target }
}

export function expToFullGrowth(progress: number) {
  return Math.max(0, Math.ceil(100 - Math.max(0, Math.min(100, progress))))
}

export function getAllStageBands(): GrowthMilestoneGap[] {
  return [
    {
      from: 0,
      target: 100,
      expNeeded: 100,
      label: "Plant package",
      shortLabel: "Package",
      summary: "Grow this plant.",
      stageKey: "mature",
    },
  ]
}

export function getStageInvestments(
  progress: number,
): Omit<StageInvestment, "pkg" | "templateId">[] {
  const current = Math.max(0, Math.min(100, progress))
  if (current >= 100) {
    return [
      {
        from: 0,
        target: 100,
        expNeeded: 0,
        label: "Plant package",
        shortLabel: "Package",
        summary: "Grow this plant.",
        stageKey: "mature",
        status: "done",
      },
    ]
  }
  return [
    {
      from: current,
      target: 100,
      expNeeded: Math.max(1, Math.ceil(100 - current)),
      label: "Plant package",
      shortLabel: "Package",
      summary: "Grow this plant.",
      stageKey: "mature",
      status: "active",
    },
  ]
}

export function priceForStageExp(exp: number, _unlockLevel = 1) {
  return Math.max(1, Math.max(0, Math.ceil(exp)))
}
