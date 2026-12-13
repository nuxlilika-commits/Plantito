import { cn } from "cn"

export type UserFlowStep = {
  label: string
}

type UserFlowStepsProps = {
  steps: readonly UserFlowStep[]
  /** 1-based index of the current step (completed steps are those before it). */
  current: number
  className?: string
}

/**
 * Numbered step strip for money flows (deposit / withdraw).
 * Keeps the path obvious for middle-aged and elderly users.
 */
export function UserFlowSteps({
  steps,
  current,
  className,
}: UserFlowStepsProps) {
  const clamped = Math.min(Math.max(current, 1), steps.length)

  return (
    <ol
      aria-label="Steps"
      className={cn(
        "grid gap-2 rounded-2xl bg-slate-800/70 px-3 py-3 ring-1 ring-slate-700/55",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
    >
      {steps.map((step, index) => {
        const number = index + 1
        const done = number < clamped
        const active = number === clamped

        return (
          <li
            key={step.label}
            aria-current={active ? "step" : undefined}
            className="flex min-w-0 flex-col items-center gap-1.5 text-center"
          >
            <span
              className={cn(
                "flex size-8 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                done && "bg-lime-400 text-slate-950",
                active && "bg-lime-400 text-slate-950 ring-2 ring-lime-300/50",
                !done && !active && "bg-slate-950/50 text-slate-400",
              )}
            >
              {number}
            </span>
            <span
              className={cn(
                "max-w-full text-[12px] leading-tight font-medium",
                active || done ? "text-slate-100" : "text-slate-500",
              )}
            >
              {step.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
