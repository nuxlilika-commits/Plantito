import { PlantPart } from "@/components/plants/animation"

import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function CloudPad({
  cx,
  cy,
  size,
  fill,
  edge,
}: {
  cx: number
  cy: number
  size: number
  fill: string
  edge: string
}) {
  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={-0.4}>
        <ellipse cx={-8} cy={2} rx={10} ry={7} fill={fill} />
        <ellipse cx={8} cy={1} rx={11} ry={7.5} fill={fill} />
        <ellipse cx={0} cy={-5} rx={12} ry={8} fill={fill} />
        <ellipse
          cx={-3}
          cy={-7}
          rx={4}
          ry={3}
          fill="rgba(255,255,255,0.18)"
        />
        <ellipse
          cx={0}
          cy={-5}
          rx={12}
          ry={8}
          fill="none"
          stroke={edge}
          strokeWidth={1.1}
          opacity={0.45}
        />
      </PlantPart>
    </g>
  )
}

/** Miniature twisted bonsai — gnarled trunk + cloud foliage pads. */
export function Bonsai({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const trunkH = Math.max(0, 18 + p * 0.72)
  const trunkTop = 194 - trunkH

  return (
    <g className="plant-species plant-species--bonsai">
      <PlantPot pot="#57534e" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse cx="120" cy="194" rx={5 + p * 0.03} ry={3.5} fill="#78716c" />
          </g>
        ) : null}

        {grownTo(p, 8) && trunkH > 4 ? (
          <g className="plant-stem">
            <PlantPart kind="stem">
              <path
                d={`M118 194
                   C116 ${194 - trunkH * 0.28} 126 ${194 - trunkH * 0.45} 114 ${194 - trunkH * 0.62}
                   C108 ${194 - trunkH * 0.78} 122 ${trunkTop + 6} 120 ${trunkTop}`}
                stroke="#78716c"
                strokeWidth={7}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={`M119 192
                   C117 ${194 - trunkH * 0.3} 124 ${194 - trunkH * 0.48} 116 ${194 - trunkH * 0.64}
                   C112 ${194 - trunkH * 0.78} 121 ${trunkTop + 8} 120 ${trunkTop + 2}`}
                stroke="#a8a29e"
                strokeWidth={2.2}
                fill="none"
                strokeLinecap="round"
                opacity={0.45}
              />
            </PlantPart>
          </g>
        ) : null}

        {grownTo(p, 22) ? (
          <g opacity={appear(p, 22, 8)}>
            <CloudPad
              cx={112}
              cy={trunkTop + 10}
              size={0.42 + size * 0.28}
              fill="#166534"
              edge="#052e16"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <CloudPad
              cx={128}
              cy={trunkTop + 4}
              size={0.48 + size * 0.32}
              fill="#15803d"
              edge="#14532d"
            />
          </g>
        ) : null}

        {grownTo(p, 55) ? (
          <g opacity={appear(p, 55, 8)}>
            <CloudPad
              cx={118}
              cy={trunkTop - 6}
              size={0.55 + size * 0.35}
              fill="#16a34a"
              edge="#166534"
            />
            <CloudPad
              cx={104}
              cy={trunkTop + 2}
              size={0.4 + size * 0.28}
              fill="#4ade80"
              edge="#15803d"
            />
          </g>
        ) : null}

        {grownTo(p, 72) ? (
          <g opacity={appear(p, 72, 8)}>
            <CloudPad
              cx={132}
              cy={trunkTop - 10}
              size={0.5 + size * 0.34}
              fill="#22c55e"
              edge="#166534"
            />
          </g>
        ) : null}

        {grownTo(p, 88) ? (
          <g opacity={appear(p, 88, 6)}>
            <CloudPad
              cx={120}
              cy={trunkTop - 18}
              size={0.62 + size * 0.4}
              fill="#86efac"
              edge="#16a34a"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#86efac" />
    </g>
  )
}
