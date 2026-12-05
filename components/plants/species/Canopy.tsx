import { useId, type ReactNode } from "react"

import { pct } from "./growth"

/**
 * Clips foliage at the soil line so stems never paint the pot face.
 * Parts animate individually — no whole-canopy scale morph.
 */
export function Canopy({
  progress,
  children,
}: {
  progress: number
  children: ReactNode
}) {
  const p = pct(progress)
  const clipId = useId().replace(/:/g, "")
  return (
    <g className="plant-canopy" data-growth={p}>
      <defs>
        <clipPath id={`canopy-soil-${clipId}`}>
          <rect x="40" y="0" width="160" height="196" />
        </clipPath>
      </defs>
      <g clipPath={`url(#canopy-soil-${clipId})`}>{children}</g>
    </g>
  )
}
