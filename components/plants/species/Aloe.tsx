import { BellBloom, FlowerBud, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantPart, PlantStem } from "@/components/plants/animation"

import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

/** Succulent rosette — blade count & length tick every 1%. */
export function Aloe({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const count = Math.min(9, Math.max(0, Math.floor(p / 11)))
  const size = partSize(p)
  const spikeTop = 168 - p * 0.55
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))

  return (
    <g className="plant-species plant-species--aloe">
      <PlantPot pot="#4b5563" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={7 + p * 0.04}
              ry={5 + p * 0.04}
              fill="#5eead4"
            />
          </g>
        ) : null}

        {Array.from({ length: count }, (_, index) => {
          const mid = (count - 1) / 2
          const offset = (index - mid) * (12 + p * 0.04)
          const lean = offset * 0.9
          const tipY = 190 - p * 1.05 - Math.abs(offset) * 0.35
          const baseX = 120 + offset * 0.15
          const tipX = 120 + lean * 1.1
          const fill = index % 2 === 0 ? "#2dd4bf" : "#5eead4"
          const dark = index % 2 === 0 ? "#0f766e" : "#14b8a6"
          return (
            <g
              key={index}
              className="plant-leaf"
              opacity={0.55 + size * 0.45}
              transform={`translate(${baseX} 194)`}
            >
              <PlantPart kind="leaf" lean={lean === 0 ? -1 : Math.sign(lean)}>
                <g transform={`translate(${-baseX} -194)`}>
                  <path
                    d={`M${baseX - 3.2} 194
                 C${baseX - 5} ${tipY + 48} ${tipX - 4.5} ${tipY + 18} ${tipX - 1.2} ${tipY + 2}
                 Q${tipX} ${tipY - 2} ${tipX + 1.2} ${tipY + 2}
                 C${tipX + 4.5} ${tipY + 18} ${baseX + 5} ${tipY + 48} ${baseX + 3.2} 194
                 Z`}
                    fill={fill}
                  />
                  <path
                    d={`M${baseX} 194 L${baseX + (tipX - baseX) * 0.88} ${tipY + 8}`}
                    stroke={dark}
                    strokeWidth="1.15"
                    fill="none"
                    opacity={0.45}
                  />
                </g>
              </PlantPart>
            </g>
          )
        })}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <PlantStem
              d={`M120 176 Q120 ${spikeTop + 42} 120 ${spikeTop + 24}`}
              stroke="#0f766e"
              strokeWidth={1.8 + p * 0.008}
              strokeLinecap="round"
              opacity={0.7}
            />
            <FlowerBud
              cx={120}
              cy={spikeTop + 22}
              size={2.4 + size * 1.5}
              petal="#fed7aa"
              tip="#fb923c"
              attach={{ x: 120, y: spikeTop + 34 }}
              stemColor="#0f766e"
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <PlantStem
              d={`M120 168 Q120 ${spikeTop + 30} 120 ${spikeTop}`}
              stroke="#0f766e"
              strokeWidth={2.4 + p * 0.01}
              strokeLinecap="round"
            />
            <FlowerBud
              cx={120}
              cy={spikeTop + 6}
              size={3 + size * 2}
              petal="#fdba74"
              tip="#f97316"
              attach={{ x: 120, y: spikeTop + 18 }}
              stemColor="#0f766e"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <FlowerBud
              cx={112}
              cy={spikeTop + 10}
              size={2.5 + size * 1.6}
              petal="#fdba74"
              tip="#ea580c"
              attach={{ x: 118, y: spikeTop + 20 }}
              stemColor="#0f766e"
            />
            <FlowerBud
              cx={128}
              cy={spikeTop + 4}
              size={2.5 + size * 1.6}
              petal="#fed7aa"
              tip="#f97316"
              attach={{ x: 122, y: spikeTop + 16 }}
              stemColor="#0f766e"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <BellBloom
              cx={110}
              cy={spikeTop + 2}
              size={4.5 + size * 2.8}
              petal="#fb923c"
              mouth="#ffedd5"
              attach={{ x: 120, y: spikeTop + 14 }}
              stemColor="#0f766e"
            />
            <BellBloom
              cx={130}
              cy={spikeTop - 6}
              size={4 + size * 2.6}
              petal="#f97316"
              mouth="#fed7aa"
              attach={{ x: 120, y: spikeTop + 8 }}
              stemColor="#0f766e"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <BellBloom
              cx={120}
              cy={spikeTop - 18}
              size={5 + size * 3.2}
              petal="#ea580c"
              mouth="#ffedd5"
              attach={{ x: 120, y: spikeTop }}
              stemColor="#0f766e"
            />
            <PollenDots
              dots={[
                { cx: 104, cy: spikeTop - 14, fill: "#fdba74" },
                { cx: 136, cy: spikeTop - 20, fill: "#fed7aa" },
                { cx: 124, cy: spikeTop - 30, fill: "#fbbf24" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#a7f3d0" />
    </g>
  )
}
