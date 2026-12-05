"use client"

import { animate } from "motion/react"
import { useEffect, useRef, type ReactNode } from "react"

import { usePlantGrowthAnimation } from "./PlantGrowthAnimationContext"
import {
  PART_ENTRANCE,
  PLANT_EASE_GROW,
  type PlantPartKind,
} from "./plantAnimations"

type PlantPartProps = {
  kind?: PlantPartKind
  className?: string
  children: ReactNode
  /**
   * Lean hint: folds the bud toward the stem, then opens outward.
   * Negative = left lean, positive = right.
   */
  lean?: number
}

function unfurlTransform(
  scaleX: number,
  scaleY: number,
  rotate: number,
) {
  return `rotate(${rotate.toFixed(2)}) scale(${scaleX.toFixed(4)} ${scaleY.toFixed(4)})`
}

/**
 * Unfurls a plant part from its attachment point (local 0,0).
 * Lengthens along the stem (scaleY) then opens (scaleX) — not a mid-air spawn.
 */
export function PlantPart({
  kind = "leaf",
  className,
  children,
  lean = 0,
}: PlantPartProps) {
  const ctx = usePlantGrowthAnimation()
  const cfg = PART_ENTRANCE[kind]
  const playEntrance = Boolean(
    ctx && !ctx.reducedMotion && ctx.entrance === "grow",
  )
  const nodeRef = useRef<SVGGElement>(null)

  // Fold toward the stem first, then open into the leaf's lean.
  const fold =
    cfg.from.rotate * (lean === 0 ? 1 : -Math.sign(lean) || -1)

  useEffect(() => {
    const el = nodeRef.current
    if (!el || !playEntrance) return

    el.setAttribute("opacity", String(cfg.from.opacity))
    el.setAttribute(
      "transform",
      unfurlTransform(cfg.from.scaleX, cfg.from.scaleY, fold),
    )

    const controls = animate(0, 1, {
      duration: cfg.duration,
      delay: cfg.delay,
      ease: PLANT_EASE_GROW,
      onUpdate: (t) => {
        // Length first, then width — reads as a bud opening.
        const ty = Math.min(1, t / 0.72)
        const tx = Math.max(0, (t - 0.18) / 0.82)
        const scaleY =
          cfg.from.scaleY + (1 - cfg.from.scaleY) * ty
        const scaleX =
          cfg.from.scaleX + (1 - cfg.from.scaleX) * tx
        const opacity =
          cfg.from.opacity +
          (1 - cfg.from.opacity) * Math.min(1, t / 0.55)
        const rotate = fold * (1 - t)
        el.setAttribute("opacity", opacity.toFixed(3))
        el.setAttribute("transform", unfurlTransform(scaleX, scaleY, rotate))
      },
      onComplete: () => {
        el.setAttribute("opacity", "1")
        el.setAttribute("transform", unfurlTransform(1, 1, 0))
      },
    })

    return () => controls.stop()
  }, [cfg, fold, playEntrance])

  return (
    <g
      ref={nodeRef}
      className={className}
      opacity={playEntrance ? cfg.from.opacity : 1}
      transform={
        playEntrance
          ? unfurlTransform(cfg.from.scaleX, cfg.from.scaleY, fold)
          : undefined
      }
    >
      <g>{children}</g>
    </g>
  )
}
