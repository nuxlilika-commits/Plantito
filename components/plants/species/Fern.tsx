import { PlantPart, PlantStem } from "@/components/plants/animation"

import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct, stemPath, stemTopY } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function Frond({
  cx,
  cy,
  lean,
  size,
  fill,
  vein,
}: {
  cx: number
  cy: number
  lean: number
  size: number
  fill: string
  vein: string
}) {
  const leaflets = 5
  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) rotate(${lean * 38}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        <path
          d="M0 0 C1 -18 2 -36 0 -54"
          stroke={vein}
          strokeWidth={2.2}
          fill="none"
          strokeLinecap="round"
        />
        {Array.from({ length: leaflets }, (_, i) => {
          const t = (i + 1) / (leaflets + 0.4)
          const y = -54 * t
          const side = i % 2 === 0 ? -1 : 1
          const reach = 10 + (1 - t) * 8
          return (
            <path
              key={i}
              d={`M0 ${y}
                 C${side * 4} ${y - 2} ${side * reach} ${y - 6} ${side * (reach + 2)} ${y - 1}
                 Q${side * reach} ${y + 4} 0 ${y + 2} Z`}
              fill={fill}
              opacity={0.85 + t * 0.15}
            />
          )
        })}
      </PlantPart>
    </g>
  )
}

/** Feathery shade fern — layered fronds, forest greens, no flowers. */
export function Fern({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 58)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 9, 8))

  return (
    <g className="plant-species plant-species--fern">
      <PlantPot pot="#3f4f3a" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse cx="120" cy="194" rx={5 + p * 0.04} ry={4} fill="#4d7c0f" />
            <path
              d="M120 194 Q126 188 130 182"
              stroke="#65a30d"
              strokeWidth={1.6}
              fill="none"
              strokeLinecap="round"
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={stemPath(p, 58)}
            stroke="#3f6212"
            strokeWidth={2.6 + p * 0.02}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 12) ? (
          <Frond
            cx={120}
            cy={194 - (194 - top) * 0.35}
            lean={-1}
            size={0.42 + size * 0.35}
            fill="#4d7c0f"
            vein="#14532d"
          />
        ) : null}

        {grownTo(p, 28) ? (
          <g opacity={appear(p, 28, 8)}>
            <Frond
              cx={120}
              cy={194 - (194 - top) * 0.55}
              lean={1}
              size={0.48 + size * 0.4}
              fill="#65a30d"
              vein="#166534"
            />
          </g>
        ) : null}

        {grownTo(p, 45) ? (
          <g opacity={appear(p, 45, 8)}>
            <Frond
              cx={120}
              cy={top + 28}
              lean={-0.75}
              size={0.55 + size * 0.42}
              fill="#3f6212"
              vein="#14532d"
            />
            <Frond
              cx={120}
              cy={top + 24}
              lean={0.85}
              size={0.52 + size * 0.4}
              fill="#84cc16"
              vein="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 65) ? (
          <g opacity={appear(p, 65, 8)}>
            <Frond
              cx={120}
              cy={top + 8}
              lean={-1.15}
              size={0.6 + size * 0.45}
              fill="#4d7c0f"
              vein="#14532d"
            />
            <Frond
              cx={120}
              cy={top + 6}
              lean={1.1}
              size={0.62 + size * 0.45}
              fill="#65a30d"
              vein="#166534"
            />
          </g>
        ) : null}

        {grownTo(p, 85) ? (
          <g opacity={appear(p, 85, 6)}>
            <Frond
              cx={120}
              cy={top - 2}
              lean={-0.35}
              size={0.7 + size * 0.5}
              fill="#3f6212"
              vein="#052e16"
            />
            <Frond
              cx={120}
              cy={top}
              lean={0.4}
              size={0.68 + size * 0.48}
              fill="#86efac"
              vein="#166534"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#86efac" />
    </g>
  )
}
