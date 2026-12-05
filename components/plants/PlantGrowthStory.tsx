"use client"

import { PlantSpeciesVisual } from "@/components/plants/species"
import { PLANT_GROWTH_DETAIL_STEPS } from "@/lib/mock/plant-growth-steps"
import {
  PLANT_GROWTH_STAGES,
  visualStageFromProgress,
} from "@/lib/mock/plant"
import {
  plantSkinCssClass,
  type PlantSpecies,
} from "@/lib/mock/plant-species"
import { cn } from "cn"

import "./plant-growth.css"

const SPECIES_FLAVOR: Partial<
  Record<string, Partial<Record<string, string>>>
> = {
  Sprout: {
    shoot: "A soft daisy seedling clears the soil.",
    blooming: "Pale daisy heads open along the stem.",
  },
  Thornling: {
    branching: "Thorns harden along the dark stem.",
    blooming: "Rose blooms deepen to crimson.",
  },
  Bloom: {
    canopy: "Pink buds lean out from the leaf axils.",
    peak: "A full spray of pink blossoms crowns the pot.",
  },
  Aloe: {
    "true-leaves": "Succulent blades fan into a tidy rosette.",
    blooming: "An orange flower spike rises from the center.",
  },
  Clover: {
    branching: "Extra clover heads fill the pot rim.",
    peak: "A lucky four-leaf joins the cluster.",
  },
  Ivy: {
    shoot: "The first vine reaches sideways for a hold.",
    canopy: "Trailing vines stack layered lobed leaves.",
  },
  Cactus: {
    branching: "Side arms push out from the main column.",
    blooming: "Desert blooms perch on the crown and arms.",
  },
  Monstera: {
    "true-leaves": "Fenestrated leaves begin to split.",
    peak: "A tall tropical canopy fills the frame.",
  },
  Sunflower: {
    canopy: "The golden head lifts and petals multiply.",
    peak: "A full sunburst face with side blooms.",
  },
  Eden: {
    budding: "Rare multi-color buds crowd the crown.",
    peak: "Aura, blooms, and foliage at masterpiece density.",
  },
  Fern: {
    shoot: "A curled frond tip peeks from the soil.",
    canopy: "Layered fronds fill a shaded green canopy.",
  },
  Bamboo: {
    shoot: "A single cane pushes straight up.",
    peak: "A grove of segmented stalks with ribbon leaves.",
  },
  Lavender: {
    blooming: "Purple flower spikes climb the silver stems.",
    peak: "Three fragrant spikes crown the pot.",
  },
  Jade: {
    "true-leaves": "Chubby coin leaves thicken on a woody trunk.",
    peak: "A dense jade crown of plump pads.",
  },
  Orchid: {
    blooming: "The first labellum bloom opens in magenta.",
    peak: "A cascade of showpiece orchid flowers.",
  },
}

function stageLabelFor(stage: (typeof PLANT_GROWTH_STAGES)[number]["stage"]) {
  return PLANT_GROWTH_STAGES.find((entry) => entry.stage === stage)?.label ?? stage
}

/** Zoom early seeds tight; pull back as the canopy fills the frame. */
function storyViewBox(progress: number) {
  const t = Math.max(0, Math.min(100, progress)) / 100
  const close = { x: 62, y: 78, w: 116, h: 150 }
  const full = { x: 28, y: 8, w: 184, h: 236 }
  const x = close.x + (full.x - close.x) * t
  const y = close.y + (full.y - close.y) * t
  const w = close.w + (full.w - close.w) * t
  const h = close.h + (full.h - close.h) * t
  return `${x} ${y} ${w} ${h}`
}

function StepPreview({
  skin,
  label,
  progress,
  size = 118,
}: {
  skin: PlantSpecies["skin"] | string
  label?: string
  progress: number
  size?: number
}) {
  const stage = visualStageFromProgress(progress)
  const speciesClass = plantSkinCssClass(skin)

  return (
    <div
      className={cn(
        "plant-growth-stage shrink-0 overflow-hidden rounded-2xl bg-slate-950/85 ring-1 ring-slate-700/70",
        speciesClass,
      )}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={storyViewBox(progress)}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMax meet"
        role="img"
        aria-label={label ?? `${skin} growth`}
      >
        <PlantSpeciesVisual skin={skin} progress={progress} stage={stage} />
      </svg>
    </div>
  )
}

