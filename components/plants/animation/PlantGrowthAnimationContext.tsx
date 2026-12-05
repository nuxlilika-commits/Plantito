"use client"

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react"

export type PlantEntranceMode = "instant" | "grow"

export type PlantGrowthAnimationValue = {
  /** Newly mounted parts should play entrance when `"grow"`. */
  entrance: PlantEntranceMode
  reducedMotion: boolean
}

const PlantGrowthAnimationContext =
  createContext<PlantGrowthAnimationValue | null>(null)

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION_QUERY)
  mq.addEventListener("change", onChange)
  return () => mq.removeEventListener("change", onChange)
}

function getReducedMotionSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

function getReducedMotionServerSnapshot() {
  return false
}

/** Native preference check — avoids Motion's reduced-motion console warning. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  )
}

/** Provides stage-entry animation policy to newly unlocked SVG parts. */
export function PlantGrowthAnimationProvider({
  entranceMode,
  children,
}: {
  entranceMode: PlantEntranceMode
  children: ReactNode
}) {
  const reducedMotion = usePrefersReducedMotion()

  const value = useMemo<PlantGrowthAnimationValue>(
    () => ({
      entrance: reducedMotion ? "instant" : entranceMode,
      reducedMotion,
    }),
    [entranceMode, reducedMotion],
  )

  return (
    <PlantGrowthAnimationContext.Provider value={value}>
      {children}
    </PlantGrowthAnimationContext.Provider>
  )
}

export function usePlantGrowthAnimation() {
  return useContext(PlantGrowthAnimationContext)
}
