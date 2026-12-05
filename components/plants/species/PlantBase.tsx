import { useId } from "react"

/** Soften / deepen a hex fill for ceramic bevels. */
function tone(hex: string, amount: number) {
  const raw = hex.replace("#", "")
  if (raw.length !== 6) return hex
  const n = Number.parseInt(raw, 16)
  if (Number.isNaN(n)) return hex
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount))
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount))
  const b = Math.max(0, Math.min(255, (n & 255) + amount))
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
}

/** Ground shadow + pot body — draw before the canopy. */
export function PlantPot({ pot = "#5f7a56" }: { pot?: string }) {
  const uid = useId().replace(/:/g, "")
  const bodyGrad = `pot-body-${uid}`
  const glossGrad = `pot-gloss-${uid}`
  const shade = tone(pot, -28)
  const mid = tone(pot, -8)
  const lit = tone(pot, 22)
  const rimDark = tone(pot, -38)

  return (
    <g className="plant-base-pot">
      <defs>
        {/* Cylinder lighting: cool shade → lit face → deep edge */}
        <linearGradient
          id={bodyGrad}
          x1="78"
          y1="198"
          x2="158"
          y2="236"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={shade} />
          <stop offset="28%" stopColor={mid} />
          <stop offset="48%" stopColor={lit} />
          <stop offset="72%" stopColor={pot} />
          <stop offset="100%" stopColor={shade} />
        </linearGradient>
        <linearGradient
          id={glossGrad}
          x1="96"
          y1="200"
          x2="118"
          y2="232"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="rgba(255,255,255,0.38)" />
          <stop offset="55%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>

      {/* Soft cast shadow — offset to suggest a key light from upper-left */}
      <ellipse
        cx="126"
        cy="244"
        rx="42"
        ry="5.2"
        fill="rgba(0,0,0,0.16)"
      />
      <ellipse
        cx="122"
        cy="241.2"
        rx="34"
        ry="3.4"
        fill="rgba(0,0,0,0.28)"
      />
      {/*
        Contact core centered on the pot bottom (~239.3) so the darkest
        band hugs the base — avoids a float look from a shadow whose
        opaque center sits too low.
      */}
      <ellipse cx="120" cy="239.5" rx="28" ry="2.2" fill="rgba(0,0,0,0.55)" />

      {/* Rear rim lip — peeks behind soil for thickness */}
      <ellipse cx="120" cy="196.2" rx="35.5" ry="6.2" fill={rimDark} />
      <ellipse
        cx="120"
        cy="195.4"
        rx="33.5"
        ry="4.8"
        fill={tone(pot, -18)}
        opacity={0.9}
      />

      {/* Pot body (front face) */}
      <path
        d="M86 198 L154 198 L147 237.8 Q120 240.8 93 237.8 Z"
        fill={`url(#${bodyGrad})`}
      />

      {/* Bottom foot bevel */}
      <path
        d="M93.5 233.5 Q120 236.8 146.5 233.5 L147 237.8 Q120 240.8 93 237.8 Z"
        fill="rgba(0,0,0,0.28)"
      />

      {/* Left occlusion crease */}
      <path
        d="M88 200 L93 236.5 Q90.5 237.2 93 237.8 L86 198 Z"
        fill="rgba(0,0,0,0.22)"
      />

      {/* Specular band on the lit cheek */}
      <path
        d="M100 201 L112 201 L108.5 232 L98.5 230.5 Z"
        fill={`url(#${glossGrad})`}
        opacity={0.85}
      />

      {/* Thin right rim catch-light */}
      <path
        d="M148 202 L152.5 200 L147 236.5 L144.5 234.5 Z"
        fill="rgba(255,255,255,0.12)"
      />
    </g>
  )
}

/** Rim + soil — draw after the canopy so the stem base is masked cleanly. */
export function PlantSoil({ rim = "#b7d6a4" }: { rim?: string }) {
  const rimLit = tone(rim, 18)
  const rimShade = tone(rim, -24)

  return (
    <g className="plant-base-soil">
      {/* Outer ceramic lip */}
      <ellipse cx="120" cy="198" rx="34" ry="5.5" fill={rimShade} />
      <ellipse cx="120" cy="197.2" rx="33.2" ry="4.8" fill={rim} />
      {/* Front-facing rim highlight */}
      <ellipse
        cx="120"
        cy="199.1"
        rx="31"
        ry="2.4"
        fill={rimLit}
        opacity={0.85}
      />
      <ellipse
        cx="112"
        cy="196.4"
        rx="14"
        ry="2.1"
        fill="rgba(255,255,255,0.28)"
      />

      {/* Recessed soil bowl */}
      <ellipse cx="120" cy="196" rx="28" ry="4.2" fill="#1c1917" />
      <ellipse cx="120" cy="195.2" rx="24" ry="3.2" fill="#292524" />
      {/* Soft soil highlight (sun side) */}
      <ellipse
        cx="112"
        cy="194.6"
        rx="10"
        ry="1.6"
        fill="rgba(255,255,255,0.08)"
      />
    </g>
  )
}

/** Full pot stack (shadow → body → rim → soil). Prefer Pot/Soil sandwich around canopy. */
export function PlantBase({
  pot = "#5f7a56",
  rim = "#b7d6a4",
}: {
  pot?: string
  rim?: string
}) {
  return (
    <g className="plant-base">
      <PlantPot pot={pot} />
      <PlantSoil rim={rim} />
    </g>
  )
}
