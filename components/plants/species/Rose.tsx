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

function RoseBloom({
  cx,
  cy,
  size,
  outer,
  mid,
  center,
}: {
  cx: number
  cy: number
  size: number
  outer: string
  mid: string
  center: string
}) {
  return (
    <g
      className="plant-flower"
      transform={`translate(${cx} ${cy}) scale(${size})`}
    >
      <PlantPart kind="flower">
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx={0}
            cy={-9}
            rx={5.5}
            ry={9}
            fill={outer}
            transform={`rotate(${deg})`}
            opacity={0.92}
          />
        ))}
        {[30, 90, 150, 210, 270, 330].map((deg) => (
          <ellipse
            key={`m-${deg}`}
            cx={0}
            cy={-6}
            rx={4}
            ry={6.5}
            fill={mid}
            transform={`rotate(${deg})`}
          />
        ))}
        <circle cx={0} cy={0} r={4.2} fill={center} />
        <circle cx={-1} cy={-1.2} r={1.4} fill="rgba(255,255,255,0.35)" />
      </PlantPart>
    </g>
  )
}

function RoseLeaf({
  cx,
  cy,
  lean,
  size,
}: {
  cx: number
  cy: number
  lean: number
  size: number
}) {
  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) rotate(${lean * 42}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        <path
          d="M0 0 C4 -6 8 -14 0 -22 C-8 -14 -4 -6 0 0 Z"
          fill="#15803d"
        />
        <path
          d="M0 -2 C0 -8 0.5 -14 0 -18"
          stroke="#14532d"
          strokeWidth={1.2}
          fill="none"
          strokeLinecap="round"
        />
      </PlantPart>
    </g>
  )
}

/** Classic garden rose — thorny stem, serrated leaves, layered red bloom. */
export function Rose({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 52)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 9, 8))

  return (
    <g className="plant-species plant-species--rose">
      <PlantPot pot="#7f1d1d" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse cx="120" cy="194" rx={4.5} ry={3.5} fill="#b91c1c" />
          </g>
        ) : null}

        {grownTo(p, 8) ? (
          <>
            <PlantStem
              d={stemPath(p, 52)}
              stroke="#365314"
              strokeWidth={3.4}
              strokeLinecap="round"
            />
            {grownTo(p, 28) ? (
              <>
                <path
                  d={`M120 ${(194 + top) / 2} L112 ${(194 + top) / 2 - 4}`}
                  stroke="#4d7c0f"
                  strokeWidth={1.6}
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d={`M120 ${(194 + top) / 2 + 16} L128 ${(194 + top) / 2 + 12}`}
                  stroke="#4d7c0f"
                  strokeWidth={1.6}
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            ) : null}
          </>
        ) : null}

        {grownTo(p, 20) ? (
          <g opacity={appear(p, 20, 8)}>
            <RoseLeaf
              cx={112}
              cy={(194 + top) / 2 + 8}
              lean={-1}
              size={0.55 + size * 0.3}
            />
          </g>
        ) : null}

        {grownTo(p, 34) ? (
          <g opacity={appear(p, 34, 8)}>
            <RoseLeaf
              cx={128}
              cy={(194 + top) / 2 - 2}
              lean={1}
              size={0.58 + size * 0.32}
            />
          </g>
        ) : null}

        {grownTo(p, 48) ? (
          <g opacity={appear(p, 48, 8)}>
            <RoseLeaf
              cx={110}
              cy={top + 18}
              lean={-1.1}
              size={0.5 + size * 0.28}
            />
            <RoseLeaf
              cx={130}
              cy={top + 16}
              lean={1.05}
              size={0.52 + size * 0.3}
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <ellipse cx={120} cy={top + 4} rx={5} ry={4} fill="#9f1239" />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <RoseBloom
              cx={120}
              cy={top - 2}
              size={0.55 + size * 0.4}
              outer="#be123c"
              mid="#e11d48"
              center="#fecdd3"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <RoseBloom
              cx={120}
              cy={top - 4}
              size={0.72 + size * 0.45}
              outer="#9f1239"
              mid="#f43f5e"
              center="#fff1f2"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#fb7185" />
    </g>
  )
}
