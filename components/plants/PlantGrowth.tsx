"use client"

import { memo, useCallback, useEffect, useRef, useState } from "react"

import {
  ClaimBubblesLayer,
  type ClaimBubbleResult,
} from "@/components/plants/ClaimBubblesLayer"
import {
  PlantGrowthAnimationProvider,
  type PlantEntranceMode,
} from "@/components/plants/animation"
import { PlantSpeciesVisual } from "@/components/plants/species"
import { cn } from "cn"
import {
  type PlantSpecies,
  plantSkinCssClass,
} from "@/lib/mock/plant-species"
import {
  PLANT_GROWTH_STAGES,
  type ClaimBubble,
  visualStageFromProgress,
} from "@/lib/mock/plant"

import "./plant-growth.css"

export type { ClaimBubbleResult }

type PlantGrowthProps = {
  progress: number
  /** Fully-grown cycles — unlocks plant species. */
  level?: number
  species: PlantSpecies
  /** Pixel width, or a CSS size like `"100%"`. */
  size?: number | string
  bubbles?: ClaimBubble[]
  onClaim?: (bubbleId: string) => Promise<ClaimBubbleResult>
  showSpeciesName?: boolean
  showProgressLabel?: boolean
}

const CHASE_RATE = 9

function clampProgress(value: number) {
  return Math.max(0, Math.min(100, value))
}

/** Soft camera pull-back — changes only with the representative stage shape. */
function viewBoxFor(progress: number) {
  const t = Math.round(clampProgress(progress)) / 100
  const close = { x: 48, y: 40, w: 144, h: 220 }
  const full = { x: 20, y: 10, w: 200, h: 250 }
  const x = close.x + (full.x - close.x) * t
  const y = close.y + (full.y - close.y) * t
  const w = close.w + (full.w - close.w) * t
  const h = close.h + (full.h - close.h) * t
  return `${x} ${y} ${w} ${h}`
}

/**
 * Plant renderer + growth controller.
 * The plant only morphs between representative shapes at stage milestones.
 * Harvest bubbles live in a separate top overlay.
 */
