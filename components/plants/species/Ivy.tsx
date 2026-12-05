import { PlantStem } from "@/components/plants/animation"

import { BellBloom, FlowerBud, LobedLeaf, PollenDots } from "./Decor"
import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, lerp, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

/** Trailing ivy — vine reach ticks every 1%. */
export function Ivy({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const leftX = lerp(100, 64, p / 100)
  const leftY = lerp(175, 150, p / 100)
  const rightX = lerp(140, 176, p / 100)
  const rightY = lerp(175, 148, p / 100)
  const midY = lerp(160, 78, p / 100)

  return (
    <g className="plant-species plant-species--ivy">
      <PlantPot pot="#365314" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={5 + p * 0.04}
              ry={5 + p * 0.03}
              fill="#65a30d"
            />
          </g>
        ) : null}

        {grownTo(p, 10) ? (
          <g className="plant-vine" opacity={appear(p, 10, 8)}>
            <PlantStem
              className="plant-vine"
              d={`M120 194 Q100 ${lerp(194, leftY, 0.55)} ${leftX} ${leftY} Q${leftX - 12} ${leftY - 6} ${leftX - 18} ${leftY + 10}`}
              stroke="#4d7c0f"
              strokeWidth={2.8 + p * 0.015}
              strokeLinecap="round"
            />
            <LobedLeaf
              cx={leftX}
              cy={leftY}
              lean={-1.2}
              size={0.4 + size * 0.4}
              fill="#84cc16"
              vein="#3f6212"
            />
            <FlowerBud
              cx={leftX - 6}
              cy={leftY - 12}
              size={2.8 + size * 1.6}
              petal="#ddd6fe"
              tip="#a78bfa"
              attach={{ x: leftX, y: leftY }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 25) ? (
          <g className="plant-vine" opacity={appear(p, 25, 8)}>
            <PlantStem
              className="plant-vine"
              d={`M120 194 Q140 ${lerp(194, rightY, 0.55)} ${rightX} ${rightY} Q${rightX + 14} ${rightY - 6} ${rightX + 18} ${rightY + 10}`}
              stroke="#4d7c0f"
              strokeWidth={2.8 + p * 0.015}
              strokeLinecap="round"
            />
            <LobedLeaf
              cx={rightX}
              cy={rightY}
              lean={1.2}
              size={0.42 + size * 0.42}
              fill="#a3e635"
              vein="#4d7c0f"
            />
            <FlowerBud
              cx={rightX + 6}
              cy={rightY - 14}
              size={3 + size * 1.6}
              petal="#c4b5fd"
              tip="#8b5cf6"
              attach={{ x: rightX, y: rightY }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g className="plant-vine" opacity={appear(p, 38, 8)}>
            <PlantStem
              className="plant-vine"
              d={`M120 180 Q100 ${lerp(175, 155, p / 100)} 88 ${lerp(168, 142, p / 100)}`}
              stroke="#4d7c0f"
              strokeWidth={2.2 + p * 0.01}
              strokeLinecap="round"
            />
            <LobedLeaf
              cx={88}
              cy={lerp(168, 142, p / 100)}
              lean={-1}
              size={0.34 + size * 0.32}
              fill="#84cc16"
              vein="#3f6212"
            />
            <FlowerBud
              cx={92}
              cy={lerp(160, 134, p / 100)}
              size={2.4 + size * 1.4}
              petal="#ddd6fe"
              tip="#a78bfa"
              attach={{ x: 90, y: lerp(168, 144, p / 100) }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g className="plant-vine" opacity={appear(p, 50, 8)}>
            <PlantStem
              className="plant-vine"
              d={`M120 194 Q120 ${lerp(194, midY, 0.5)} 118 ${midY} Q110 ${midY - 20} 96 ${midY - 32}`}
              stroke="#3f6212"
              strokeWidth={3.2 + p * 0.02}
              strokeLinecap="round"
            />
            <LobedLeaf
              cx={96}
              cy={midY - 32}
              lean={-0.85}
              size={0.48 + size * 0.42}
              fill="#65a30d"
              vein="#365314"
            />
            <LobedLeaf
              cx={112}
              cy={lerp(150, 120, p / 100)}
              lean={1}
              size={0.4 + size * 0.35}
              fill="#84cc16"
              vein="#3f6212"
            />
            <BellBloom
              cx={104}
              cy={midY - 20}
              size={3.2 + size * 2.2}
              petal="#a78bfa"
              mouth="#ede9fe"
              attach={{ x: 112, y: midY - 8 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g className="plant-vine" opacity={appear(p, 62, 8)}>
            <PlantStem
              className="plant-vine"
              d={`M124 170 Q148 ${lerp(155, 120, p / 100)} 158 ${lerp(145, 105, p / 100)}`}
              stroke="#365314"
              strokeWidth={2.3 + p * 0.01}
              strokeLinecap="round"
            />
            <LobedLeaf
              cx={158}
              cy={lerp(145, 105, p / 100)}
              lean={0.9}
              size={0.36 + size * 0.34}
              fill="#a3e635"
              vein="#4d7c0f"
            />
            <FlowerBud
              cx={152}
              cy={lerp(138, 98, p / 100)}
              size={2.5 + size * 1.5}
              petal="#c4b5fd"
              tip="#7c3aed"
              attach={{ x: 156, y: lerp(145, 108, p / 100) }}
              stemColor="#365314"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g className="plant-vine" opacity={appear(p, 75, 8)}>
            <PlantStem
              className="plant-vine"
              d={`M120 160 Q150 ${lerp(150, 100, p / 100)} 168 ${lerp(130, 70, p / 100)}`}
              stroke="#365314"
              strokeWidth={2.6 + p * 0.012}
              strokeLinecap="round"
            />
            <LobedLeaf
              cx={168}
              cy={lerp(130, 70, p / 100)}
              lean={0.7}
              size={0.45 + size * 0.4}
              fill="#bef264"
              vein="#4d7c0f"
            />
            <BellBloom
              cx={168}
              cy={lerp(120, 80, p / 100)}
              size={3.5 + size * 2.4}
              petal="#8b5cf6"
              mouth="#f5f3ff"
              attach={{ x: 172, y: lerp(130, 92, p / 100) }}
              stemColor="#365314"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <LobedLeaf
              cx={118}
              cy={midY - 15}
              lean={-1}
              size={0.5 + size * 0.42}
              fill="#a3e635"
              vein="#3f6212"
            />
            <LobedLeaf
              cx={122}
              cy={midY - 15}
              lean={1}
              size={0.52 + size * 0.42}
              fill="#84cc16"
              vein="#4d7c0f"
            />
            <BellBloom
              cx={120}
              cy={midY - 36}
              size={3.8 + size * 2.6}
              petal="#7c3aed"
              mouth="#ede9fe"
              attach={{ x: 120, y: midY - 18 }}
              stemColor="#3f6212"
            />
            <PollenDots
              dots={[
                { cx: 108, cy: midY - 44, fill: "#ddd6fe" },
                { cx: 134, cy: midY - 40, fill: "#c4b5fd" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#a3e635" />
    </g>
  )
}
