/** Shared flower / bud decorations for plant species art. */

import { PlantPart } from "@/components/plants/animation"

type Point = { cx: number; cy: number; size?: number }

type LeafProps = {
  /** Stem attachment point. */
  cx: number
  cy: number
  /** Negative leans left, positive leans right. */
  lean?: number
  /** Overall scale of the blade. */
  size?: number
  fill?: string
  /** Midrib / vein tint. */
  vein?: string
  /** Optional darker half for volume. */
  shade?: string
}

/**
 * Ovate leaf with petiole collar, shaded blade, midrib, and side veins.
 * Local origin = stem attachment; blade grows upward (−Y).
 */
export function Leaf({
  cx,
  cy,
  lean = -1,
  size = 1,
  fill = "#82C878",
  vein = "#14532d",
  shade,
}: LeafProps) {
  const angle = lean * 46
  const shadeFill = shade ?? "rgba(15, 23, 42, 0.28)"

  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) rotate(${angle}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        {/* Petiole stub flush to the stem */}
        <ellipse cx="0" cy="-1.2" rx="2.6" ry="2.1" fill={vein} opacity={0.6} />
        <path
          d="M0 -1 C0.4 -3 0.2 -5 0 -7"
          stroke={vein}
          strokeWidth="1.85"
          fill="none"
          strokeLinecap="round"
          opacity={0.75}
        />

        {/* Blade — asymmetric ovate with soft serrated margin */}
        <path
          d="M0 -5
           C-3.6 -6.2 -8.2 -7.8 -11.2 -12.5
           C-13.8 -17 -14.8 -22.5 -13.2 -28
           C-12.2 -31.5 -10.4 -33.2 -9.2 -35.5
           C-11 -36.8 -10.5 -39.5 -8 -41
           C-5.5 -42.8 -3.2 -44.5 -1.2 -46.2
           C-0.4 -47.2 -0.1 -47.8 0 -48.5
           C0.6 -47.4 1.8 -46 3.4 -44.2
           C5.8 -41.5 8.2 -39.5 9.6 -36.5
           C11.2 -33.5 13.8 -31.8 14.2 -28
           C14.8 -22 13.6 -16.5 11.4 -12.2
           C9.2 -8.2 4.4 -5.8 0 -5 Z"
          fill={fill}
        />

        {/* Cool-side shade for volume */}
        <path
          d="M0 -5
           C-3.6 -6.2 -8.2 -7.8 -11.2 -12.5
           C-13.8 -17 -14.8 -22.5 -13.2 -28
           C-12.2 -31.5 -10.4 -33.2 -9.2 -35.5
           C-11 -36.8 -10.5 -39.5 -8 -41
           C-5.5 -42.8 -3.2 -44.5 -1.2 -46.2
           C-0.4 -47.2 -0.1 -47.8 0 -48.5
           C0 -34 0.5 -16 0 -5 Z"
          fill={shadeFill}
        />

        {/* Warm tip / sunlit wash */}
        <path
          d="M1 -30 C4 -34 5 -40 2 -45 C0.5 -42 -0.5 -38 1 -30 Z"
          fill="rgba(255,255,255,0.16)"
        />

        {/* Specular rim */}
        <path
          d="M2 -9 C6.5 -12 10.5 -19 11 -26 C11.2 -32 8 -37 4 -41"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="1.55"
          fill="none"
          strokeLinecap="round"
        />

        {/* Curved midrib */}
        <path
          d="M0 -6.5 C-1 -16 -0.6 -29 0.8 -46"
          stroke={vein}
          strokeWidth="1.55"
          fill="none"
          strokeLinecap="round"
          opacity={0.7}
        />

        {/* Pinnate veins — bold enough to read at UI size */}
        <path
          d="M-0.6 -12 C-4.8 -14.5 -8 -18 -9.5 -22.5"
          stroke={vein}
          strokeWidth="1.15"
          fill="none"
          strokeLinecap="round"
          opacity={0.58}
        />
        <path
          d="M0 -17.5 C5 -20.5 8.2 -24.5 9.8 -29"
          stroke={vein}
          strokeWidth="1.15"
          fill="none"
          strokeLinecap="round"
          opacity={0.58}
        />
        <path
          d="M-0.3 -24 C-4.2 -27 -6.8 -31 -7.4 -35"
          stroke={vein}
          strokeWidth="1"
          fill="none"
          strokeLinecap="round"
          opacity={0.5}
        />
        <path
          d="M0.4 -30 C4.2 -33 6.4 -36.5 7 -40"
          stroke={vein}
          strokeWidth="0.95"
          fill="none"
          strokeLinecap="round"
          opacity={0.48}
        />
        <path
          d="M0.2 -36.5 C-2.8 -39 -4.2 -41.5 -4.4 -44"
          stroke={vein}
          strokeWidth="0.8"
          fill="none"
          strokeLinecap="round"
          opacity={0.4}
        />
        {/* Tiny tertiary forks */}
        <path
          d="M-5.5 -16 C-7 -17.5 -7.8 -19 -8.2 -20.5"
          stroke={vein}
          strokeWidth="0.55"
          fill="none"
          opacity={0.35}
        />
        <path
          d="M5.5 -22 C7 -23.5 8 -25 8.4 -26.5"
          stroke={vein}
          strokeWidth="0.55"
          fill="none"
          opacity={0.35}
        />
      </PlantPart>
    </g>
  )
}

