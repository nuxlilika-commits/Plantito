import { PlantPart } from "@/components/plants/animation"

import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function Blade({
  x,
  height,
  lean,
  width,
  dark,
  stripe,
}: {
  x: number
  height: number
  lean: number
  width: number
  dark: string
  stripe: string
}) {
  const top = 194 - height
  return (
    <g
      className="plant-leaf"
      transform={`translate(${x} 194) rotate(${lean * 10}) translate(${-x} -194)`}
    >
      <PlantPart kind="leaf" lean={lean}>
        <path
          d={`M${x - width / 2} 194
             Q${x - width * 0.55} ${top + height * 0.45} ${x} ${top}
             Q${x + width * 0.55} ${top + height * 0.45} ${x + width / 2} 194 Z`}
          fill={dark}
        />
        <path
          d={`M${x - width * 0.12} 192
             Q${x - width * 0.08} ${top + height * 0.4} ${x} ${top + 6}
             Q${x + width * 0.08} ${top + height * 0.4} ${x + width * 0.12} 192 Z`}
          fill={stripe}
          opacity={0.9}
        />
        <path
          d={`M${x} 190 Q${x + 0.5} ${top + height * 0.5} ${x} ${top + 2}`}
          stroke="#052e16"
          strokeWidth={1.2}
          fill="none"
          opacity={0.35}
        />
      </PlantPart>
    </g>
  )
}

/** Snake plant — upright sword leaves with cream midrib stripes. */
export function Snake({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const h = (factor: number) => Math.max(8, (28 + p * 0.95) * factor)

  return (
    <g className="plant-species plant-species--snake">
      <PlantPot pot="#1c1917" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse cx="120" cy="194" rx={5} ry={3.5} fill="#166534" />
          </g>
        ) : null}

        {grownTo(p, 10) ? (
          <g opacity={appear(p, 10, 8)}>
            <Blade
              x={120}
              height={h(0.55)}
              lean={-0.2}
              width={10 + size * 4}
              dark="#14532d"
              stripe="#ecfdf5"
            />
          </g>
        ) : null}

        {grownTo(p, 24) ? (
          <g opacity={appear(p, 24, 8)}>
            <Blade
              x={108}
              height={h(0.7)}
              lean={-1}
              width={11 + size * 4}
              dark="#166534"
              stripe="#fefce8"
            />
          </g>
        ) : null}

        {grownTo(p, 38) ? (
          <g opacity={appear(p, 38, 8)}>
            <Blade
              x={132}
              height={h(0.75)}
              lean={1}
              width={11 + size * 4}
              dark="#15803d"
              stripe="#ecfdf5"
            />
          </g>
        ) : null}

        {grownTo(p, 55) ? (
          <g opacity={appear(p, 55, 8)}>
            <Blade
              x={116}
              height={h(0.95)}
              lean={-0.45}
              width={12 + size * 5}
              dark="#052e16"
              stripe="#fef9c3"
            />
            <Blade
              x={126}
              height={h(0.88)}
              lean={0.55}
              width={11 + size * 4.5}
              dark="#166534"
              stripe="#fefce8"
            />
          </g>
        ) : null}

        {grownTo(p, 72) ? (
          <g opacity={appear(p, 72, 8)}>
            <Blade
              x={100}
              height={h(0.82)}
              lean={-1.2}
              width={10 + size * 4}
              dark="#14532d"
              stripe="#ecfdf5"
            />
            <Blade
              x={140}
              height={h(0.8)}
              lean={1.15}
              width={10 + size * 4}
              dark="#15803d"
              stripe="#fef9c3"
            />
          </g>
        ) : null}

        {grownTo(p, 88) ? (
          <g opacity={appear(p, 88, 6)}>
            <Blade
              x={120}
              height={h(1.05)}
              lean={0.1}
              width={13 + size * 5}
              dark="#166534"
              stripe="#fffbeb"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#fef08a" />
    </g>
  )
}
