import { DaisyBloom, FlowerBud, Leaf, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantStem } from "@/components/plants/animation"

import { PlantPot, PlantSoil } from "./PlantBase"
import {
  appear,
  grownTo,
  lerp,
  partSize,
  pct,
  stemTopY,
} from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

/** Tall sunflower — head size/height ticks every 1%. */
export function Sunflower({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 58)
  const headY = lerp(150, 58, p / 100)
  const headSize = lerp(4, 17, p / 100)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const petals = Math.max(6, Math.min(16, Math.floor(6 + p / 10)))

  return (
    <g className="plant-species plant-species--sunflower">
      <PlantPot pot="#854d0e" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={5 + p * 0.04}
              ry={7 + p * 0.05}
              fill="#eab308"
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={`M120 194 Q122 ${lerp(194, headY, 0.5)} 120 ${headY + headSize * 0.6}`}
            stroke="#4d7c0f"
            strokeWidth={4 + p * 0.04}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 10) ? (
          <Leaf
            cx={120}
            cy={194 - (194 - top) * 0.35}
            lean={-1.05}
            size={0.55 + size * 0.55}
            fill="#65a30d"
            vein="#365314"
          />
        ) : null}

        {grownTo(p, 25) ? (
          <g opacity={appear(p, 25, 8)}>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.55}
              lean={1.1}
              size={0.6 + size * 0.55}
              fill="#84cc16"
              vein="#3f6212"
            />
            <FlowerBud
              cx={120}
              cy={headY + 6}
              size={3.5 + size * 2.5}
              petal="#fde68a"
              tip="#facc15"
              attach={{ x: 120, y: headY + 20 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.7}
              lean={-1}
              size={0.48 + size * 0.42}
              fill="#a3e635"
              vein="#3f6212"
            />
            <FlowerBud
              cx={108}
              cy={headY + 22}
              size={2.6 + size * 1.8}
              petal="#fef08a"
              tip="#eab308"
              attach={{ x: 118, y: headY + 34 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g
            opacity={appear(p, 50, 8)}
            transform={`translate(120 ${headY})`}
          >
            <g>
              {Array.from({ length: petals }, (_, index) => {
                const angle = (index * 360) / petals
                return (
                  <ellipse
                    key={angle}
                    cx="0"
                    cy={-headSize * 0.85}
                    rx={headSize * 0.28}
                    ry={headSize * 0.7}
                    fill={index % 2 === 0 ? "#facc15" : "#fbbf24"}
                    transform={`rotate(${angle})`}
                  />
                )
              })}
              <circle r={headSize * 0.45} fill="#78350f" />
              <circle r={headSize * 0.28} fill="#a16207" />
            </g>
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <Leaf
              cx={120}
              cy={headY + 40}
              lean={1.15}
              size={0.45 + size * 0.4}
              fill="#65a30d"
              vein="#365314"
            />
            <FlowerBud
              cx={134}
              cy={headY + 28}
              size={2.8 + size * 1.9}
              petal="#fde68a"
              tip="#f59e0b"
              attach={{ x: 122, y: headY + 40 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <DaisyBloom
              cx={104}
              cy={headY + 26}
              size={3 + size * 2}
              petal="#fef08a"
              center="#ca8a04"
              attach={{ x: 118, y: headY + 40 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <DaisyBloom
              cx={138}
              cy={headY + 22}
              size={3.2 + size * 2.2}
              petal="#fef9c3"
              center="#eab308"
              attach={{ x: 124, y: headY + 36 }}
              stemColor="#3f6212"
            />
            <PollenDots
              dots={[
                { cx: 110, cy: headY - 4, fill: "#fde68a" },
                { cx: 130, cy: headY, fill: "#facc15" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#fde68a" />
    </g>
  )
}