/** Broad ivy / maple-ish leaf with three soft lobes. */
export function LobedLeaf({
  cx,
  cy,
  lean = -1,
  size = 1,
  fill = "#84cc16",
  vein = "#3f6212",
}: Omit<LeafProps, "shade">) {
  const angle = lean * 38

  return (
    <g
      className="plant-leaf"
      transform={`translate(${cx} ${cy}) rotate(${angle}) scale(${size})`}
    >
      <PlantPart kind="leaf" lean={lean}>
        <path
          d="M0 -3
           C-5.5 -4.5 -10 -7.5 -11 -13
           C-15.5 -11.5 -18 -15.5 -15.5 -20
           C-17 -24.5 -13.5 -28.5 -9 -30.5
           C-6 -34.5 -2.5 -36.5 0 -38.5
           C2.5 -36.5 6 -34.5 9 -30.5
           C13.5 -28.5 17 -24.5 15.5 -20
           C18 -15.5 15.5 -11.5 11 -13
           C10 -7.5 5.5 -4.5 0 -3 Z"
          fill={fill}
        />
        <path
          d="M0 -3 C-5.5 -4.5 -10 -7.5 -11 -13 C-15.5 -11.5 -18 -15.5 -15.5 -20 C-17 -24.5 -13.5 -28.5 -9 -30.5 C-6 -34.5 -2.5 -36.5 0 -38.5 C0 -24 0 -10 0 -3 Z"
          fill="rgba(15, 23, 42, 0.24)"
        />
        <path
          d="M2 -10 C6 -14 8 -20 7 -26"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M0 -4 C0 -14 0 -24 0 -36"
          stroke={vein}
          strokeWidth="1.45"
          fill="none"
          strokeLinecap="round"
          opacity={0.62}
        />
        <path
          d="M0 -13 C-6 -15.5 -10 -19 -12 -23"
          stroke={vein}
          strokeWidth="1.05"
          fill="none"
          opacity={0.5}
        />
        <path
          d="M0 -13 C6 -15.5 10 -19 12 -23"
          stroke={vein}
          strokeWidth="1.05"
          fill="none"
          opacity={0.5}
        />
        <path
          d="M0 -22 C-4 -24.5 -6.5 -27.5 -7.5 -30"
          stroke={vein}
          strokeWidth="0.85"
          fill="none"
          opacity={0.42}
        />
        <path
          d="M0 -22 C4 -24.5 6.5 -27.5 7.5 -30"
          stroke={vein}
          strokeWidth="0.85"
          fill="none"
          opacity={0.42}
        />
      </PlantPart>
    </g>
  )
}

/** Heart-shaped clover leaflet. */
export function CloverLeaflet({
  angle,
  fill,
  vein = "#14532d",
}: {
  angle: number
  fill: string
  vein?: string
}) {
  return (
    <g transform={`rotate(${angle})`}>
      <path
        d="M0 -1
           C-4 -6 -9 -5 -9 0
           C-9 4 -5 7 0 10
           C5 7 9 4 9 0
           C9 -5 4 -6 0 -1 Z"
        fill={fill}
      />
      <path
        d="M0 -1 C-4 -6 -9 -5 -9 0 C-9 4 -5 7 0 10 C0 6 0 2 0 -1 Z"
        fill="rgba(15, 23, 42, 0.16)"
      />
      <path
        d="M0 0 C0 3 0 6 0 9"
        stroke={vein}
        strokeWidth="0.7"
        fill="none"
        opacity={0.45}
      />
    </g>
  )
}

