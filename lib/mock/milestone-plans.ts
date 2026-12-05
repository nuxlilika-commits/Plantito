import {
  MIN_PACKAGE_DURATION_MINUTES,
  formatGrowthBonus,
  getPackageTemplateForStage,
  getPackageCatalog,
  pesosPerExp,
  type WateringPackage,
} from "@/lib/mock/packages"
import {
  PLANT_GROWTH_STAGES,
  getPlantGrowth,
  getStageForProgress,
} from "@/lib/mock/plant"
import {
  getAvailablePlants,
  getNextPlant,
  getUnlockedPlant,
  type PlantSpecies,
} from "@/lib/mock/plant-species"

export const MILESTONE_PLAN_ID_PREFIX = "ms-"

export type GrowthMilestoneGap = {
  /** Progress % this segment ends at (next stage min or 100). */
  target: number
  /** Progress % this segment starts at. */
  from: number
  /** Exp needed to fill the remaining part of this segment. */
  expNeeded: number
  label: string
  shortLabel: string
  summary: string
  /** Stage key for the growth band (seed, sprout, …). */
  stageKey: string
}

export type StageInvestmentStatus = "done" | "active" | "locked"

export type StageInvestment = GrowthMilestoneGap & {
  status: StageInvestmentStatus
  /** Buyable plan when status is active; null when done or locked. */
  pkg: WateringPackage | null
  templateId: string | null
}

export type MilestonePlanOffer = {
  pkg: WateringPackage
  species: PlantSpecies
  milestone: GrowthMilestoneGap
  /** Catalog package used as duration/earnings template. */
  templateId: string
}

export type PlantPackageBoard = {
  species: PlantSpecies
  progress: number
  level: number
  isCurrent: boolean
  finished: boolean
  stageLabel: string
  expNeeded: number
  stages: StageInvestment[]
}

/** Exp still needed for the current plant to hit 100% this cycle. */
export function expToFullGrowth(progress: number) {
  return Math.max(0, Math.ceil(100 - Math.max(0, Math.min(100, progress))))
}

/** Full stage bands from Seed → Mature (ending at 100%). */
export function getAllStageBands(): GrowthMilestoneGap[] {
  const bands: GrowthMilestoneGap[] = []
  for (let i = 0; i < PLANT_GROWTH_STAGES.length; i += 1) {
    const stage = PLANT_GROWTH_STAGES[i]
    const next = PLANT_GROWTH_STAGES[i + 1]
    const from = stage.min
    const target = next ? next.min : 100
    bands.push({
      from,
      target,
      expNeeded: Math.max(1, Math.ceil(target - from)),
      label: stage.label,
      shortLabel: stage.shortLabel,
      summary: stage.summary,
      stageKey: stage.stage,
    })
  }
  return bands
}

/**
 * Stage investments for a plant at `progress`.
 * Done = finished; active = current stage only; locked = finish current first.
 */
export function getStageInvestments(
  progress: number,
): Omit<StageInvestment, "pkg" | "templateId">[] {
  const current = Math.max(0, Math.min(100, progress))
  let openedActive = false

  return getAllStageBands().map((band) => {
    if (current >= band.target) {
      return {
        ...band,
        from: band.from,
        expNeeded: 0,
        status: "done" as const,
      }
    }

    const from = Math.max(band.from, current)
    const expNeeded = Math.max(1, Math.ceil(band.target - from))

    if (!openedActive) {
      openedActive = true
      return {
        ...band,
        from,
        expNeeded,
        status: "active" as const,
      }
    }

    return {
      ...band,
      from: band.from,
      expNeeded: Math.max(1, Math.ceil(band.target - band.from)),
      status: "locked" as const,
    }
  })
}

/** @deprecated Prefer getStageInvestments — remaining gaps only. */
export function getRemainingMilestoneGaps(
  progress: number,
): GrowthMilestoneGap[] {
  return getStageInvestments(progress)
    .filter((stage) => stage.status === "active")
    .map((stage) => {
      const { status, ...gap } = stage
      void status
      return gap
    })
}