export const PlantGrowth = memo(function PlantGrowth({
  progress,
  level = 0,
  species,
  size = 220,
  bubbles = [],
  onClaim,
  showSpeciesName = true,
  showProgressLabel = true,
}: PlantGrowthProps) {
  const propTarget = clampProgress(progress)
  const stageTarget =
    PLANT_GROWTH_STAGES[visualStageFromProgress(propTarget)].min
  const [displayProgress, setDisplayProgress] = useState(stageTarget)
  const [displayLevel, setDisplayLevel] = useState(level)
  const [entranceMode, setEntranceMode] =
    useState<PlantEntranceMode>("instant")
  const displayRef = useRef(stageTarget)
  const levelRef = useRef(level)
  const entranceModeRef = useRef<PlantEntranceMode>("instant")
  const animTargetRef = useRef(stageTarget)
  const growRafRef = useRef(0)
  const lastFrameRef = useRef(0)
  const onDoneRef = useRef<(() => void) | undefined>(undefined)
  const onClaimRef = useRef(onClaim)
  onClaimRef.current = onClaim
  const handleClaim = useCallback((bubbleId: string) => {
    return onClaimRef.current?.(bubbleId) ?? Promise.resolve({ ok: false as const })
  }, [])
  const setEntrance = useCallback((mode: PlantEntranceMode) => {
    if (entranceModeRef.current === mode) return
    entranceModeRef.current = mode
    setEntranceMode(mode)
  }, [])

  const speciesClass = plantSkinCssClass(species.skin)
  const stage = visualStageFromProgress(displayProgress)
  const viewBox = viewBoxFor(displayProgress)
  const shown = Math.round(displayProgress)

  const publishDisplay = useCallback(
    (nextProgress: number, nextLevel = levelRef.current) => {
      const next = clampProgress(nextProgress)
      displayRef.current = next
      levelRef.current = nextLevel
      setDisplayProgress(next)
      setDisplayLevel(nextLevel)
    },
    [],
  )

  const stopChase = useCallback(() => {
    if (growRafRef.current) {
      window.cancelAnimationFrame(growRafRef.current)
      growRafRef.current = 0
    }
  }, [])

  const startChase = useCallback(() => {
    if (growRafRef.current) return
    lastFrameRef.current = performance.now()

    function tick(now: number) {
      const goal = animTargetRef.current
      const cur = displayRef.current
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000)
      lastFrameRef.current = now

      // Level wrap / shrink — snap, don't ease backwards.
      if (goal < cur - 0.5) {
        setEntrance("instant")
        publishDisplay(goal)
        growRafRef.current = 0
        const done = onDoneRef.current
        onDoneRef.current = undefined
        done?.()
        return
      }

      const diff = goal - cur
      if (diff > 0.025) setEntrance("grow")
      if (Math.abs(diff) < 0.025) {
        publishDisplay(goal)
        growRafRef.current = 0
        const done = onDoneRef.current
        onDoneRef.current = undefined
        done?.()
        return
      }

      // Smooth the visual only between stage milestones.
      const next = cur + diff * (1 - Math.exp(-CHASE_RATE * dt))
      publishDisplay(next)
      growRafRef.current = window.requestAnimationFrame(tick)
    }

    growRafRef.current = window.requestAnimationFrame(tick)
  }, [publishDisplay, setEntrance])

  /** Update the visual target when gameplay crosses a stage milestone. */
  const animateToward = useCallback(
    (to: number, options?: { onDone?: () => void }) => {
      const goal = clampProgress(to)
      animTargetRef.current = goal
      if (options?.onDone) onDoneRef.current = options.onDone

      if (Math.abs(goal - displayRef.current) < 0.025) {
        publishDisplay(goal)
        options?.onDone?.()
        onDoneRef.current = undefined
        return
      }

      startChase()
    },
    [publishDisplay, startChase],
  )

  useEffect(() => {
    if (level !== levelRef.current) {
      if (level > levelRef.current && displayRef.current < 99.5) {
        animateToward(100, {
          onDone: () => {
            setEntrance("instant")
            publishDisplay(0, level)
            animateToward(stageTarget)
          },
        })
        return
      }
      levelRef.current = level
      setDisplayLevel(level)
    }

    if (Math.abs(stageTarget - animTargetRef.current) > 0.02) {
      animateToward(stageTarget)
    }
  }, [animateToward, publishDisplay, setEntrance, stageTarget, level])

  useEffect(() => {
    return () => stopChase()
  }, [stopChase])

  return (
    <div
      className="plant-growth"
      style={{
        width: size,
        height: typeof size === "string" ? "100%" : undefined,
      }}
      data-level={displayLevel}
      data-species={species.name}
      data-stage={stage}
      data-progress={shown}
    >
      <div className={cn("plant-growth-stage", speciesClass)}>
        <div className="plant-growth-visual">
          <PlantGrowthAnimationProvider entranceMode={entranceMode}>
            <svg
              viewBox={viewBox}
              width="100%"
              height="100%"
              preserveAspectRatio="xMidYMax meet"
              role="img"
              aria-label={`${species.name} · ${PLANT_GROWTH_STAGES[stage].label} stage · level ${displayLevel}`}
            >
              <g className="plant-growth-rooted">
                <PlantSpeciesVisual
                  skin={species.skin}
                  progress={displayProgress}
                  stage={stage}
                />
              </g>
            </svg>
          </PlantGrowthAnimationProvider>
        </div>
      </div>

      <ClaimBubblesLayer bubbles={bubbles} onClaim={handleClaim} />

      {showSpeciesName ? (
        <div className="plant-species-label">{species.name}</div>
      ) : null}
      {showProgressLabel ? (
        <div className="plant-progress-label text-slate-300">
          {shown}% growth
          {displayLevel > 0 ? ` · Lv ${displayLevel}` : ""}
        </div>
      ) : null}
    </div>
  )
}, arePlantGrowthPropsEqual)

function arePlantGrowthPropsEqual(
  previous: PlantGrowthProps,
  next: PlantGrowthProps,
) {
  return (
    visualStageFromProgress(previous.progress) ===
      visualStageFromProgress(next.progress) &&
    previous.level === next.level &&
    previous.species === next.species &&
    previous.size === next.size &&
    previous.bubbles === next.bubbles &&
    previous.onClaim === next.onClaim &&
    previous.showSpeciesName === next.showSpeciesName &&
    previous.showProgressLabel === next.showProgressLabel
  )
}
