import { cn } from "cn"

type PlantitoBrandProps = {
  className?: string
  /** Larger wordmark for login / hero moments */
  size?: "sm" | "md" | "lg" | "xl"
  /** Use deeper accents on light backgrounds */
  tone?: "on-dark" | "on-light"
}

const sizeClass = {
  sm: "text-xs tracking-[0.2em]",
  md: "text-sm tracking-[0.22em]",
  lg: "text-base tracking-[0.24em] sm:text-lg",
  xl: "text-2xl tracking-[0.28em] sm:text-3xl",
} as const

/** Uppercase PLANTITO wordmark with cyan/lime split accent. */
export function PlantitoBrand({
  className,
  size = "sm",
  tone = "on-dark",
}: PlantitoBrandProps) {
  const planClass = tone === "on-light" ? "text-cyan-600" : "text-cyan-300"
  const titoClass = tone === "on-light" ? "text-lime-600" : "text-lime-400"

  return (
    <span
      aria-label="Plantito"
      className={cn(
        "inline-flex items-baseline font-brand font-semibold uppercase",
        sizeClass[size],
        className
      )}
    >
      <span className={planClass}>Plan</span>
      <span className={titoClass}>tito</span>
    </span>
  )
}
