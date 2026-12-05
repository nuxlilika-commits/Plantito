import { PlantPart, PlantStem } from "@/components/plants/animation"

import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import {
  appear,
  grownTo,
  partSize,
  pct,
  stemPath,
  stemTopY,
} from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function BroadLeaf({
  cx,
  cy,
  lean,
  size,
  fill,
}: {
  cx: number
  cy: number
  lean: number
  size: number
  fill: string
}) {
  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) rotate(${lean * 36}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        <path
          d="M0 0 C10 -8 18 -28 2 -48 C-8 -30 -10 -10 0 0 Z"
          fill={fill}
        />
        <path
          d="M0 -2 C1 -14 1.5 -28 0.5 -42"
          stroke="#14532d"
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
          opacity={0.55}
        />
      </PlantPart>
    </g>
  )
}

function Spathe({
  cx,
  cy,
  size,
}: {
  cx: number
  cy: number
  size: number
}) {
  return (
    <g
      className="plant-flower"
      transform={`translate(${cx} ${cy}) scale(${size})`}
    >
      <PlantPart kind="flower">
        <path
          d="M0 8 C-12 4 -14 -10 -2 -22 C4 -16 8 -6 4 6 Z"
          fill="#f8fafc"
        />
        <path
          d="M0 8 C12 4 14 -10 2 -22 C-2 -16 -4 -4 0 6 Z"
          fill="#e2e8f0"
        />
        <ellipse cx={1} cy={-2} rx={3.2} ry={12} fill="#fbbf24" />
        <ellipse cx={1} cy={-8} rx={1.6} ry={3} fill="#fde68a" />
      </PlantPart>
    </g>
  )
}

/** Peace lily — glossy broad leaves + white spathe bloom. */
export function Lily({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 58)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))

  return (
    <g className="plant-species plant-species--lily">
      <PlantPot pot="#334155" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse cx="120" cy="194" rx={5} ry={3.5} fill="#166534" />
          </g>
        ) : null}

        {grownTo(p, 10) ? (
          <g opacity={appear(p, 10, 8)}>
            <BroadLeaf
              cx={112}
              cy={188}
              lean={-1}
              size={0.42 + size * 0.28}
              fill="#166534"
            />
          </g>
        ) : null}

        {grownTo(p, 24) ? (
          <g opacity={appear(p, 24, 8)}>
            <BroadLeaf
              cx={130}
              cy={186}
              lean={1}
              size={0.48 + size * 0.3}
              fill="#15803d"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <BroadLeaf
              cx={108}
              cy={176}
              lean={-1.15}
              size={0.55 + size * 0.35}
              fill="#14532d"
            />
            <BroadLeaf
              cx={134}
              cy={174}
              lean={1.1}
              size={0.52 + size * 0.34}
              fill="#16a34a"
            />
          </g>
        ) : null}

        {grownTo(p, 52) ? (
          <PlantStem
            d={stemPath(p, 58)}
            stroke="#365314"
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <BroadLeaf
              cx={118}
              cy={top + 28}
              lean={-0.35}
              size={0.6 + size * 0.38}
              fill="#166534"
            />
          </g>
        ) : null}

        {grownTo(p, 74) ? (
          <g opacity={appear(p, 74, 8)}>
            <Spathe cx={120} cy={top + 2} size={0.55 + size * 0.35} />
          </g>
        ) : null}

        {grownTo(p, 88) ? (
          <g opacity={appear(p, 88, 6)}>
            <Spathe cx={120} cy={top - 2} size={0.72 + size * 0.42} />
            <BroadLeaf
              cx={102}
              cy={top + 36}
              lean={-1.2}
              size={0.5 + size * 0.32}
              fill="#22c55e"
            />
            <BroadLeaf
              cx={138}
              cy={top + 34}
              lean={1.15}
              size={0.5 + size * 0.32}
              fill="#15803d"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#f8fafc" />
    </g>
  )
}