/** User-facing stage price: exp × pesosPerExp(unlockLevel). */
export function priceForStageExp(exp: number, unlockLevel = 1) {
  const rate = pesosPerExp(unlockLevel)
  return Math.max(rate, Math.max(0, Math.ceil(exp)) * rate)
}

/** Grow minutes for remaining exp, scaled from the full-stage admin duration. */
export function durationForStageRemaining(
  remainingExp: number,
  fullBandExp: number,
  templateDurationMinutes: number,
) {
  const fullExp = Math.max(1, fullBandExp)
  const scaled = Math.round(
    (Math.max(MIN_PACKAGE_DURATION_MINUTES, templateDurationMinutes) *
      Math.max(0, remainingExp)) /
      fullExp,
  )
  return Math.max(MIN_PACKAGE_DURATION_MINUTES, scaled)
}

export function getStageBandByKey(stageKey: string): GrowthMilestoneGap | null {
  return getAllStageBands().find((band) => band.stageKey === stageKey) ?? null
}

function buildStagePackage(
  species: PlantSpecies,
  gap: GrowthMilestoneGap,
  template: WateringPackage,
): WateringPackage {
  const fullBand = getStageBandByKey(gap.stageKey)
  const fullBandExp = fullBand?.expNeeded ?? gap.expNeeded
  const price = priceForStageExp(gap.expNeeded, species.unlockLevel)
  return {
    id: `${MILESTONE_PLAN_ID_PREFIX}${species.id}-to-${gap.target}`,
    name: `${species.name} · ${gap.shortLabel}`,
    durationMinutes: durationForStageRemaining(
      gap.expNeeded,
      fullBandExp,
      template.durationMinutes,
    ),
    price,
    growthBonus: formatGrowthBonus(gap.expNeeded),
    earningsPercent: template.earningsPercent,
    description: `Grow ${species.name} through ${gap.label} (${Math.round(gap.from)}% → ${gap.target}%) · +${gap.expNeeded} exp.`,
    notes: gap.shortLabel,
    notesExpiresAt: null,
    imageDataUrl: null,
    growthStage: fullBand
      ? (gap.stageKey as WateringPackage["growthStage"])
      : template.growthStage,
    speciesId: species.id,
    status: "active",
  }
}

export function isMilestonePlanId(id: string) {
  return id.startsWith(MILESTONE_PLAN_ID_PREFIX)
}

/** Parse `ms-{speciesId}-to-{target}` ids. */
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

function boardForSpecies(
  species: PlantSpecies,
  progress: number,
  level: number,
  isCurrent: boolean,
  templates: WateringPackage[],
): PlantPackageBoard {
  const safeProgress = Math.max(0, Math.min(100, progress))
  const stage = getStageForProgress(safeProgress)
  const rawStages = getStageInvestments(safeProgress)

  const stages: StageInvestment[] = rawStages.map((entry, index) => {
    if (entry.status !== "active") {
      return { ...entry, pkg: null, templateId: null }
    }
    const template = getPackageTemplateForStage(
      entry.stageKey,
      templates,
      species.id,
      index,
    )
    if (!template) return { ...entry, pkg: null, templateId: null }
    const pkg = buildStagePackage(species, entry, template)
    return { ...entry, pkg, templateId: template.id }
  })

  return {
    species,
    progress: safeProgress,
    level,
    isCurrent,
    finished: safeProgress >= 100,
    stageLabel: stage.label,
    expNeeded: expToFullGrowth(safeProgress),
    stages,
  }
}

export function buildPlantPackageBoardsFromState(input: {
  species: PlantSpecies[]
  templates: WateringPackage[]
  level: number
  progress: number
  currentSpeciesId: number | null
}): {
  level: number
  progress: number
  current: PlantPackageBoard | null
  nextPlant: PlantSpecies | null
  boards: PlantPackageBoard[]
} {
  const level = Math.max(1, input.level)
  const progress = Math.max(0, Math.min(100, input.progress))
  const available = input.species.filter((plant) => plant.unlockLevel <= level)
  const currentSpecies =
    available.find((plant) => plant.id === input.currentSpeciesId) ??
    available[0] ??
    null
  const nextPlant =
    input.species
      .filter((plant) => plant.unlockLevel > level)
      .sort((left, right) => left.unlockLevel - right.unlockLevel)[0] ?? null

  if (!currentSpecies) {
    return { level, progress, current: null, nextPlant, boards: [] }
  }

  const boards = available.map((plant) => {
    const isCurrent = plant.id === currentSpecies.id
    return boardForSpecies(
      plant,
      isCurrent ? progress : 100,
      level,
      isCurrent,
      input.templates,
    )
  })

  const pendingNext =
    progress >= 100 && nextPlant
      ? boardForSpecies(nextPlant, 0, level, false, input.templates)
      : null
  if (pendingNext) boards.push(pendingNext)

  return {
    level,
    progress,
    current: boards.find((board) => board.isCurrent) ?? null,
    nextPlant,
    boards,
  }
}

