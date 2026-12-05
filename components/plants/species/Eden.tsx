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

/** Rare multi-bloom crown — foliage & blooms tick every 1%. */
export function Eden({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const top = stemTopY(p, 48)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const aura = 0.08 + p * 0.002

  return (
    <g className="plant-species plant-species--eden">
      <PlantPot pot="#3a5236" />

      <defs>
        <radialGradient id="eden-aura" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stopColor={`rgba(251,191,36,${aura})`} />
          <stop offset="100%" stopColor="rgba(15,23,42,0)" />
        </radialGradient>
      </defs>
      <ellipse
        cx="120"
        cy={130 - p * 0.2}
        rx={40 + p * 0.18}
        ry={55 + p * 0.25}
        fill="url(#eden-aura)"
      />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="185"
              rx={7 + p * 0.04}
              ry={8 + p * 0.05}
              fill="#fbbf24"
            />
          </g>
        ) : null}

        {grownTo(p, 6) ? (
          <PlantStem
            d={stemPath(p, 48)}
            stroke="#357a42"
            strokeWidth={6 + p * 0.06}
            strokeLinecap="round"
          />
        ) : null}

        {grownTo(p, 25) ? (
          <g className="plant-thorns" opacity={appear(p, 25, 8)}>
            <path
              d={`M116 ${top + 70} L${106 - p * 0.03} ${top + 62} L116 ${top + 66} Z`}
              fill="#7c2d12"
            />
            <path
              d={`M124 ${top + 50} L${134 + p * 0.03} ${top + 42} L124 ${top + 46} Z`}
              fill="#7c2d12"
            />
          </g>
        ) : null}

        {grownTo(p, 10) ? (
          <>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.2}
              lean={-0.95}
              size={0.4 + size * 0.4}
              fill="#22c55e"
              vein="#166534"
            />
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.2}
              lean={0.95}
              size={0.42 + size * 0.4}
              fill="#84cc16"
              vein="#3f6212"
            />
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.4}
              lean={-1.15}
              size={0.55 + size * 0.55}
              fill="#4ade80"
              vein="#166534"
            />
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.4}
              lean={1.15}
              size={0.56 + size * 0.55}
              fill="#a3e635"
              vein="#4d7c0f"
            />
            <g opacity={appear(p, 10, 8)}>
              <PetalBloom
                cx={134}
                // Keep bloom + pedicel on the stem (never below soil → pot stripe).
                cy={Math.min(top + 40, 186)}
                size={3.5 + size * 2.8}
                petals={6}
                petal="#f472b6"
                alt="#fb923c"
                center="#fff7ed"
                attach={{ x: 126, y: Math.min(top + 52, 190) }}
                stemColor="#3f6212"
              />
            </g>
          </>
        ) : null}

        {grownTo(p, 25) ? (
          <g opacity={appear(p, 25, 8)}>
            <FlowerBud
              cx={96}
              cy={top + 55}
              size={3 + size * 2}
              petal="#fde68a"
              tip="#fbbf24"
              attach={{ x: 114, y: top + 68 }}
              stemColor="#3f6212"
            />
            <FlowerBud
              cx={148}
              cy={top + 52}
              size={3 + size * 2}
              petal="#f9a8d4"
              tip="#f472b6"
              attach={{ x: 126, y: top + 66 }}
              stemColor="#3f6212"
            />
            <PetalBloom
              cx={92}
              cy={top + 30}
              size={3.5 + size * 2.4}
              petals={6}
              petal="#fbbf24"
              alt="#f472b6"
              center="#fef3c7"
              attach={{ x: 114, y: top + 48 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <Leaf
              cx={120}
              cy={194 - (194 - top) * 0.55}
              lean={-1.2}
              size={0.44 + size * 0.4}
              fill="#4ade80"
              vein="#166534"
            />
            <FlowerBud
              cx={108}
              cy={top + 40}
              size={2.6 + size * 1.8}
              petal="#fdba74"
              tip="#f97316"
              attach={{ x: 116, y: top + 54 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 50) ? (
          <g opacity={appear(p, 50, 8)}>
            <Leaf
              cx={120}
              cy={top + 28}
              lean={-1}
              size={0.5 + size * 0.45}
              fill="#84cc16"
              vein="#3f6212"
            />
            <Leaf
              cx={120}
              cy={top + 28}
              lean={1}
              size={0.52 + size * 0.45}
              fill="#a3e635"
              vein="#4d7c0f"
            />
            <PetalBloom
              cx={90}
              cy={top + 12}
              size={4 + size * 3.2}
              petals={6}
              petal="#f43f5e"
              alt="#fb923c"
              center="#fff7ed"
              attach={{ x: 114, y: top + 30 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 62) ? (
          <g opacity={appear(p, 62, 8)}>
            <Leaf
              cx={120}
              cy={top + 40}
              lean={1.2}
              size={0.42 + size * 0.38}
              fill="#a3e635"
              vein="#4d7c0f"
            />
            <FlowerBud
              cx={140}
              cy={top + 24}
              size={2.8 + size * 2}
              petal="#f9a8d4"
              tip="#db2777"
              attach={{ x: 124, y: top + 38 }}
              stemColor="#3f6212"
            />
            <FlowerBud
              cx={100}
              cy={top + 20}
              size={2.8 + size * 2}
              petal="#fde68a"
              tip="#f59e0b"
              attach={{ x: 116, y: top + 34 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 75) ? (
          <g opacity={appear(p, 75, 8)}>
            <PetalBloom
              cx={152}
              cy={top + 6}
              size={4.2 + size * 3.4}
              petals={6}
              petal="#fbbf24"
              alt="#f472b6"
              center="#fef3c7"
              attach={{ x: 126, y: top + 28 }}
              stemColor="#3f6212"
            />
            <PetalBloom
              cx={120}
              cy={top - 10}
              size={5 + size * 3.6}
              petals={6}
              petal="#f43f5e"
              alt="#fbbf24"
              center="#fffbeb"
              attach={{ x: 120, y: top + 12 }}
              stemColor="#3f6212"
            />
          </g>
        ) : null}

        {grownTo(p, 90) ? (
          <g opacity={appear(p, 90, 6)}>
            <PetalBloom
              cx={88}
              cy={top + 40}
              size={3.5 + size * 2.6}
              petals={6}
              petal="#fb7185"
              alt="#fdba74"
              center="#fff7ed"
              attach={{ x: 114, y: top + 58 }}
              stemColor="#3f6212"
            />
            <PetalBloom
              cx={156}
              cy={top + 36}
              size={3.5 + size * 2.6}
              petals={6}
              petal="#facc15"
              alt="#f43f5e"
              center="#fffbeb"
              attach={{ x: 126, y: top + 54 }}
              stemColor="#3f6212"
            />
            <PollenDots
              dots={[
                { cx: 110, cy: top - 14, fill: "#fde68a" },
                { cx: 132, cy: top - 10, fill: "#fda4af" },
                { cx: 120, cy: top - 22, r: 1.4, fill: "#fef08a" },
                { cx: 96, cy: top + 4, fill: "#fdba74" },
              ]}
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#fde68a" />
    </g>
  )
}
