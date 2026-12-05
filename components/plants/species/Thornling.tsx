import { FlowerBud, Leaf, PetalBloom, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantStem } from "@/components/plants/animation"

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

/** Darker stem with thorns and rose blooms — 100 progress frames. */
export function Thornling({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 52)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const midY = 194 - (194 - top) * 0.45

  return (
    <g className="plant-species plant-species--thornling">
      <PlantPot pot="#3f5d3a" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="185"
              rx={5 + p * 0.04}
              ry={7 + p * 0.05}
              fill="#4ade80"
              transform={`rotate(${20 - p * 0.1} 120 185)`}
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={stemPath(p, 52)}
            stroke="#166534"
            strokeWidth={4 + p * 0.04}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 25) ? (
          <g className="plant-thorns" opacity={appear(p, 25, 8)}>
            <path
              d={`M116 ${midY + 10} L${106 - p * 0.04} ${midY + 4} L116 ${midY + 6} Z`}
              fill="#14532d"
            />
            <path
              d={`M124 ${midY - 8} L${134 + p * 0.04} ${midY - 14} L124 ${midY - 10} Z`}
              fill="#14532d"
            />
            {grownTo(p, 75) ? (
              <>
                <path
                  d={`M116 ${top + 30} L105 ${top + 22} L116 ${top + 26} Z`}
                  fill="#052e16"
                />
                <path
                  d={`M124 ${top + 14} L135 ${top + 6} L124 ${top + 10} Z`}
                  fill="#052e16"
                />
              </>
            ) : null}
          </g>
        ) : null}

        {grownTo(p, 10) ? (
          <Leaf
            cx={120}
            cy={midY}
            lean={-1}
            size={0.48 + size * 0.42}
            fill="#22c55e"
            vein="#14532d"
          />
        ) : null}

        {grownTo(p, 25) ? (
          <g opacity={appear(p, 25, 8)}>
            <FlowerBud
              cx={140}
              cy={midY - 10}
              size={3.2 + size * 2.2}
              petal="#fb7185"
              tip="#be123c"
              attach={{ x: 124, y: midY + 4 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <Leaf
              cx={120}
              cy={midY - 8}
              lean={1}
              size={0.42 + size * 0.38}
              fill="#4ade80"
              vein="#14532d"
            />
            <path
              d={`M118 ${midY + 18} L108 ${midY + 12} L118 ${midY + 14} Z`}
              fill="#14532d"
              opacity={0.9}
            />
            <FlowerBud
              cx={104}
              cy={midY + 2}
              size={2.6 + size * 1.8}
              petal="#fda4af"
              tip="#e11d48"
              attach={{ x: 116, y: midY + 14 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <Leaf
              cx={120}
              cy={top + 28}
              lean={1.05}
              size={0.55 + size * 0.48}
              fill="#4ade80"
              vein="#166534"
            />
            <Leaf
              cx={120}
              cy={top + 28}
              lean={-1.05}
              size={0.52 + size * 0.48}
              fill="#16a34a"
              vein="#14532d"
            />
            <PetalBloom
              cx={94}
              cy={top + 10}
              size={4 + size * 2.8}
              petals={6}
              petal="#e11d48"
              alt="#fb7185"
              center="#ffe4e6"
              attach={{ x: 116, y: top + 28 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <path
              d={`M122 ${top + 40} L132 ${top + 32} L122 ${top + 36} Z`}
              fill="#052e16"
            />
            <FlowerBud
              cx={136}
              cy={top + 22}
              size={2.8 + size * 2}
              petal="#fb7185"
              tip="#be123c"
              attach={{ x: 124, y: top + 34 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <PetalBloom
              cx={148}
              cy={top + 2}
              size={4.2 + size * 3}
              petals={6}
              petal="#f43f5e"
              alt="#fda4af"
              center="#fff1f2"
              attach={{ x: 124, y: top + 20 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <PetalBloom
              cx={120}
              cy={top - 8}
              size={5 + size * 3.4}
              petals={6}
              petal="#be123c"
              alt="#fb7185"
              center="#fecdd3"
              attach={{ x: 120, y: top + 12 }}
              stemColor="#3f6212"
            />
            <PollenDots
              dots={[
                { cx: 108, cy: top, fill: "#fecdd3" },
                { cx: 134, cy: top - 4, fill: "#fda4af" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#86efac" />
    </g>
  )
}
