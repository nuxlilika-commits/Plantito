import { PlantPart } from "@/components/plants/animation"

import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function Cane({
  x,
  height,
  width,
  fill,
  node,
}: {
  x: number
  height: number
  width: number
  fill: string
  node: string
}) {
  const top = 194 - height
  const segments = Math.max(2, Math.min(6, Math.floor(height / 18)))
  return (
    <g className="plant-stem">
      <PlantPart kind="stem">
        <rect
          x={x - width / 2}
          y={top}
          width={width}
          height={height}
          rx={width * 0.35}
          fill={fill}
        />
        <rect
          x={x - width * 0.18}
          y={top + 3}
          width={width * 0.22}
          height={Math.max(4, height - 8)}
          rx={2}
          fill="#ecfccb"
          opacity={0.28}
        />
        {Array.from({ length: segments }, (_, i) => {
          const y = top + ((i + 1) / (segments + 1)) * height
          return (
            <rect
              key={i}
              x={x - width / 2 - 0.5}
              y={y - 1.2}
              width={width + 1}
              height={2.4}
              rx={1}
              fill={node}
              opacity={0.85}
            />
          )
        })}
      </PlantPart>
    </g>
  )
}

function BambooLeaf({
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
      transform={`translate(${cx} ${cy}) rotate(${lean * 42}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        <path
          d="M0 0
             C4 -4 14 -8 22 -6
             C16 -14 8 -20 0 -22
             C-2 -12 -1 -5 0 0 Z"
          fill={fill}
        />
      </PlantPart>
    </g>
  )
}

/** Segmented bamboo canes — vertical grove silhouette, lime nodes. */
export function Bamboo({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const hMain = Math.max(0, p * 1.15)
  const hLeft = Math.max(0, (p - 8) * 0.95)
  const hRight = Math.max(0, (p - 14) * 1.05)

  return (
    <g className="plant-species plant-species--bamboo">
      <PlantPot pot="#57534e" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse cx="120" cy="194" rx={4} ry={6} fill="#a3e635" />
          </g>
        ) : null}

        {grownTo(p, 6) && hMain > 4 ? (
          <Cane
            x={120}
            height={hMain}
            width={9 + p * 0.03}
            fill="#65a30d"
            node="#3f6212"
          />
        ) : null}

        {grownTo(p, 18) && hLeft > 4 ? (
          <g opacity={appear(p, 18, 8)}>
            <Cane
              x={104}
              height={hLeft}
              width={7 + p * 0.02}
              fill="#84cc16"
              node="#4d7c0f"
            />
          </g>
        ) : null}

        {grownTo(p, 30) && hRight > 4 ? (
          <g opacity={appear(p, 30, 8)}>
            <Cane
              x={136}
              height={hRight}
              width={7.5 + p * 0.025}
              fill="#4d7c0f"
              node="#365314"
            />
          </g>
        ) : null}

        {grownTo(p, 42) ? (
          <g opacity={appear(p, 42, 8)}>
            <BambooLeaf
              cx={120}
              cy={194 - hMain + 18}
              lean={-1}
              size={0.55 + size * 0.4}
              fill="#bef264"
            />
            <BambooLeaf
              cx={120}
              cy={194 - hMain + 28}
              lean={1}
              size={0.5 + size * 0.35}
              fill="#a3e635"
            />
          </g>
        ) : null}

        {grownTo(p, 58) ? (
          <g opacity={appear(p, 58, 8)}>
            <BambooLeaf
              cx={104}
              cy={194 - hLeft + 14}
              lean={-1.1}
              size={0.48 + size * 0.35}
              fill="#d9f99d"
            />
            <BambooLeaf
              cx={136}
              cy={194 - hRight + 16}
              lean={1.15}
              size={0.5 + size * 0.38}
              fill="#bef264"
            />
          </g>
        ) : null}

        {grownTo(p, 78) ? (
          <g opacity={appear(p, 78, 8)}>
            <BambooLeaf
              cx={120}
              cy={194 - hMain + 6}
              lean={-0.7}
              size={0.62 + size * 0.45}
              fill="#ecfccb"
            />
            <BambooLeaf
              cx={120}
              cy={194 - hMain + 10}
              lean={0.85}
              size={0.58 + size * 0.42}
              fill="#a3e635"
            />
            <BambooLeaf
              cx={136}
              cy={194 - hRight + 8}
              lean={1.2}
              size={0.55 + size * 0.4}
              fill="#84cc16"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#d9f99d" />
    </g>
  )
}
