import { cn } from "cn"

type PlantitoBrandProps = {
  className?: string
  /** Larger wordmark for login / hero moments */
  size?: "sm" | "md" | "lg" | "xl"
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
}: PlantitoBrandProps) {
  return (
    <span
      aria-label="Plantito"
      className={cn(
        "inline-flex items-baseline font-brand font-semibold uppercase",
        sizeClass[size],
        className
      )}
    >
      <span className="text-cyan-300">Plan</span>
      <span className="text-lime-400">tito</span>
    </span>
  )
}
