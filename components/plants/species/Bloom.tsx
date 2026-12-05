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

/** Soft flowering green with pink blossoms — 100 progress frames. */
export function Bloom({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 48)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))

  return (
    <g className="plant-species plant-species--bloom">
      <PlantPot pot="#55634a" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="185"
              rx={5 + p * 0.04}
              ry={7 + p * 0.05}
              fill="#a3e635"
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={stemPath(p, 48)}
            stroke="#5fa86a"
            strokeWidth={3.5 + p * 0.035}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 10) ? (
          <>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.4}
              lean={-1}
              size={0.5 + size * 0.45}
              fill="#7dcf7a"
              vein="#3f6212"
            />
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.4}
              lean={1}
              size={0.52 + size * 0.45}
              fill="#a3e635"
              vein="#4d7c0f"
            />
            <g opacity={appear(p, 10, 8)}>
              <FlowerBud
                cx={138}
                cy={top + 40}
                size={3 + size * 2}
                petal="#fbcfe8"
                tip="#f472b6"
                attach={{ x: 124, y: top + 52 }}
              />
            </g>
          </>
        ) : null}

        {grownTo(p, 25) ? (
          <g opacity={appear(p, 25, 8)}>
            <FlowerBud
              cx={102}
              cy={top + 30}
              size={3.2 + size * 2.2}
              petal="#f9a8d4"
              tip="#ec4899"
              attach={{ x: 116, y: top + 44 }}
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.62}
              lean={-0.7}
              size={0.45 + size * 0.4}
              fill="#86efac"
              vein="#166534"
            />
            <FlowerBud
              cx={132}
              cy={top + 22}
              size={2.8 + size * 2}
              petal="#fbcfe8"
              tip="#db2777"
              attach={{ x: 122, y: top + 36 }}
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <Leaf
              cx={120}
              cy={top + 28}
              lean={-1.1}
              size={0.6 + size * 0.5}
              fill="#65a30d"
              vein="#365314"
            />
            <Leaf
              cx={120}
              cy={top + 28}
              lean={1.1}
              size={0.62 + size * 0.5}
              fill="#84cc16"
              vein="#3f6212"
            />
            <PetalBloom
              cx={96}
              cy={top + 12}
              size={4 + size * 3}
              petals={5}
              petal="#f472b6"
              alt="#fb7185"
              center="#fce7f3"
              attach={{ x: 116, y: top + 28 }}
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <FlowerBud
              cx={148}
              cy={top + 24}
              size={2.6 + size * 1.8}
              petal="#f9a8d4"
              tip="#ec4899"
              attach={{ x: 124, y: top + 38 }}
            />
            <Leaf
              cx={120}
              cy={top + 42}
              lean={1.2}
              size={0.4 + size * 0.35}
              fill="#a3e635"
              vein="#4d7c0f"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <PetalBloom
              cx={146}
              cy={top + 4}
              size={4.5 + size * 3.2}
              petals={5}
              petal="#ec4899"
              alt="#f9a8d4"
              center="#fdf2f8"
              attach={{ x: 124, y: top + 22 }}
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <PetalBloom
              cx={120}
              cy={top - 8}
              size={5 + size * 3.5}
              petals={5}
              petal="#db2777"
              alt="#f472b6"
              center="#fce7f3"
              attach={{ x: 120, y: top + 12 }}
            />
            <PetalBloom
              cx={94}
              cy={top + 4}
              size={3.5 + size * 2.2}
              petals={5}
              petal="#fb7185"
              alt="#fda4af"
              center="#fff1f2"
              attach={{ x: 116, y: top + 20 }}
            />
            <PollenDots
              dots={[
                { cx: 112, cy: top - 12, fill: "#fbcfe8" },
                { cx: 130, cy: top, fill: "#f9a8d4" },
                { cx: 146, cy: top + 8, r: 1.4, fill: "#fce7f3" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#d9f99d" />
    </g>
  )
}
