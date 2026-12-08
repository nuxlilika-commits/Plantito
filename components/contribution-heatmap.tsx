"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { format } from "date-fns"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

function useCanHover() {
  const [canHover, setCanHover] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(hover: hover) and (pointer: fine)")
    const sync = () => setCanHover(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  return canHover
}

const WEEKDAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""] as const
const MANILA_TZ = "Asia/Manila"

export type ContributionLevelScale = readonly [
  string,
  string,
  string,
  string,
  string,
]

export const LIME_CONTRIBUTION_LEVELS = [
  "bg-slate-800",
  "bg-lime-800",
  "bg-lime-600",
  "bg-lime-400",
  "bg-lime-200",
] as const satisfies ContributionLevelScale

export const CYAN_CONTRIBUTION_LEVELS = [
  "bg-slate-800",
  "bg-cyan-800",
  "bg-cyan-600",
  "bg-cyan-400",
  "bg-cyan-200",
] as const satisfies ContributionLevelScale

export const ROSE_CONTRIBUTION_LEVELS = [
  "bg-slate-800",
  "bg-rose-800",
  "bg-rose-600",
  "bg-rose-400",
  "bg-rose-200",
] as const satisfies ContributionLevelScale

function manilaDateKey(date: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: MANILA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function dayKeyToLocalDate(key: string) {
  const [year, month, day] = key.split("-").map(Number)
  return new Date(year!, month! - 1, day!)
}

function addDays(date: Date, amount: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

/** Build a Sunday-start week grid ending on this Manila week. */
export function buildContributionWeeks(weekCount: number) {
  const today = dayKeyToLocalDate(manilaDateKey())
  const endSunday = addDays(today, -today.getDay())
  const start = addDays(endSunday, -(weekCount - 1) * 7)
  const weeks: Date[][] = []

  for (let week = 0; week < weekCount; week += 1) {
    const column: Date[] = []
    for (let day = 0; day < 7; day += 1) {
      column.push(addDays(start, week * 7 + day))
    }
    weeks.push(column)
  }

  return { weeks, today }
}

export function manilaDayKeyFromIso(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return manilaDateKey(date)
}

function intensityLevel(value: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || max <= 0) return 0
  if (max <= 2) return value >= max ? 4 : value === 1 ? 2 : 3
  const ratio = value / max
  if (ratio <= 0.25) return 1
  if (ratio <= 0.5) return 2
  if (ratio <= 0.75) return 3
  return 4
}

function monthLabels(weeks: Date[][]) {
  const labels: { index: number; label: string }[] = []
  let lastMonth = -1
  weeks.forEach((week, index) => {
    const month = week[0]?.getMonth() ?? -1
    if (month !== lastMonth) {
      labels.push({
        index,
        label: format(week[0]!, "MMM"),
      })
      lastMonth = month
    }
  })
  return labels
}

function HeatmapDayCell({
  dayLabel,
  valueLabel,
  levelClass,
  canHover,
  open,
  onOpenChange,
}: {
  dayLabel: string
  valueLabel: string
  levelClass: string
  canHover: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Tooltip
      open={open}
      onOpenChange={onOpenChange}
      disableHoverableContent={!canHover}
    >
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${dayLabel}: ${valueLabel}`}
          onClick={
            canHover
              ? undefined
              : (event) => {
                  event.preventDefault()
                  onOpenChange(!open)
                }
          }
          className={`size-2.5 rounded-[2px] ${levelClass} outline-none ring-cyan-400/40 transition-[box-shadow] focus-visible:ring-1 ${
            canHover ? "hover:ring-1" : ""
          }`}
        />
      </TooltipTrigger>
      <TooltipContent
        side="top"
        className="border-slate-700 bg-slate-900 text-slate-100"
      >
        <p className="font-medium">{valueLabel}</p>
        <p className="text-slate-400">{dayLabel}</p>
      </TooltipContent>
    </Tooltip>
  )
}

export function ContributionHeatmap({
  values,
  label,
  levels,
  weeks = 26,
  emptyLabel = "No activity",
  formatCell,
  formatTotal,
  showLegend = true,
  className,
}: {
  values: Record<string, number>
  label: string
  levels: ContributionLevelScale
  weeks?: number
  emptyLabel?: string
  formatCell: (value: number) => string
  formatTotal?: (total: number) => string
  showLegend?: boolean
  className?: string
}) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const canHover = useCanHover()
  const [openKey, setOpenKey] = useState<string | null>(null)
  const { weeks: grid, today } = useMemo(
    () => buildContributionWeeks(weeks),
    [weeks],
  )
  const max = useMemo(
    () => Object.values(values).reduce((peak, value) => Math.max(peak, value), 0),
    [values],
  )
  const total = useMemo(
    () => Object.values(values).reduce((sum, value) => sum + value, 0),
    [values],
  )
  const labels = useMemo(() => monthLabels(grid), [grid])
  const totalText = formatTotal
    ? formatTotal(total)
    : `${total} total · last ${weeks}w`

  useEffect(() => {
    const node = scrollerRef.current
    if (!node) return
    node.scrollLeft = node.scrollWidth
  }, [values, grid])

  useEffect(() => {
    if (canHover) setOpenKey(null)
  }, [canHover])

  return (
    <div className={className ?? "space-y-2"}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">
          {label}
        </p>
        <p className="font-mono text-[0.65rem] text-slate-500 tabular-nums">
          {total > 0 ? totalText : `${emptyLabel} · last ${weeks}w`}
        </p>
      </div>

      <div ref={scrollerRef} className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1">
          <div className="flex flex-col gap-1 pt-3">
            {WEEKDAY_LABELS.map((weekday, dayIndex) => (
              <div
                key={`${label}-weekday-${dayIndex}`}
                className="flex h-2.5 items-center justify-end pr-1 text-[0.55rem] leading-none text-slate-500"
              >
                {weekday}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <div className="relative h-3">
              {labels.map((entry) => (
                <span
                  key={`${label}-month-${entry.index}-${entry.label}`}
                  className="absolute top-0 text-[0.55rem] leading-none text-slate-500"
                  style={{ left: `${entry.index * 0.875}rem` }}
                >
                  {entry.label}
                </span>
              ))}
            </div>

            <div className="flex gap-1">
              {grid.map((week, weekIndex) => (
                <div key={`${label}-week-${weekIndex}`} className="flex flex-col gap-1">
                  {week.map((date) => {
                    const key = format(date, "yyyy-MM-dd")
                    const value = values[key] ?? 0
                    const future = date > today
                    const level = future ? 0 : intensityLevel(value, max)
                    const levelClass = levels[level]
                    const dayLabel = format(date, "MMM d, yyyy")
                    const valueLabel = formatCell(value)
                    const cellKey = `${label}-${key}`

                    if (future) {
                      return (
                        <span
                          key={cellKey}
                          aria-hidden="true"
                          className="size-2.5 rounded-[2px] bg-transparent"
                        />
                      )
                    }

                    return (
                      <HeatmapDayCell
                        key={cellKey}
                        dayLabel={dayLabel}
                        valueLabel={valueLabel}
                        levelClass={levelClass}
                        canHover={canHover}
                        open={openKey === cellKey}
                        onOpenChange={(nextOpen) =>
                          setOpenKey(nextOpen ? cellKey : null)
                        }
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showLegend ? (
        <div className="flex items-center justify-end gap-1.5 text-[0.55rem] text-slate-500">
          <span>Less</span>
          {levels.map((levelClass, index) => (
            <span
              key={`${label}-legend-${index}`}
              aria-hidden="true"
              className={`size-2.5 rounded-[2px] ${levelClass}`}
            />
          ))}
          <span>More</span>
        </div>
      ) : null}
    </div>
  )
}