type FlowerStemProps = {
  /** Main trunk x the pedicel grows from. */
  trunkX?: number
  /** Override attachment on the plant body. */
  attach?: { x: number; y: number }
  stemColor?: string
  /** Hide pedicel when the bloom is already flush on a spike/head. */
  stem?: boolean
}

/** Axil on the trunk — blooms unfurl from here, not mid-air. */
function bloomAxil(
  cx: number,
  cy: number,
  size: number,
  trunkX = 120,
  attach?: { x: number; y: number },
) {
  const side = Math.sign(cx - trunkX) || (cx >= trunkX ? 1 : -1)
  return {
    ax: attach?.x ?? trunkX + side * 5,
    ay: attach?.y ?? cy + Math.max(12, size * 1.45),
    side,
  }
}

/** Tiny pedicel from plant body → flower base (drawn outside sway). */
function FlowerPedicel({
  cx,
  cy,
  size,
  trunkX = 120,
  attach,
  stemColor = "#4d7c0f",
}: {
  cx: number
  cy: number
  size: number
} & FlowerStemProps) {
  const { ax, ay, side } = bloomAxil(cx, cy, size, trunkX, attach)
  const headY = cy + size * 0.4
  // Keep a little sideways bend even on near-center blooms so the pedicel
  // doesn’t disappear into the thick trunk stroke.
  const bend = side * Math.max(3, Math.abs(cx - ax) * 0.28 + 2.5)
  const midX = ax + (cx - ax) * 0.55 + bend * 0.25
  const midY = (ay + headY) / 2 + 1.5
  const width = Math.max(2.1, size * 0.3)

  return (
    <g aria-hidden>
      {/* Axil collar on the plant body */}
      <circle cx={ax} cy={ay} r={width * 0.75} fill={stemColor} />
      <path
        d={`M${ax} ${ay} Q${midX} ${midY} ${cx} ${headY}`}
        fill="none"
        stroke={stemColor}
        strokeWidth={width}
        strokeLinecap="round"
      />
      {/* Soft highlight so the pedicel reads against foliage */}
      <path
        d={`M${ax + side * 0.45} ${ay - 0.4} Q${midX + side * 0.3} ${midY - 0.5} ${cx + side * 0.15} ${headY - 0.35}`}
        fill="none"
        stroke="rgba(190, 242, 100, 0.5)"
        strokeWidth={Math.max(0.8, width * 0.38)}
        strokeLinecap="round"
      />
    </g>
  )
}

export function FlowerBud({
  cx,
  cy,
  size = 5,
  petal = "#f9a8d4",
  tip = "#fda4af",
  trunkX = 120,
  attach,
  stemColor = "#4d7c0f",
  stem = true,
}: Point & { petal?: string; tip?: string } & FlowerStemProps) {
  const { ax, ay } = bloomAxil(cx, cy, size, trunkX, attach)
  return (
    <g transform={`translate(${ax} ${ay})`}>
      <PlantPart kind="flower">
        <g transform={`translate(${-ax} ${-ay})`}>
          {stem ? (
            <FlowerPedicel
              cx={cx}
              cy={cy}
              size={size}
              trunkX={trunkX}
              attach={attach}
              stemColor={stemColor}
            />
          ) : null}
          <g transform={`translate(${cx} ${cy})`}>
            <g>
              <ellipse
                cx="0"
                cy={-size * 0.15}
                rx={size * 0.55}
                ry={size * 0.85}
                fill={petal}
              />
              <ellipse
                cx="0"
                cy={-size * 0.45}
                rx={size * 0.28}
                ry={size * 0.4}
                fill={tip}
              />
            </g>
          </g>
        </g>
      </PlantPart>
    </g>
  )
}

