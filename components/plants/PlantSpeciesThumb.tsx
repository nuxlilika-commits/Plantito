import Link from "next/link"
import { Check, Lock } from "lucide-react"

import { PlantSpeciesVisual } from "@/components/plants/species"
import {
  plantSkinCssClass,
  plantStagesHref,
  type PlantSpecies,
} from "@/lib/mock/plant-species"
import { cn } from "cn"

import "./plant-growth.css"

const MATURE_PROGRESS = 100
const MATURE_STAGE = 5

type PlantSpeciesThumbProps = {
  species: PlantSpecies
  unlocked: boolean
  /** Fixed square size in px. Ignored when `fill` is true. */
  size?: number
  /** Stretch to parent width with a square aspect ratio. */
  fill?: boolean
  /** When false, render a static preview (no stages link). */
  linked?: boolean
  /** Show species name + unlock level under the art. */
  showMeta?: boolean
  /** Show the check badge on unlocked plants. */
  showUnlockedCheck?: boolean
  className?: string
}

/** Compact mature-form preview for a single plant species. */
export function PlantSpeciesThumb({
  species,
  unlocked,
  size = 72,
  fill = false,
  linked = true,
  showMeta = true,
  showUnlockedCheck = true,
  className,
}: PlantSpeciesThumbProps) {
  const speciesClass = plantSkinCssClass(species.skin)

  const frameClass = cn(
    "relative overflow-hidden rounded-xl bg-slate-950/60 ring-1 transition",
    unlocked ? "ring-slate-700/70" : "ring-slate-800",
    linked &&
      "cursor-pointer hover:ring-cyan-400/40 focus-visible:ring-2 focus-visible:ring-cyan-400/50 focus-visible:outline-none active:scale-[0.98]",
    fill ? "aspect-square w-full" : null,
  )
  const frameStyle = fill ? undefined : { width: size, height: size }
  const ariaLabel = unlocked
    ? linked
      ? `View ${species.name} growth stages`
      : `${species.name}`
    : linked
      ? `View ${species.name} growth stages · locked until level ${species.unlockLevel}`
      : `${species.name} · locked until level ${species.unlockLevel}`

  const frame = (
    <>
      <div
        className={cn(
          "plant-growth-stage absolute inset-[-6%]",
          speciesClass,
          !unlocked && "opacity-35 blur-[0.5px]",
        )}
      >
        <svg
          viewBox="0 0 240 260"
          width="100%"
          height="100%"
          role="img"
          aria-label={
            unlocked
              ? `${species.name} · mature`
              : `${species.name} · locked until level ${species.unlockLevel}`
          }
        >
          <PlantSpeciesVisual
            skin={species.skin}
            progress={MATURE_PROGRESS}
            stage={MATURE_STAGE}
          />
        </svg>
      </div>

      {unlocked && showUnlockedCheck ? (
        <span
          className="absolute top-1 left-1 z-10 flex size-4 items-center justify-center rounded-full bg-lime-400 text-slate-950 shadow-sm ring-1 ring-lime-300/80"
          aria-hidden
        >
          <Check className="size-2.5" strokeWidth={3} />
        </span>
      ) : !unlocked ? (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/70 backdrop-blur-[2px]"
          aria-hidden
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-slate-900/90 ring-1 ring-slate-600/80">
            <Lock className="size-3 text-slate-200" strokeWidth={2.25} />
          </span>
        </div>
      ) : null}
    </>
  )

  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      {linked ? (
        <Link
          href={plantStagesHref(species)}
          className={frameClass}
          style={frameStyle}
          aria-label={ariaLabel}
        >
          {frame}
        </Link>
      ) : (
        <div className={frameClass} style={frameStyle} aria-label={ariaLabel}>
          {frame}
        </div>
      )}

      {showMeta ? (
        <>
          <p
            className={cn(
              "max-w-full truncate text-center text-[10px] font-medium tracking-wide",
              unlocked ? "text-slate-300" : "text-slate-500",
            )}
          >
            {species.name}
          </p>
          <p className="font-mono text-[9px] tabular-nums text-slate-600">
            Lv {species.unlockLevel}
          </p>
        </>
      ) : null}
    </div>
  )
}
