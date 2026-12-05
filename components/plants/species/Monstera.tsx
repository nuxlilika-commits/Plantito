import { PlantPart } from "@/components/plants/animation"

import { BellBloom, FlowerBud, PetalBloom, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, lerp, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function SplitLeaf({
  x,
  y,
  lean,
  scale = 1,
  fill = "#22c55e",
}: {
  x: number
  y: number
  lean: number
  scale?: number
  fill?: string
}) {
  const angle = lean * 30
  return (
    <g
      className="plant-leaf"
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        <ellipse cx="0" cy="8" rx="11" ry="8" fill="#14532d" />
        <ellipse cx="0" cy="6" rx="8" ry="6" fill={fill} />
        <path
          d="M-10 8
           C-4 2 4 2 10 8
           C30 2 46 -20 42 -50
           C34 -42 20 -36 14 -42
           C16 -56 10 -70 0 -84
           C-10 -70 -16 -56 -14 -42
           C-20 -36 -34 -42 -42 -50
           C-46 -20 -30 2 -10 8 Z"
          fill={fill}
        />
        <ellipse
          cx="-13"
          cy="-26"
          rx="5.5"
          ry="8"
          fill="#0f172a"
          opacity="0.4"
        />
        <ellipse cx="13" cy="-36" rx="5" ry="7" fill="#0f172a" opacity="0.4" />
      </PlantPart>
    </g>
  )
}

/** Tropical monstera — trunk/leaf scale ticks every 1%. */
export function Monstera({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const trunkTop = lerp(160, 78, p / 100)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))

  return (
    <g className="plant-species plant-species--monstera">
      <PlantPot pot="#245c48" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={7 + p * 0.04}
              ry={8 + p * 0.05}
              fill="#4ade80"
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <g className="plant-stem">
            <path
              d={`M114 208
               C116 180 116 ${trunkTop + 40} 117 ${trunkTop}
               L123 ${trunkTop}
               C124 ${trunkTop + 40} 124 180 126 208 Z`}
              fill="#166534"
            />
            <ellipse cx="120" cy="194" rx={12 + p * 0.04} ry="5" fill="#292524" />
          </g>
        ) : null}

        {grownTo(p, 10) ? (
          <SplitLeaf
            x={120}
            y={trunkTop + 32}
            lean={-1}
            scale={0.5 + size * 0.5}
            fill="#4ade80"
          />
        ) : null}

        {grownTo(p, 25) ? (
          <g opacity={appear(p, 25, 8)}>
            <SplitLeaf
              x={120}
              y={trunkTop + 18}
              lean={1}
              scale={0.55 + size * 0.5}
              fill="#22c55e"
            />
            <FlowerBud
              cx={128}
              cy={trunkTop + 20}
              size={3 + size * 2}
              petal="#fef3c7"
              tip="#fde68a"
              attach={{ x: 122, y: trunkTop + 30 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <SplitLeaf
              x={120}
              y={trunkTop + 26}
              lean={-0.65}
              scale={0.42 + size * 0.4}
              fill="#86efac"
            />
            <FlowerBud
              cx={110}
              cy={trunkTop + 28}
              size={2.6 + size * 1.8}
              petal="#fef9c3"
              tip="#facc15"
              attach={{ x: 118, y: trunkTop + 38 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <SplitLeaf
              x={120}
              y={trunkTop + 4}
              lean={-1}
              scale={0.6 + size * 0.55}
              fill="#16a34a"
            />
            <BellBloom
              cx={106}
              cy={trunkTop + 16}
              size={4 + size * 3}
              petal="#fef9c3"
              mouth="#fffbeb"
              attach={{ x: 118, y: trunkTop + 28 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <SplitLeaf
              x={120}
              y={trunkTop + 12}
              lean={0.8}
              scale={0.48 + size * 0.42}
              fill="#4ade80"
            />
            <FlowerBud
              cx={134}
              cy={trunkTop + 18}
              size={2.8 + size * 2}
              petal="#fde68a"
              tip="#f59e0b"
              attach={{ x: 124, y: trunkTop + 28 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <SplitLeaf
              x={120}
              y={trunkTop - 2}
              lean={1}
              scale={0.65 + size * 0.55}
              fill="#4ade80"
            />
            <BellBloom
              cx={134}
              cy={trunkTop + 8}
              size={4.2 + size * 3.2}
              petal="#fde68a"
              mouth="#fff7ed"
              attach={{ x: 122, y: trunkTop + 20 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <SplitLeaf
              x={120}
              y={trunkTop - 8}
              lean={-0.55}
              scale={0.7 + size * 0.55}
              fill="#22c55e"
            />
            <BellBloom
              cx={118}
              cy={trunkTop - 8}
              size={4.5 + size * 3.4}
              petal="#fbbf24"
              mouth="#fffbeb"
              attach={{ x: 120, y: trunkTop + 8 }}
              stemColor="#3f6212"
            />
            <PetalBloom
              cx={128}
              cy={trunkTop + 26}
              size={3.5 + size * 2.4}
              petals={5}
              petal="#fbbf24"
              alt="#fde68a"
              center="#fffbeb"
              attach={{ x: 122, y: trunkTop + 36 }}
              stemColor="#3f6212"
            />
            <PollenDots
              dots={[
                { cx: 108, cy: trunkTop - 2, fill: "#fef08a" },
                { cx: 128, cy: trunkTop - 8, fill: "#fde68a" },
                { cx: 140, cy: trunkTop + 14, fill: "#fbbf24" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#6ee7b7" />
    </g>
  )
}
