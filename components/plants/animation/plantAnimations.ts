import type { Easing } from "motion/react"

/** Reusable entrance configs for SVG plant parts (seconds). */
export type PlantPartKind = "stem" | "leaf" | "branch" | "flower" | "fruit" | "pop"

export const PLANT_EASE_OUT: Easing = [0.16, 1, 0.3, 1]
/** Soft botanical ease — opens quickly then settles. */
export const PLANT_EASE_GROW: Easing = [0.22, 1, 0.36, 1]

/**
 * Unfurl from the attachment point (local 0,0).
 * scaleY-heavy = lengthens from the stem; scaleX = opens the blade/bloom.
 * Keep rotate small so parts don't look like they spawn sideways.
 */
export const PART_ENTRANCE: Record<
  PlantPartKind,
  {
    duration: number
    delay: number
    from: {
      scaleX: number
      scaleY: number
      opacity: number
      /** Fold toward the stem; settles to 0. */
      rotate: number
    }
  }
> = {
  stem: {
    duration: 0.25,
    delay: 0,
    from: { scaleX: 1, scaleY: 1, opacity: 0.55, rotate: 0 },
  },
  leaf: {
    duration: 0.62,
    delay: 0,
    from: { scaleX: 0.28, scaleY: 0.06, opacity: 0.2, rotate: 14 },
  },
  branch: {
    duration: 0.55,
    delay: 0,
    from: { scaleX: 0.35, scaleY: 0.1, opacity: 0.25, rotate: 8 },
  },
  flower: {
    duration: 0.7,
    delay: 0.02,
    from: { scaleX: 0.12, scaleY: 0.12, opacity: 0.25, rotate: 0 },
  },
  fruit: {
    duration: 0.55,
    delay: 0.02,
    from: { scaleX: 0.2, scaleY: 0.2, opacity: 0.3, rotate: 0 },
  },
  pop: {
    duration: 0.35,
    delay: 0,
    from: { scaleX: 0.55, scaleY: 0.55, opacity: 0.2, rotate: 0 },
  },
}