type PlantGrowthStoryProps = {
  species: PlantSpecies
  unlocked?: boolean
}

/** Detailed vertical growth timeline for one plant species. */
export function PlantGrowthStory({
  species,
  unlocked = true,
}: PlantGrowthStoryProps) {
  const flavor =
    SPECIES_FLAVOR[species.skin] ?? SPECIES_FLAVOR[species.name] ?? {}

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <p className="text-xs font-medium tracking-[0.14em] text-slate-500 uppercase">
          {unlocked ? "Unlocked" : `Locked · Lv ${species.unlockLevel}`}
        </p>
        <h2 className="text-xl font-semibold tracking-tight text-slate-50">
          {species.name}
        </h2>
        <p className="text-sm text-slate-400">{species.description}</p>
        <p className="text-xs leading-relaxed text-slate-500">
          {PLANT_GROWTH_DETAIL_STEPS.length} growth beats from seed to peak —
          each step shows what newly appears as your plan fills the bar.
        </p>
      </div>

      <ol className="relative space-y-0">
        {/* Timeline rail */}
        <span
          aria-hidden
          className="absolute top-3 bottom-3 left-[calc(0.75rem-0.5px)] w-px bg-gradient-to-b from-lime-300/50 via-cyan-400/25 to-slate-700/40"
        />

        {PLANT_GROWTH_DETAIL_STEPS.map((step, index) => {
          const plantOnLeft = index % 2 === 0
          const phase = stageLabelFor(step.stage)
          const speciesNote = flavor[step.id]
          const isLast = index === PLANT_GROWTH_DETAIL_STEPS.length - 1

          return (
            <li
              key={step.id}
              className={cn("relative pl-8", !isLast && "pb-7")}
            >
              <span
                aria-hidden
                className="absolute top-3 left-0 flex size-6 items-center justify-center rounded-full bg-slate-950 text-[10px] font-semibold text-lime-300 ring-2 ring-lime-300/40"
              >
                {index + 1}
              </span>

              <div
                className={cn(
                  "grid items-center gap-3.5",
                  plantOnLeft
                    ? "grid-cols-[auto_1fr]"
                    : "grid-cols-[1fr_auto]",
                )}
              >
                {plantOnLeft ? (
                  <StepPreview
                    skin={species.skin}
                    label={species.name}
                    progress={step.progress}
                  />
                ) : null}

                <div
                  className={cn(
                    "min-w-0 space-y-1.5",
                    plantOnLeft ? "text-left" : "text-right",
                  )}
                >
                  <div
                    className={cn(
                      "flex flex-wrap items-baseline gap-x-2 gap-y-0.5",
                      plantOnLeft ? "justify-start" : "justify-end",
                    )}
                  >
                    <p className="text-sm font-semibold text-lime-300">
                      {step.label}
                    </p>
                    <p className="font-mono text-[10px] tabular-nums text-slate-500">
                      ~{step.progress}%
                    </p>
                  </div>

                  <p
                    className={cn(
                      "inline-flex rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-medium tracking-wide text-cyan-300/90 ring-1 ring-slate-700/70",
                    )}
                  >
                    {phase}
                  </p>

                  <p
                    className={cn(
                      "text-xs leading-relaxed text-slate-400",
                      !plantOnLeft && "ml-auto max-w-[16rem]",
                    )}
                  >
                    {speciesNote ?? step.detail}
                  </p>

                  <p
                    className={cn(
                      "text-[11px] leading-snug text-slate-500",
                      !plantOnLeft && "ml-auto max-w-[16rem]",
                    )}
                  >
                    <span className="text-slate-600">Appears · </span>
                    {step.cue}
                  </p>
                </div>

                {!plantOnLeft ? (
                  <StepPreview
                    skin={species.skin}
                    label={species.name}
                    progress={step.progress}
                  />
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
