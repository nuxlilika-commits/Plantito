import { Leaf, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantPart, PlantStem } from "@/components/plants/animation"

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

function OrchidBloom({
  cx,
  cy,
  size,
  petal,
  lip,
  center,
}: {
  cx: number
  cy: number
  size: number
  petal: string
  lip: string
  center: string
}) {
  return (
    <g
      className="plant-flower"
      transform={`translate(${cx} ${cy}) scale(${size})`}
    >
      <PlantPart kind="flower">
        {/* Dorsal sepal */}
        <ellipse cx={0} cy={-10} rx={4} ry={9} fill={petal} />
        {/* Lateral petals */}
        <ellipse
          cx={-9}
          cy={-2}
          rx={7}
          ry={4.5}
          fill={petal}
          transform="rotate(-28 -9 -2)"
        />
        <ellipse
          cx={9}
          cy={-2}
          rx={7}
          ry={4.5}
          fill={petal}
          transform="rotate(28 9 -2)"
        />
        {/* Lateral sepals */}
        <ellipse
          cx={-7}
          cy={8}
          rx={5}
          ry={3.5}
          fill={petal}
          opacity={0.9}
          transform="rotate(-40 -7 8)"
        />
        <ellipse
          cx={7}
          cy={8}
          rx={5}
          ry={3.5}
          fill={petal}
          opacity={0.9}
          transform="rotate(40 7 8)"
        />
        {/* Labellum */}
        <path
          d="M0 2 C-6 6 -8 14 0 16 C8 14 6 6 0 2 Z"
          fill={lip}
        />
        <ellipse cx={0} cy={1} rx={3} ry={2.4} fill={center} />
      </PlantPart>
    </g>
  )
}

/** Showpiece orchid — broad leaves + magenta/white blooms. */
export function Orchid({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 46)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))

  return (
    <g className="plant-species plant-species--orchid">
      <PlantPot pot="#4c1d95" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={5 + p * 0.04}
              ry={6}
              fill="#f0abfc"
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={stemPath(p, 46)}
            stroke="#6b7280"
            strokeWidth={2.8 + p * 0.02}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 12) ? (
          <>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.28}
              lean={-1.05}
              size={0.55 + size * 0.4}
              fill="#14532d"
              vein="#052e16"
            />
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.3}
              lean={1.05}
              size={0.58 + size * 0.42}
              fill="#166534"
              vein="#14532d"
            />
          </>
        ) : null}

        {grownTo(p, 30) ? (
          <g opacity={appear(p, 30, 8)}>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.5}
              lean={-0.7}
              size={0.5 + size * 0.35}
              fill="#15803d"
              vein="#14532d"
            />
            <ellipse
              cx={128}
              cy={top + 40}
              rx={3 + size}
              ry={4 + size}
              fill="#f5d0fe"
            />
          </g>
        ) : null}

        {grownTo(p, 48) ? (
          <g opacity={appear(p, 48, 8)}>
            <OrchidBloom
              cx={126}
              cy={top + 22}
              size={0.7 + size * 0.35}
              petal="#f0abfc"
              lip="#d946ef"
              center="#fdf4ff"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <OrchidBloom
              cx={108}
              cy={top + 10}
              size={0.75 + size * 0.38}
              petal="#e879f9"
              lip="#a21caf"
              center="#fae8ff"
            />
          </g>
        ) : null}

        {grownTo(p, 78) ? (
          <g opacity={appear(p, 78, 8)}>
            <OrchidBloom
              cx={136}
              cy={top}
              size={0.8 + size * 0.4}
              petal="#fae8ff"
              lip="#c026d3"
              center="#fdf4ff"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <OrchidBloom
              cx={120}
              cy={top - 10}
              size={0.95 + size * 0.48}
              petal="#f5d0fe"
              lip="#86198f"
              center="#fff"
            />
            <PollenDots
              dots={[
                { cx: 108, cy: top - 14, fill: "#f0abfc" },
                { cx: 132, cy: top - 6, fill: "#fae8ff" },
                { cx: 120, cy: top - 22, fill: "#e879f9" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#e9d5ff" />
    </g>
  )
}
