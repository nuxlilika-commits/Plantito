import { CloverLeaflet, DaisyBloom, FlowerBud, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantPart, PlantStem } from "@/components/plants/animation"

import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, lerp, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function CloverHead({
  cx,
  cy,
  scale = 1,
  lucky = false,
}: {
  cx: number
  cy: number
  scale?: number
  lucky?: boolean
}) {
  const petals = lucky ? 4 : 3
  const fill = lucky ? "#4ade80" : "#22c55e"
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      <g className="plant-leaf">
        <PlantPart kind="leaf">
          {Array.from({ length: petals }, (_, index) => {
            const angle = (index * 360) / petals - 90
            return <CloverLeaflet key={angle} angle={angle} fill={fill} />
          })}
          <circle r="2.2" fill="#14532d" />
          <circle r="1.1" fill="#22c55e" opacity={0.55} />
        </PlantPart>
      </g>
    </g>
  )
}

/** Clover cluster — stem reach & head scale tick every 1%. */
export function Clover({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const y1 = lerp(170, 148, p / 100)
  const y2 = lerp(165, 138, p / 100)
  const y3 = lerp(155, 116, p / 100)
  const y4 = lerp(150, 110, p / 100)

  return (
    <g className="plant-species plant-species--clover">
      <PlantPot pot="#3f6212" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={5 + p * 0.03}
              ry={6 + p * 0.04}
              fill="#84cc16"
            />
          </g>
        ) : null}

        {grownTo(p, 10) ? (
          <>
            <PlantStem
              d={`M120 194 Q118 ${lerp(194, y1, 0.5)} 112 ${y1}`}
              stroke="#4d7c0f"
              strokeWidth={2.4 + p * 0.01}
              strokeLinecap="round"
            />
            <CloverHead cx={112} cy={y1} scale={0.45 + size * 0.5} />
          </>
        ) : null}

        {grownTo(p, 25) ? (
          <g opacity={appear(p, 25, 8)}>
            <PlantStem
              d={`M120 194 Q124 ${lerp(194, y2, 0.5)} 132 ${y2}`}
              stroke="#4d7c0f"
              strokeWidth={2.4 + p * 0.01}
              strokeLinecap="round"
            />
            <CloverHead cx={132} cy={y2} scale={0.5 + size * 0.55} />
            <FlowerBud
              cx={124}
              cy={y2 - 8}
              size={2.8 + size * 1.8}
              petal="#fefce8"
              tip="#fde68a"
              attach={{ x: 128, y: y2 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <PlantStem
              d={`M120 194 Q108 ${lerp(194, y1 - 6, 0.5)} 100 ${y1 - 6}`}
              stroke="#4d7c0f"
              strokeWidth={2.1 + p * 0.01}
              strokeLinecap="round"
            />
            <CloverHead cx={100} cy={y1 - 6} scale={0.4 + size * 0.42} />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <PlantStem
              d={`M120 194 Q120 ${lerp(194, y3, 0.5)} 120 ${y3}`}
              stroke="#3f6212"
              strokeWidth={2.8 + p * 0.012}
              strokeLinecap="round"
            />
            <CloverHead cx={120} cy={y3} scale={0.6 + size * 0.55} />
            <DaisyBloom
              cx={110}
              cy={y3 - 12}
              size={3 + size * 2}
              petal="#fffbeb"
              center="#facc15"
              attach={{ x: 118, y: y3 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <PlantStem
              d={`M120 194 Q136 ${lerp(194, y2 - 4, 0.5)} 144 ${y2 - 4}`}
              stroke="#365314"
              strokeWidth={2.1 + p * 0.01}
              strokeLinecap="round"
            />
            <CloverHead cx={144} cy={y2 - 4} scale={0.42 + size * 0.4} />
            <FlowerBud
              cx={138}
              cy={y2 - 16}
              size={2.4 + size * 1.5}
              petal="#fef9c3"
              tip="#eab308"
              attach={{ x: 140, y: y2 - 4 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <DaisyBloom
              cx={136}
              cy={y2 - 14}
              size={3.2 + size * 2.2}
              petal="#fef9c3"
              center="#eab308"
              attach={{ x: 128, y: y2 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <PlantStem
              d={`M120 194 Q108 ${lerp(194, y4, 0.5)} 98 ${y4}`}
              stroke="#365314"
              strokeWidth={2.2 + p * 0.01}
              strokeLinecap="round"
            />
            <CloverHead cx={98} cy={y4} scale={0.65 + size * 0.55} lucky />
            <DaisyBloom
              cx={120}
              cy={y3 - 20}
              size={3.5 + size * 2.4}
              petal="#fff7ed"
              center="#ca8a04"
              attach={{ x: 120, y: y3 }}
              stemColor="#3f6212"
            />
            <PollenDots
              dots={[
                { cx: 112, cy: y3 - 24, fill: "#fef08a" },
                { cx: 128, cy: y3 - 16, fill: "#fde68a" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#bef264" />
    </g>
  )
}
