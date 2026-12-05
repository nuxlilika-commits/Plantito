import { PlantStem } from "@/components/plants/animation"

import { DaisyBloom, FlowerBud, Leaf, PollenDots } from "./Decor"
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

/** Soft starter seedling with daisy buds — 100 progress frames. */
export function Sprout({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 54)
  const size = partSize(p)
  const seed = appear(p, 0, 5) * (1 - appear(p, 10, 8))
  const crack = appear(p, 5, 5) * (1 - appear(p, 12, 6))

  return (
    <g className="plant-species plant-species--sprout">
      <PlantPot pot="#526B4C" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={7 + p * 0.05}
              ry={9 + p * 0.06}
              fill="#A9C96A"
              transform={`rotate(${-25 + p * 0.15} 120 194)`}
            />
            <ellipse
              cx="118"
              cy="192"
              rx={3.2}
              ry={2.4}
              fill="#7a9a45"
              opacity={0.55}
              transform={`rotate(${-18 + p * 0.1} 120 194)`}
            />
          </g>
        ) : null}

        {crack > 0.02 ? (
          <g className="plant-pop" opacity={crack}>
            <ellipse
              cx="120"
              cy="190"
              rx={2.2 + p * 0.04}
              ry={5 + p * 0.08}
              fill="#c4e08a"
            />
            <path
              d={`M120 194 L120 ${188 - p * 0.3}`}
              stroke="#77B86B"
              strokeWidth={1.6}
              strokeLinecap="round"
              opacity={0.85}
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={stemPath(p, 54)}
            stroke="#77B86B"
            strokeWidth={3.2 + p * 0.03}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 10) ? (
          <Leaf
            cx={120}
            cy={194 - (194 - top) * 0.35}
            lean={-1}
            size={0.45 + size * 0.4}
            fill="#82C878"
            vein="#3f6212"
          />
        ) : null}

        {grownTo(p, 25) ? (
          <>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.58}
              lean={1}
              size={0.5 + size * 0.42}
              fill="#A0D879"
              vein="#4d7c0f"
            />
            <g opacity={appear(p, 25, 8)}>
              <FlowerBud
                cx={140}
                cy={top + 28}
                size={3 + size * 2}
                petal="#fef9c3"
                tip="#fde68a"
                attach={{ x: 123, y: top + 40 }}
              />
            </g>
          </>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.72}
              lean={-0.85}
              size={0.42 + size * 0.38}
              fill="#8fce6e"
              vein="#3f6212"
            />
            <FlowerBud
              cx={102}
              cy={top + 34}
              size={2.6 + size * 1.8}
              petal="#fefce8"
              tip="#fde047"
              attach={{ x: 117, y: top + 46 }}
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <Leaf
              cx={120}
              cy={top + 22}
              lean={-1.05}
              size={0.55 + size * 0.45}
              fill="#65B965"
              vein="#3f6212"
            />
            <Leaf
              cx={120}
              cy={top + 22}
              lean={1.05}
              size={0.58 + size * 0.45}
              fill="#B4E68A"
              vein="#4d7c0f"
            />
            <DaisyBloom
              cx={100}
              cy={top + 8}
              size={3.5 + size * 2}
              petal="#fffbeb"
              center="#fbbf24"
              attach={{ x: 117, y: top + 22 }}
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <Leaf
              cx={120}
              cy={top + 36}
              lean={1.15}
              size={0.4 + size * 0.35}
              fill="#9ad87a"
              vein="#4d7c0f"
            />
            <FlowerBud
              cx={136}
              cy={top + 18}
              size={2.8 + size * 1.9}
              petal="#fef9c3"
              tip="#facc15"
              attach={{ x: 123, y: top + 30 }}
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <DaisyBloom
              cx={144}
              cy={top + 4}
              size={4 + size * 2.2}
              petal="#fef3c7"
              center="#f59e0b"
              attach={{ x: 123, y: top + 20 }}
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <DaisyBloom
              cx={120}
              cy={top - 4}
              size={5 + size * 2.5}
              petal="#fff7ed"
              center="#ea580c"
              attach={{ x: 120, y: top + 16 }}
            />
            <PollenDots
              dots={[
                { cx: 104, cy: top + 4, fill: "#fde68a" },
                { cx: 138, cy: top, fill: "#fef08a" },
                { cx: 118, cy: top - 10, r: 1.3, fill: "#fdba74" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#9BB889" />
    </g>
  )
}