export function PetalBloom({
  cx,
  cy,
  size = 7,
  petals = 5,
  petal = "#f472b6",
  alt,
  center = "#fff7ed",
  trunkX = 120,
  attach,
  stemColor = "#4d7c0f",
  stem = true,
}: Point & {
  petals?: number
  petal?: string
  alt?: string
  center?: string
} & FlowerStemProps) {
  const step = 360 / petals
  const second = alt ?? petal
  const { ax, ay } = bloomAxil(cx, cy, size, trunkX, attach)
  return (
    <g transform={`translate(${ax} ${ay})`}>
      <PlantPart kind="flower">
        <g transform={`translate(${-ax} ${-ay})`}>
          {stem ? (
            <FlowerPedicel
              cx={cx}
              cy={cy}
              size={size}
              trunkX={trunkX}
              attach={attach}
              stemColor={stemColor}
            />
          ) : null}
          <g transform={`translate(${cx} ${cy})`}>
            <g>
              {Array.from({ length: petals }, (_, index) => {
                const angle = index * step
                return (
                  <ellipse
                    key={angle}
                    cx="0"
                    cy={-size * 0.5}
                    rx={size * 0.34}
                    ry={size * 0.56}
                    fill={index % 2 === 0 ? petal : second}
                    transform={`rotate(${angle})`}
                  />
                )
              })}
              <circle r={size * 0.28} fill={center} />
            </g>
          </g>
        </g>
      </PlantPart>
    </g>
  )
}

export function DaisyBloom({
  cx,
  cy,
  size = 6,
  petal = "#fef3c7",
  center = "#f59e0b",
  trunkX = 120,
  attach,
  stemColor = "#4d7c0f",
  stem = true,
}: Point & { petal?: string; center?: string } & FlowerStemProps) {
  const { ax, ay } = bloomAxil(cx, cy, size, trunkX, attach)
  return (
    <g transform={`translate(${ax} ${ay})`}>
      <PlantPart kind="flower">
        <g transform={`translate(${-ax} ${-ay})`}>
          {stem ? (
            <FlowerPedicel
              cx={cx}
              cy={cy}
              size={size}
              trunkX={trunkX}
              attach={attach}
              stemColor={stemColor}
            />
          ) : null}
          <g transform={`translate(${cx} ${cy})`}>
            <g>
              {Array.from({ length: 8 }, (_, index) => {
                const angle = index * 45
                return (
                  <ellipse
                    key={angle}
                    cx="0"
                    cy={-size * 0.55}
                    rx={size * 0.22}
                    ry={size * 0.5}
                    fill={petal}
                    transform={`rotate(${angle})`}
                  />
                )
              })}
              <circle r={size * 0.32} fill={center} />
            </g>
          </g>
        </g>
      </PlantPart>
    </g>
  )
}

export function BellBloom({
  cx,
  cy,
  size = 6,
  petal = "#c4b5fd",
  mouth = "#ede9fe",
  trunkX = 120,
  attach,
  stemColor = "#4d7c0f",
  stem = true,
}: Point & { petal?: string; mouth?: string } & FlowerStemProps) {
  const { ax, ay } = bloomAxil(cx, cy, size, trunkX, attach)
  return (
    <g transform={`translate(${ax} ${ay})`}>
      <PlantPart kind="flower">
        <g transform={`translate(${-ax} ${-ay})`}>
          {stem ? (
            <FlowerPedicel
              cx={cx}
              cy={cy}
              size={size}
              trunkX={trunkX}
              attach={attach}
              stemColor={stemColor}
            />
          ) : null}
          <g transform={`translate(${cx} ${cy})`}>
            <g>
              <path
                d={`M${-size * 0.45} ${-size * 0.2}
             Q0 ${-size * 1.15} ${size * 0.45} ${-size * 0.2}
             Q${size * 0.55} ${size * 0.35} 0 ${size * 0.45}
             Q${-size * 0.55} ${size * 0.35} ${-size * 0.45} ${-size * 0.2} Z`}
                fill={petal}
              />
              <ellipse
                cx="0"
                cy={size * 0.28}
                rx={size * 0.38}
                ry={size * 0.18}
                fill={mouth}
              />
            </g>
          </g>
        </g>
      </PlantPart>
    </g>
  )
}

export function PollenDots({
  dots,
}: {
  dots: Array<{ cx: number; cy: number; r?: number; fill?: string }>
}) {
  return (
    <g className="plant-pop" aria-hidden>
      <PlantPart kind="pop">
        {dots.map((dot, index) => (
          <circle
            key={`${dot.cx}-${dot.cy}-${index}`}
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r ?? 1.6}
            fill={dot.fill ?? "#fde68a"}
            opacity={0.9}
          />
        ))}
      </PlantPart>
    </g>
  )
}
