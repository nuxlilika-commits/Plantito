import { FlowerBud, Leaf, PollenDots } from "./Decor"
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

function Spike({
  cx,
  cy,
  size,
  petal,
  tip,
}: {
  cx: number
  cy: number
  size: number
  petal: string
  tip: string
}) {
  const buds = 6
  return (
    <g transform={`translate(${cx} ${cy}) scale(${size})`}>
      {Array.from({ length: buds }, (_, i) => {
        const y = -i * 5.2
        const wobble = (i % 2 === 0 ? -1 : 1) * (1.6 + i * 0.15)
        return (
          <ellipse
            key={i}
            cx={wobble}
            cy={y}
            rx={3.2 - i * 0.15}
            ry={2.4}
            fill={i % 2 === 0 ? petal : tip}
          />
        )
      })}
      <ellipse cx={0} cy={-buds * 5.2 - 1} rx={2.2} ry={2.8} fill={tip} />
    </g>
  )
}

/** Tall purple spikes — narrow silver-green leaves. */
export function Lavender({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 42)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))

  return (
    <g className="plant-species plant-species--lavender">
      <PlantPot pot="#6b5b7a" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={4 + p * 0.03}
              ry={5}
              fill="#a78bfa"
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={stemPath(p, 42)}
            stroke="#7c6f64"
            strokeWidth={2.4 + p * 0.02}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 12) ? (
          <>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.32}
              lean={-1}
              size={0.35 + size * 0.28}
              fill="#a8a29e"
              vein="#57534e"
            />
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.32}
              lean={1}
              size={0.36 + size * 0.28}
              fill="#d6d3d1"
              vein="#78716c"
            />
          </>
        ) : null}

        {grownTo(p, 28) ? (
          <g opacity={appear(p, 28, 8)}>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.55}
              lean={-0.9}
              size={0.32 + size * 0.25}
              fill="#a8a29e"
              vein="#57534e"
            />
            <FlowerBud
              cx={126}
              cy={top + 36}
              size={2.2 + size * 1.4}
              petal="#c4b5fd"
              tip="#8b5cf6"
              attach={{ x: 120, y: top + 48 }}
              stemColor="#7c6f64"
            />
          </g>
        ) : null}

        {grownTo(p, 45) ? (
          <g opacity={appear(p, 45, 8)}>
            <Spike
              cx={120}
              cy={top + 18}
              size={0.85 + size * 0.35}
              petal="#a78bfa"
              tip="#7c3aed"
            />
          </g>
        ) : null}

        {grownTo(p, 60) ? (
          <g opacity={appear(p, 60, 8)}>
            <PlantStem
              d={`M112 194 Q108 ${top + 40} 106 ${top + 10}`}
              stroke="#78716c"
              strokeWidth={1.8}
              strokeLinecap="round"
              opacity={0.85}
            />
            <Spike
              cx={106}
              cy={top + 8}
              size={0.7 + size * 0.3}
              petal="#c4b5fd"
              tip="#8b5cf6"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <PlantStem
              d={`M128 194 Q132 ${top + 36} 134 ${top + 6}`}
              stroke="#78716c"
              strokeWidth={1.8}
              strokeLinecap="round"
              opacity={0.85}
            />
            <Spike
              cx={134}
              cy={top + 4}
              size={0.72 + size * 0.32}
              petal="#ddd6fe"
              tip="#a78bfa"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <Spike
              cx={120}
              cy={top - 4}
              size={1 + size * 0.45}
              petal="#8b5cf6"
              tip="#6d28d9"
            />
            <PollenDots
              dots={[
                { cx: 108, cy: top - 8, fill: "#e9d5ff" },
                { cx: 132, cy: top - 2, fill: "#c4b5fd" },
                { cx: 120, cy: top - 18, fill: "#f5f3ff" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#ddd6fe" />
    </g>
  )
}
