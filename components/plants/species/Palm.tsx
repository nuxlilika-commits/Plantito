import { PlantPart } from "@/components/plants/animation"

import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function FanFrond({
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
  const blades = [-50, -30, -12, 8, 28, 48]
  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) rotate(${lean * 22}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        {blades.map((deg) => (
          <path
            key={deg}
            d="M0 0 C2 -10 3 -24 1 -36 C-1 -24 -2 -10 0 0 Z"
            fill={fill}
            transform={`rotate(${deg})`}
            opacity={0.88 + Math.abs(deg) / 500}
          />
        ))}
        <path
          d="M0 0 C0 -8 0.5 -18 0 -28"
          stroke="#14532d"
          strokeWidth={1.4}
          fill="none"
          strokeLinecap="round"
          opacity={0.5}
        />
      </PlantPart>
    </g>
  )
}

/** Desert fan palm — tapered trunk + radiating fronds. */
export function Palm({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const trunkH = Math.max(0, 14 + p * 0.9)
  const trunkTop = 194 - trunkH

  return (
    <g className="plant-species plant-species--palm">
      <PlantPot pot="#92400e" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse cx="120" cy="194" rx={5} ry={3.5} fill="#a16207" />
          </g>
        ) : null}

        {grownTo(p, 8) && trunkH > 4 ? (
          <g className="plant-stem">
            <PlantPart kind="stem">
              <path
                d={`M114 194
                   L116 ${trunkTop + 8}
                   L120 ${trunkTop}
                   L124 ${trunkTop + 8}
                   L126 194 Z`}
                fill="#a16207"
              />
              <path
                d={`M117 190 L119 ${trunkTop + 10}`}
                stroke="#fef3c7"
                strokeWidth={2}
                opacity={0.25}
                strokeLinecap="round"
              />
              {[0.25, 0.45, 0.65, 0.82].map((t) => {
                const y = 194 - trunkH * t
                const w = 10 - t * 3
                return (
                  <rect
                    key={t}
                    x={120 - w / 2}
                    y={y - 1.2}
                    width={w}
                    height={2.2}
                    rx={1}
                    fill="#78350f"
                    opacity={0.55}
                  />
                )
              })}
            </PlantPart>
          </g>
        ) : null}

        {grownTo(p, 28) ? (
          <g opacity={appear(p, 28, 8)}>
            <FanFrond
              cx={120}
              cy={trunkTop + 2}
              lean={-0.2}
              size={0.4 + size * 0.28}
              fill="#166534"
            />
          </g>
        ) : null}

        {grownTo(p, 42) ? (
          <g opacity={appear(p, 42, 8)}>
            <FanFrond
              cx={112}
              cy={trunkTop + 4}
              lean={-1}
              size={0.45 + size * 0.3}
              fill="#15803d"
            />
            <FanFrond
              cx={128}
              cy={trunkTop + 4}
              lean={1}
              size={0.45 + size * 0.3}
              fill="#16a34a"
            />
          </g>
        ) : null}

        {grownTo(p, 58) ? (
          <g opacity={appear(p, 58, 8)}>
            <FanFrond
              cx={120}
              cy={trunkTop - 4}
              lean={0.15}
              size={0.55 + size * 0.35}
              fill="#22c55e"
            />
          </g>
        ) : null}

        {grownTo(p, 74) ? (
          <g opacity={appear(p, 74, 8)}>
            <FanFrond
              cx={106}
              cy={trunkTop}
              lean={-1.2}
              size={0.5 + size * 0.32}
              fill="#14532d"
            />
            <FanFrond
              cx={134}
              cy={trunkTop}
              lean={1.15}
              size={0.5 + size * 0.32}
              fill="#166534"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <FanFrond
              cx={120}
              cy={trunkTop - 10}
              lean={-0.1}
              size={0.68 + size * 0.4}
              fill="#4ade80"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#fbbf24" />
    </g>
  )
}
