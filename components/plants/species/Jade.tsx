import { PlantPart } from "@/components/plants/animation"

import { Canopy } from "./Canopy"
import { PlantPot, PlantSoil } from "./PlantBase"
import { appear, grownTo, partSize, pct } from "./growth"
import type { PlantSpeciesVisualProps } from "./types"

function CoinLeaf({
  cx,
  cy,
  lean,
  size,
  fill,
  edge,
}: {
  cx: number
  cy: number
  lean: number
  size: number
  fill: string
  edge: string
}) {
  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) rotate(${lean * 28}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean || -1}>
        <ellipse cx={0} cy={-10} rx={9} ry={11} fill={fill} />
        <ellipse
          cx={-2.5}
          cy={-12}
          rx={3.5}
          ry={5}
          fill="rgba(255,255,255,0.22)"
        />
        <ellipse
          cx={0}
          cy={-10}
          rx={9}
          ry={11}
          fill="none"
          stroke={edge}
          strokeWidth={1.2}
          opacity={0.55}
        />
        <path
          d="M0 -1 C0 -3 0.5 -5 0 -7"
          stroke={edge}
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
      </PlantPart>
    </g>
  )
}

/** Chubby coin-leaf jade — thick pads, deep jade greens (not blade succulent). */
export function Jade({ progress }: PlantSpeciesVisualProps) {
  const p = pct(progress)
  const size = partSize(p)
  const seed = appear(p, 0, 6) * (1 - appear(p, 8, 8))
  const trunkH = Math.max(0, p * 0.55)
  const trunkTop = 194 - trunkH

  return (
    <g className="plant-species plant-species--jade">
      <PlantPot pot="#44403c" />

      <Canopy progress={p}>
        {seed > 0.02 ? (
          <g className="plant-pop" opacity={seed}>
            <ellipse
              cx="120"
              cy="194"
              rx={6 + p * 0.04}
              ry={5}
              fill="#059669"
            />
          </g>
        ) : null}

        {grownTo(p, 6) && trunkH > 2 ? (
          <g className="plant-stem">
            <rect
              x={114}
              y={trunkTop}
              width={12}
              height={trunkH}
              rx={4}
              fill="#57534e"
            />
            <rect
              x={116}
              y={trunkTop + 2}
              width={3}
              height={Math.max(2, trunkH - 4)}
              rx={1.5}
              fill="#a8a29e"
              opacity={0.25}
            />
          </g>
        ) : null}

        {grownTo(p, 14) ? (
          <CoinLeaf
            cx={120}
            cy={trunkTop + 8}
            lean={-1}
            size={0.45 + size * 0.35}
            fill="#047857"
            edge="#064e3b"
          />
        ) : null}

        {grownTo(p, 26) ? (
          <g opacity={appear(p, 26, 8)}>
            <CoinLeaf
              cx={120}
              cy={trunkTop + 4}
              lean={1}
              size={0.48 + size * 0.38}
              fill="#10b981"
              edge="#047857"
            />
          </g>
        ) : null}

        {grownTo(p, 40) ? (
          <g opacity={appear(p, 40, 8)}>
            <CoinLeaf
              cx={112}
              cy={trunkTop - 2}
              lean={-1.1}
              size={0.52 + size * 0.4}
              fill="#059669"
              edge="#065f46"
            />
            <CoinLeaf
              cx={128}
              cy={trunkTop}
              lean={1.05}
              size={0.5 + size * 0.38}
              fill="#34d399"
              edge="#047857"
            />
          </g>
        ) : null}

        {grownTo(p, 55) ? (
          <g opacity={appear(p, 55, 8)}>
            <CoinLeaf
              cx={120}
              cy={trunkTop - 10}
              lean={-0.4}
              size={0.58 + size * 0.42}
              fill="#047857"
              edge="#022c22"
            />
            <CoinLeaf
              cx={108}
              cy={trunkTop - 6}
              lean={-1.2}
              size={0.46 + size * 0.35}
              fill="#6ee7b7"
              edge="#059669"
            />
          </g>
        ) : null}

        {grownTo(p, 72) ? (
          <g opacity={appear(p, 72, 8)}>
            <CoinLeaf
              cx={132}
              cy={trunkTop - 12}
              lean={1.15}
              size={0.55 + size * 0.4}
              fill="#10b981"
              edge="#065f46"
            />
            <CoinLeaf
              cx={118}
              cy={trunkTop - 18}
              lean={0.35}
              size={0.6 + size * 0.45}
              fill="#059669"
              edge="#064e3b"
            />
          </g>
        ) : null}

        {grownTo(p, 88) ? (
          <g opacity={appear(p, 88, 6)}>
            <CoinLeaf
              cx={120}
              cy={trunkTop - 26}
              lean={-0.2}
              size={0.68 + size * 0.5}
              fill="#34d399"
              edge="#047857"
            />
            <CoinLeaf
              cx={108}
              cy={trunkTop - 20}
              lean={-1}
              size={0.5 + size * 0.38}
              fill="#a7f3d0"
              edge="#10b981"
            />
            <CoinLeaf
              cx={132}
              cy={trunkTop - 22}
              lean={1}
              size={0.52 + size * 0.4}
              fill="#047857"
              edge="#022c22"
            />
          </g>
        ) : null}
      </Canopy>

      <PlantSoil rim="#6ee7b7" />
    </g>
  )
}
