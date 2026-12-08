"use client"

import { cn } from "cn"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type StatCardProps = {
  value: string
  label: string
  tip?: string
  split?: "30/70" | "50/50"
  selected?: boolean
  onClick?: () => void
}

function StatCardBody({
  value,
  label,
  split,
}: {
  value: string
  label: string
  split: "30/70" | "50/50"
}) {
  return (
    <div
      className={cn(
        "grid min-h-20 items-center",
        split === "50/50" ? "grid-cols-2" : "grid-cols-[30%_70%]",
      )}
    >
      <p
        className={cn(
          "min-w-0 px-1.5 text-center leading-none font-semibold tracking-tight text-slate-50 tabular-nums sm:px-2",
          value.length > 6
            ? "text-lg sm:text-xl"
            : value.length > 4
              ? "text-xl sm:text-2xl"
              : "text-4xl",
        )}
      >
        {value}
      </p>
      <p className="min-w-0 border-l border-slate-800/80 px-3 text-sm leading-snug text-slate-400">
        {label}
      </p>
    </div>
  )
}

export function StatCard({
  value,
  label,
  tip,
  split = "30/70",
  selected = false,
  onClick,
}: StatCardProps) {
  const cardClassName = cn(
    "min-w-0 rounded-xl bg-slate-950/55 text-slate-100 ring-1 transition-[ring-color,background-color] duration-200",
    selected
      ? "bg-cyan-400/10 ring-cyan-400/40"
      : "ring-slate-800/80 hover:bg-slate-900/70 hover:ring-cyan-400/25",
    onClick &&
      "cursor-pointer focus-visible:ring-2 focus-visible:ring-cyan-400/40 focus-visible:outline-none",
  )

  const body = <StatCardBody value={value} label={label} split={split} />

  const card = onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(cardClassName, "w-full text-left")}
    >
      {body}
    </button>
  ) : (
    <div
      className={cardClassName}
      tabIndex={tip ? 0 : undefined}
    >
      {body}
    </div>
  )

  if (!tip) return card

  return (
    <Tooltip>
      <TooltipTrigger asChild>{card}</TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={8}
        className="border-0 bg-slate-100 px-3 py-2 text-slate-950 shadow-lg"
      >
        <p className="text-sm font-semibold tabular-nums">{tip}</p>
      </TooltipContent>
    </Tooltip>
  )
}
