import { useId } from "react"

type PayYamanLogoProps = {
  className?: string
  title?: string
}

/** Circular Plantito mark only — no wordmark. */
export function PayYamanLogo({
  className,
  title = "Plantito",
}: PayYamanLogoProps) {
  const reactId = useId().replace(/:/g, "")
  const ringId = `pay-yaman-ring-${reactId}`
  const pId = `pay-yaman-p-${reactId}`
  const titleId = `pay-yaman-logo-title-${reactId}`

  return (
    <svg
      aria-labelledby={titleId}
      className={className}
      role="img"
      viewBox="0 0 300 300"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title id={titleId}>{title}</title>

      <defs>
        <linearGradient id={ringId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="50%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#84CC16" />
        </linearGradient>

        <linearGradient id={pId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>

      <circle
        cx="150"
        cy="150"
        r="138"
        fill="#0F172A"
        stroke={`url(#${ringId})`}
        strokeWidth="6"
      />

      <circle
        cx="150"
        cy="150"
        r="126"
        fill="none"
        stroke="#334155"
        strokeWidth="1.5"
      />

      <path
        d="M99 70 H162 C194 70 213 88 213 116 C213 145 192 163 160 163 H128 V205 H99 Z M128 99 V134 H158 C173 134 184 127 184 116 C184 105 173 99 158 99 Z"
        fill={`url(#${pId})`}
        fillRule="evenodd"
      />

      <path
        d="M106 194 L132 170 L150 182 L194 139"
        fill="none"
        stroke="#A3E635"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M174 139 H194 V159"
        fill="none"
        stroke="#A3E635"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