/**
 * One package board per unlocked plant.
 * Past plants are finished (all stages done); current uses live progress.
 */
export function getPlantPackageBoards(now = Date.now()): {
  level: number
  progress: number
  current: PlantPackageBoard
  nextPlant: PlantSpecies | null
  boards: PlantPackageBoard[]
  /** Active investable offers across boards (payment + legacy). */
  offers: MilestonePlanOffer[]
} {
  const growth = getPlantGrowth(now)
  const level = Math.max(1, growth.level)
  const currentSpecies = getUnlockedPlant(level)
  const templates = getPackageCatalog()
  const unlocked = getAvailablePlants(level)
  const nextPlant = getNextPlant(level)
  // At 100%, keep current finished and offer the next plant for purchase.
  const pendingNext =
    growth.progress >= 100 && nextPlant && nextPlant.id !== currentSpecies.id
      ? nextPlant
      : null

  const boards = unlocked.map((species) => {
    const isCurrent = species.id === currentSpecies.id
    const progress = isCurrent ? growth.progress : 100
    return boardForSpecies(
      species,
      progress,
      level,
      isCurrent,
      templates,
    )
  })

  if (pendingNext) {
    boards.push(
      boardForSpecies(pendingNext, 0, level, false, templates),
    )
  }

  const current =
    boards.find((board) => board.isCurrent) ??
    boardForSpecies(
      currentSpecies,
      growth.progress,
      growth.level,
      true,
      templates,
    )

  const offers: MilestonePlanOffer[] = []
  for (const board of boards) {
    for (const stage of board.stages) {
      if (stage.status !== "active" || !stage.pkg || !stage.templateId) continue
      offers.push({
        pkg: stage.pkg,
        species: board.species,
        milestone: {
          target: stage.target,
          from: stage.from,
          expNeeded: stage.expNeeded,
          label: stage.label,
          shortLabel: stage.shortLabel,
          summary: stage.summary,
          stageKey: stage.stageKey,
        },
        templateId: stage.templateId,
      })
    }
  }

  return {
    level,
    progress: growth.progress,
    current,
    nextPlant: pendingNext ?? getNextPlant(level),
    boards,
    offers,
  }
}

/**
 * Chop active catalog plans under the user's current plant into
 * one offer per remaining growth milestone.
 */
export function getMilestonePlanOffers(now = Date.now()): {
  species: PlantSpecies
  level: number
  progress: number
  stageLabel: string
  expNeeded: number
  nextPlant: PlantSpecies | null
  offers: MilestonePlanOffer[]
  boards: PlantPackageBoard[]
} {
  const board = getPlantPackageBoards(now)
  return {
    species: board.current.species,
    level: board.level,
    progress: board.progress,
    stageLabel: board.current.stageLabel,
    expNeeded: board.current.expNeeded,
    nextPlant: board.nextPlant,
    offers: board.offers.filter(
      (offer) => offer.species.id === board.current.species.id,
    ),
    boards: board.boards,
  }
}

/** Resolve a milestone plan id against the user's live growth state. */
export function getMilestonePlanById(
  id: string,
  now = Date.now(),
): WateringPackage | null {
  const parsed = parseMilestonePlanId(id)
  if (!parsed) return null
  const { offers } = getPlantPackageBoards(now)
  const match = offers.find((offer) => offer.pkg.id === id)
  if (!match) return null
  if (match.species.id !== parsed.speciesId) return null
  return match.pkg
}
