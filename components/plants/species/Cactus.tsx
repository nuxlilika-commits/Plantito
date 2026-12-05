import { FlowerBud, PetalBloom, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

/** Desert cactus — body height ticks every 1% across 100 frames. */
export function Cactus({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const height = Math.max(0, p * 0.78)
  const top = 194 - height
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 6, 8))
  const spineCount = Math.max(1, Math.min(8, Math.floor(p / 12) + 1))

  return (
    <g className="plant-species plant-species--cactus">
      <PlantPot pot="#78716c" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={6 + p * 0.04}
              ry={5 + p * 0.04}
              fill="#84cc16"
            />
          </g>
        ) : null}

        {grownTo(p, 4) && height > 2 ? (
          <g className="plant-stem">
            <rect
              x={108 - p * 0.02}
              y={top}
              width={24 + p * 0.04}
              height={height}
              rx={10 + p * 0.03}
              fill="#65a30d"
            />
            <rect
              x="112"
              y={top + 4}
              width="4"
              height={Math.max(4, height - 10)}
              rx="2"
              fill="#a3e635"
              opacity={0.25 + p * 0.002}
            />
            {Array.from({ length: spineCount }, (_, index) => {
              const t = (index + 1) / (spineCount + 1)
              const y = top + height * t
              const reach = 6 + p * 0.04
              return (
                <g key={index}>
                  <line
                    x1="108"
                    y1={y}
                    x2={108 - reach}
                    y2={y - 3}
                    stroke="#365314"
                    strokeWidth={1.2 + p * 0.008}
                  />
                  <line
                    x1="132"
                    y1={y}
                    x2={132 + reach}
                    y2={y - 3}
                    stroke="#365314"
                    strokeWidth={1.2 + p * 0.008}
                  />
                </g>
              )
            })}
          </g>
        ) : null}

        {grownTo(p, 25) ? (
          <g opacity={appear(p, 25, 8)}>
            <FlowerBud
              cx={120}
              cy={top + 2}
              size={3 + size * 2}
              petal="#fda4af"
              tip="#fb7185"
              attach={{ x: 120, y: top + 12 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <rect
              x={96}
              y={top + 28 + p * 0.03}
              width={14 + p * 0.05}
              height={8 + p * 0.03}
              rx="6"
              fill="#4d7c0f"
            />
            <FlowerBud
              cx={108}
              cy={top + 18}
              size={2.4 + size * 1.6}
              petal="#fecdd3"
              tip="#f43f5e"
              attach={{ x: 114, y: top + 28 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <rect
              x={84}
              y={top + 18 + p * 0.04}
              width={20 + p * 0.08}
              height={10 + p * 0.04}
              rx="7"
              fill="#4d7c0f"
            />
            <rect
              x={128}
              y={top + 28 + p * 0.04}
              width={22 + p * 0.08}
              height={10 + p * 0.04}
              rx="7"
              fill="#4d7c0f"
            />
            <PetalBloom
              cx={120}
              cy={top - 2}
              size={3.5 + size * 2.4}
              petals={6}
              petal="#f472b6"
              alt="#fb7185"
              center="#fce7f3"
              attach={{ x: 120, y: top + 10 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <rect
              x={132}
              y={top + 14 + p * 0.03}
              width={16 + p * 0.05}
              height={8 + p * 0.03}
              rx="6"
              fill="#365314"
            />
            <FlowerBud
              cx={136}
              cy={top + 8}
              size={2.5 + size * 1.7}
              petal="#f9a8d4"
              tip="#db2777"
              attach={{ x: 130, y: top + 18 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <PetalBloom
              cx={94}
              cy={top + 14}
              size={3.2 + size * 2.2}
              petals={5}
              petal="#ec4899"
              alt="#f9a8d4"
              center="#fdf2f8"
              attach={{ x: 98, y: top + 24 }}
              stemColor="#3f6212"
            />
            <PetalBloom
              cx={146}
              cy={top + 24}
              size={3.2 + size * 2.2}
              petals={5}
              petal="#f472b6"
              alt="#fda4af"
              center="#fff1f2"
              attach={{ x: 142, y: top + 34 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <PetalBloom
              cx={120}
              cy={top - 8}
              size={4.5 + size * 3}
              petals={6}
              petal="#db2777"
              alt="#f472b6"
              center="#fce7f3"
              attach={{ x: 120, y: top + 6 }}
              stemColor="#3f6212"
            />
            <PollenDots
              dots={[
                { cx: 110, cy: top - 4, fill: "#fbcfe8" },
                { cx: 132, cy: top, fill: "#f9a8d4" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#fde68a" />
    </g>
  )
}
