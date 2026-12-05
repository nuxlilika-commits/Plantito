"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  format,
  isWithinInterval,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
} from "date-fns"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  Info,
  PhilippinePeso,
  ShoppingBag,
  Users,
  type LucideIcon,
} from "lucide-react"
import { type DateRange } from "react-day-picker"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { cn } from "cn"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Calendar } from "@/components/ui/calendar"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  ChartLegend,
  ChartLegendContent,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  type Deposit,
} from "@/lib/mock/deposits"
import type { Member } from "@/lib/mock/members"
import type { Withdrawal } from "@/lib/mock/withdrawals"
import {
  APP_DATA_UPDATED_EVENT,
  loadAdminMembers,
  loadAdminPlantSales,
  loadDepositRequests,
  loadWithdrawalRequests,
} from "@/lib/supabase/data"

type ChartPeriod = "daily" | "weekly" | "monthly"
type ChartMetric = "deposits" | "sales" | "registered"

type DailyPoint = {
  date: string
  label: string
  deposits: number
  sales: number
  registered: number
}

type OverviewData = {
  deposits: Deposit[]
  withdrawals: Withdrawal[]
  members: Member[]
  purchases: Awaited<ReturnType<typeof loadAdminPlantSales>>
}

const emptyOverviewData: OverviewData = {
  deposits: [],
  withdrawals: [],
  members: [],
  purchases: [],
}

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

const countFormatter = new Intl.NumberFormat("en-PH")

function formatPeso(value: number) {
  return pesoFormatter.format(value)
}

function formatCount(value: number) {
  return countFormatter.format(value)
}

const metricMeta: Record<
  ChartMetric,
  {
    label: string
    color: string
  }
> = {
  deposits: {
    label: "Deposits",
    color: "var(--chart-1)",
  },
  sales: {
    label: "Sales",
    color: "var(--chart-4)",
  },
  registered: {
    label: "Registered",
    color: "var(--chart-2)",
  },
}

function dateKey(value: string | null) {
  if (!value) return null
  const date = parseISO(value)
  return Number.isNaN(date.getTime()) ? null : format(date, "yyyy-MM-dd")
}

function createDailySeries(data: OverviewData, today: Date): DailyPoint[] {
  const points = Array.from({ length: 15 }, (_, index) => {
    const date = subDays(today, 14 - index)
    return {
      date: format(date, "yyyy-MM-dd"),
      label: format(date, "MMM d"),
      deposits: 0,
      sales: 0,
      registered: 0,
    }
  })
  const pointsByDate = new Map(points.map((point) => [point.date, point]))

  for (const deposit of data.deposits) {
    if (deposit.status !== "confirmed") continue
    const key = dateKey(deposit.reviewedAt ?? deposit.requestedAt)
    const point = key ? pointsByDate.get(key) : undefined
    if (point) point.deposits += deposit.amount
  }

  for (const purchase of data.purchases) {
    if (purchase.planId !== null && purchase.cycleIndex !== 1) continue
    const key = dateKey(purchase.purchasedAt)
    const point = key ? pointsByDate.get(key) : undefined
    if (point) point.sales += purchase.price
  }

  for (const member of data.members) {
    const joinedKey = dateKey(member.joinedAt)
    const joinedPoint = joinedKey ? pointsByDate.get(joinedKey) : undefined
    if (joinedPoint) joinedPoint.registered += 1
  }

  return points
}

function aggregateDailySeries(
  points: DailyPoint[],
  period: ChartPeriod,
): DailyPoint[] {
  if (period === "daily") return points

  const groups = new Map<string, DailyPoint>()

  for (const point of points) {
    const date = parseISO(point.date)
    const periodStart =
      period === "weekly"
        ? startOfWeek(date, { weekStartsOn: 1 })
        : startOfMonth(date)
    const key = format(periodStart, "yyyy-MM-dd")
    const existing = groups.get(key)

    if (existing) {
      existing.deposits += point.deposits
      existing.sales += point.sales
      existing.registered += point.registered
      continue
    }

    groups.set(key, {
      date: key,
      label:
        period === "weekly"
          ? `Week of ${format(periodStart, "MMM d")}`
          : format(periodStart, "MMM yyyy"),
      deposits: point.deposits,
      sales: point.sales,
      registered: point.registered,
    })
  }

  return Array.from(groups.values())
}

function formatManualDateLabel(range: DateRange | undefined) {
  if (!range?.from) return "Manual Date"
  if (!range.to || range.from.getTime() === range.to.getTime()) {
    return format(range.from, "MMM d, yyyy")
  }
  return `${format(range.from, "MMM d")} – ${format(range.to, "MMM d, yyyy")}`
}

function useIsSmUp() {
  const [isSmUp, setIsSmUp] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(min-width: 640px)")
    const sync = () => setIsSmUp(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  return isSmUp
}

function OverviewDatePicker({
  open,
  desktopOpen,
  onOpenChange,
  dateRange,
  onDateRangeChange,
  dateLabel,
  seriesStart,
  seriesEnd,
  className,
}: {
  open: boolean
  desktopOpen: boolean
  onOpenChange: (open: boolean) => void
  dateRange: DateRange | undefined
  onDateRangeChange: (range: DateRange | undefined) => void
  dateLabel: string
  seriesStart: Date
  seriesEnd: Date
  className?: string
}) {
  const calendarContent = (
    <>
      <PopoverHeader className="border-b border-slate-800 px-3 py-2.5">
        <PopoverTitle className="text-sm text-slate-100">
          Manual Date
        </PopoverTitle>
        <PopoverDescription className="text-xs text-slate-400">
          Choose a custom range for this chart.
        </PopoverDescription>
      </PopoverHeader>
      <Calendar
        mode="range"
        numberOfMonths={1}
        selected={dateRange}
        defaultMonth={dateRange?.from ?? seriesEnd}
        disabled={{ before: seriesStart, after: seriesEnd }}
        onSelect={onDateRangeChange}
        className="rounded-none bg-transparent text-slate-100 [--cell-radius:0.5rem] [&_button[data-range-middle=true]]:bg-cyan-400/10 [&_button[data-range-middle=true]]:text-slate-200 [&_button[data-range-start=true]]:bg-cyan-400/25 [&_button[data-range-start=true]]:text-cyan-100 [&_button[data-range-end=true]]:bg-cyan-400/25 [&_button[data-range-end=true]]:text-cyan-100 [&_button[data-selected-single=true]]:bg-cyan-400/25 [&_button[data-selected-single=true]]:text-cyan-100"
        classNames={{
          range_start:
            "relative isolate z-0 rounded-l-(--cell-radius) bg-cyan-400/10 after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-cyan-400/10",
          range_middle: "rounded-none bg-cyan-400/10",
          range_end:
            "relative isolate z-0 rounded-r-(--cell-radius) bg-cyan-400/10 after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-cyan-400/10",
          today:
            "rounded-(--cell-radius) bg-slate-800/80 text-slate-100 data-[selected=true]:rounded-none",
          weekday:
            "flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-slate-500 select-none",
          caption_label: "text-sm font-medium text-slate-200 select-none",
          button_previous:
            "size-(--cell-size) p-0 text-slate-400 select-none hover:bg-slate-800 hover:text-slate-100 aria-disabled:opacity-50",
          button_next:
            "size-(--cell-size) p-0 text-slate-400 select-none hover:bg-slate-800 hover:text-slate-100 aria-disabled:opacity-50",
        }}
      />
      <div className="flex items-center justify-between gap-2 border-t border-slate-800 px-3 py-2.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          onClick={() => {
            onDateRangeChange({ from: seriesStart, to: seriesEnd })
            onOpenChange(false)
          }}
        >
          Reset
        </Button>
        <Button
          type="button"
          size="sm"
          className="bg-lime-400 text-slate-950 hover:bg-lime-300"
          onClick={() => onOpenChange(false)}
        >
          Apply
        </Button>
      </div>
    </>
  )

  if (desktopOpen) {
    return (
      <div className="flex w-fit flex-col gap-2.5 rounded-lg bg-slate-950 p-0 text-slate-100 shadow-xl ring-1 ring-slate-700/80">
        {calendarContent}
      </div>
    )
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(
            "h-8 justify-start gap-2 border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100 aria-expanded:border-cyan-400/40 aria-expanded:bg-cyan-400/10 aria-expanded:text-cyan-100",
            className,
          )}
        >
          <CalendarDays
            aria-hidden="true"
            className="size-3.5 text-cyan-300"
          />
          <span className="truncate">{dateLabel}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-auto border-0 bg-slate-950 p-0 text-slate-100 shadow-xl ring-1 ring-slate-700/80"
      >
        {calendarContent}
      </PopoverContent>
    </Popover>
  )
}

export default function OverviewPage() {
  const [period, setPeriod] = useState<ChartPeriod>("daily")
  const [dateOpen, setDateOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [today, setToday] = useState<Date | null>(null)
  const [overviewData, setOverviewData] =
    useState<OverviewData>(emptyOverviewData)
  const [dataError, setDataError] = useState<string | null>(null)
  const [dateRange, setDateRange] = useState<DateRange | undefined>()
  const previousToday = useRef<Date | null>(null)
  const seriesStart = today ? subDays(today, 14) : null
  const seriesEnd = today

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const now = startOfDay(new Date())
      setToday(now)
      setDateRange({ from: subDays(now, 14), to: now })
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [])

  const refreshOverview = useCallback(async () => {
    try {
      const [deposits, withdrawals, members, purchases] = await Promise.all([
        loadDepositRequests(),
        loadWithdrawalRequests(),
        loadAdminMembers(),
        loadAdminPlantSales(),
      ])
      setOverviewData({ deposits, withdrawals, members, purchases })
      setDataError(null)
    } catch (error) {
      setDataError(
        error instanceof Error ? error.message : "Unable to load overview data.",
      )
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshOverview)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshOverview)
    window.addEventListener("focus", refreshOverview)
    return () => {
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshOverview)
      window.removeEventListener("focus", refreshOverview)
    }
  }, [refreshOverview])

  useEffect(() => {
    if (!today) return
    const now = new Date()
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    )
    const timeout = window.setTimeout(
      () => setToday(startOfDay(new Date())),
      nextMidnight.getTime() - now.getTime(),
    )
    return () => window.clearTimeout(timeout)
  }, [today])

  useEffect(() => {
    if (!today) return
    const previousEnd = previousToday.current
    if (!previousEnd) {
      previousToday.current = today
      return
    }
    if (previousEnd.getTime() === today.getTime()) return
    const previousStart = subDays(previousEnd, 14)
    setDateRange((current) => {
      if (
        current?.from &&
        current.to &&
        startOfDay(current.from).getTime() === previousStart.getTime() &&
        startOfDay(current.to).getTime() === previousEnd.getTime()
      ) {
        return { from: subDays(today, 14), to: today }
      }
      return current
    })
    previousToday.current = today
  }, [today])

  const isSmUp = useIsSmUp()
  const dateLabel = formatManualDateLabel(dateRange)
  const dailySeries = useMemo(
    () => (today ? createDailySeries(overviewData, today) : []),
    [overviewData, today],
  )
  const datePicker =
    today && seriesStart && seriesEnd ? (
      <OverviewDatePicker
        open={dateOpen}
        desktopOpen={isSmUp}
        onOpenChange={setDateOpen}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        dateLabel={dateLabel}
        seriesStart={seriesStart}
        seriesEnd={seriesEnd}
        className={isSmUp ? "w-auto min-w-[11.5rem]" : "w-full"}
      />
    ) : null

  const chartConfig = {
    deposits: {
      label: metricMeta.deposits.label,
      color: metricMeta.deposits.color,
    },
    sales: {
      label: metricMeta.sales.label,
      color: metricMeta.sales.color,
    },
    registered: {
      label: metricMeta.registered.label,
      color: metricMeta.registered.color,
    },
  } satisfies ChartConfig

  const filteredDailySeries = useMemo(() => {
    if (!dateRange?.from) return dailySeries

    const from = startOfDay(dateRange.from)
    const to = startOfDay(dateRange.to ?? dateRange.from)

    return dailySeries.filter((point) =>
      isWithinInterval(parseISO(point.date), { start: from, end: to }),
    )
  }, [dateRange, dailySeries])

  const chartSeries = useMemo(
    () => aggregateDailySeries(filteredDailySeries, period),
    [filteredDailySeries, period],
  )

  const depositsTotal = overviewData.deposits.reduce(
    (total, deposit) =>
      deposit.status === "confirmed" ? total + deposit.amount : total,
    0,
  )
  const withdrawalsTotal = overviewData.withdrawals.reduce(
    (total, withdrawal) =>
      withdrawal.status === "approved" ? total + withdrawal.amount : total,
    0,
  )
  const registeredTotal = overviewData.members.length
  const activeTotal = overviewData.members.filter(
    (member) => member.status === "active",
  ).length
  const salesTotal = overviewData.purchases.reduce(
    (total, purchase) =>
      purchase.planId !== null && purchase.cycleIndex !== 1
        ? total
        : total + purchase.price,
    0,
  )
  const netFlow = depositsTotal - withdrawalsTotal
  const activeShare =
    registeredTotal > 0 ? Math.round((activeTotal / registeredTotal) * 100) : 0

  const chartTotals = filteredDailySeries.reduce(
    (totals, point) => {
      totals.deposits += point.deposits
      totals.sales += point.sales
      totals.registered += point.registered
      return totals
    },
    { deposits: 0, sales: 0, registered: 0 },
  )

  const briefRows = [
    {
      label: "Deposits",
      value: formatPeso(depositsTotal),
      valueClass: "text-cyan-300",
    },
    {
      label: "Withdrawals",
      value: formatPeso(withdrawalsTotal),
      valueClass: "text-sky-300",
    },
    {
      label: "Net flow",
      value: formatPeso(netFlow),
      valueClass: netFlow >= 0 ? "text-lime-300" : "text-amber-300",
    },
    {
      label: "Sales",
      value: formatPeso(salesTotal),
      valueClass: "text-lime-300",
    },
    {
      label: "Registered",
      value: formatCount(registeredTotal),
      valueClass: "text-slate-100",
    },
    {
      label: "Active",
      value: `${formatCount(activeTotal)} · ${activeShare}%`,
      valueClass: "text-slate-100",
    },
  ] as const

  const trendRows = [
    {
      label: "Deposits",
      value: formatPeso(chartTotals.deposits),
    },
    {
      label: "Sales",
      value: formatPeso(chartTotals.sales),
    },
    {
      label: "Registered",
      value: formatCount(chartTotals.registered),
    },
  ]

  const overviewStats: {
    key: string
    label: string
    value: number
    icon: LucideIcon
    format: "peso" | "count"
    accent: string
  }[] = [
    {
      key: "deposits",
      label: "Total Deposits",
      value: depositsTotal,
      icon: ArrowDownToLine,
      format: "peso",
      accent: "text-cyan-400/70",
    },
    {
      key: "withdrawals",
      label: "Total Withdrawal",
      value: withdrawalsTotal,
      icon: ArrowUpFromLine,
      format: "peso",
      accent: "text-sky-400/70",
    },
    {
      key: "registered",
      label: "Registered Users",
      value: registeredTotal,
      icon: Users,
      format: "count",
      accent: "text-lime-400/70",
    },
    {
      key: "sales",
      label: "Sales",
      value: salesTotal,
      icon: ShoppingBag,
      format: "peso",
      accent: "text-lime-400/60",
    },
    {
      key: "active",
      label: "Active Users",
      value: activeTotal,
      icon: BadgeCheck,
      format: "count",
      accent: "text-cyan-400/60",
    },
  ]

  const statsCards = overviewStats.map((stat) => {
    const Icon = stat.icon
    const display = formatCount(stat.value)

    return (
      <Card
        key={stat.key}
        className="border-0 bg-slate-950/45 text-slate-200 shadow-none ring-1 ring-slate-800/70 backdrop-blur-sm transition-[ring-color,background-color] duration-200 hover:bg-slate-900/60 hover:ring-cyan-400/20"
      >
        <CardHeader className="gap-2.5">
          <CardDescription className="text-xs leading-snug text-slate-500">
            {stat.label}
          </CardDescription>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex size-5 shrink-0 items-center justify-center sm:size-6 ${stat.accent}`}
            >
              {stat.format === "peso" ? (
                <PhilippinePeso
                  aria-hidden="true"
                  className="size-5 sm:size-6"
                />
              ) : (
                <Icon aria-hidden="true" className="size-5 sm:size-6" />
              )}
            </span>
            <CardTitle className="font-mono text-lg leading-none tracking-tight text-slate-300 tabular-nums sm:text-xl">
              {display}
            </CardTitle>
          </div>
        </CardHeader>
      </Card>
    )
  })

  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand space-y-6">
          <AdminPageBanner page="overview" />
          {dataError ? (
            <p className="text-sm text-rose-300" role="alert">
              Could not load overview data: {dataError}
              <button
                type="button"
                onClick={() => void refreshOverview()}
                className="ml-2 underline"
              >
                Retry
              </button>
            </p>
          ) : null}
          <div className="relative flex items-center">
            <Separator className="flex-1 bg-slate-800/80" />
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="Overview briefing"
                  className="absolute top-1/2 right-0 z-10 hidden size-6 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900 text-slate-400 ring-1 ring-slate-700/60 transition-colors hover:bg-slate-800 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40 sm:inline-flex"
                >
                  <Info aria-hidden="true" className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                align="end"
                sideOffset={8}
                className="w-72 max-w-[min(18rem,calc(100vw-2rem))] flex-col items-stretch gap-0 rounded-lg border-0 bg-slate-950 px-0 py-0 text-left text-slate-100 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-slate-700/70 [&>svg]:hidden"
              >
                <div className="px-3.5 pt-3 pb-2">
                  <p className="text-sm font-medium text-slate-50">
                    Overview brief
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Key figures from this page
                  </p>
                </div>
                <ul className="space-y-1.5 px-3.5 pb-3">
                  {briefRows.map((row) => (
                    <li
                      key={row.label}
                      className="flex items-baseline justify-between gap-3"
                    >
                      <span className="text-[11px] text-slate-500">
                        {row.label}
                      </span>
                      <span
                        className={`font-mono text-xs font-medium tabular-nums ${row.valueClass}`}
                      >
                        {row.value}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-slate-800/80 px-3.5 pt-2.5 pb-3">
                  <p className="mb-1.5 truncate text-[11px] text-slate-500">
                    {period.charAt(0).toUpperCase() + period.slice(1)}
                    <span className="text-slate-600"> · </span>
                    {dateLabel}
                  </p>
                  <ul className="space-y-1.5">
                    {trendRows.map((row) => (
                      <li
                        key={row.label}
                        className="flex items-baseline justify-between gap-3"
                      >
                        <span className="text-[11px] text-slate-500">
                          {row.label}
                        </span>
                        <span className="font-mono text-xs font-medium text-cyan-300 tabular-nums">
                          {row.value}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="flex flex-col gap-8">
          <Collapsible
            open={isSmUp || statsOpen}
            onOpenChange={(open) => {
              if (!isSmUp) setStatsOpen(open)
            }}
            className="order-2 sm:order-1"
          >
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 rounded-lg bg-slate-950/45 px-3.5 py-3 text-left text-slate-200 ring-1 ring-slate-800/70 transition-colors hover:bg-slate-900/60 hover:ring-cyan-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40 sm:hidden"
              >
                <span className="text-sm font-medium text-slate-200">
                  Key metrics
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0 text-slate-400 transition-transform duration-200",
                    statsOpen && "rotate-180",
                  )}
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="overflow-hidden duration-200 data-open:animate-accordion-down data-closed:animate-accordion-up sm:animate-none">
              <section
                aria-label="Key metrics"
                className="login-enter login-enter-form mt-4 grid gap-4 sm:mt-0 sm:grid-cols-2 xl:grid-cols-5"
              >
                {statsCards}
              </section>
            </CollapsibleContent>
          </Collapsible>

          <section
            aria-label="Trends by period"
            className={cn(
              "login-enter login-enter-footer order-1 sm:order-2",
              isSmUp
                ? "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_auto]"
                : "space-y-3",
            )}
          >
            {!isSmUp ? datePicker : null}

            <Card className="border-0 bg-slate-950/55 text-slate-100 shadow-none ring-1 ring-slate-800/80 backdrop-blur-sm">
              <CardHeader className="gap-4">
                <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <Tabs
                    value={period}
                    onValueChange={(value) => setPeriod(value as ChartPeriod)}
                    className="w-full min-w-0 sm:w-auto"
                  >
                    <TabsList
                      aria-label="Chart period"
                      className="h-auto w-full flex-nowrap justify-stretch gap-0.5 bg-slate-900/80 p-1 sm:w-auto sm:justify-start sm:gap-1"
                    >
                      <TabsTrigger
                        value="daily"
                        className="min-w-0 flex-1 rounded-md px-1.5 py-1.5 text-[11px] !text-slate-400 hover:!text-slate-200 data-[state=active]:!bg-cyan-400/15 data-[state=active]:!text-cyan-200 sm:flex-none sm:px-3 sm:text-sm"
                      >
                        Daily
                      </TabsTrigger>
                      <TabsTrigger
                        value="weekly"
                        className="min-w-0 flex-1 rounded-md px-1.5 py-1.5 text-[11px] !text-slate-400 hover:!text-slate-200 data-[state=active]:!bg-cyan-400/15 data-[state=active]:!text-cyan-200 sm:flex-none sm:px-3 sm:text-sm"
                      >
                        Weekly
                      </TabsTrigger>
                      <TabsTrigger
                        value="monthly"
                        className="min-w-0 flex-1 rounded-md px-1.5 py-1.5 text-[11px] !text-slate-400 hover:!text-slate-200 data-[state=active]:!bg-cyan-400/15 data-[state=active]:!text-cyan-200 sm:flex-none sm:px-3 sm:text-sm"
                      >
                        Monthly
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
              </CardHeader>

              <CardContent className="pt-2">
                <ChartContainer
                  config={chartConfig}
                  className="aspect-[16/9] w-full min-h-[320px] [&_.recharts-cartesian-axis-tick_text]:fill-slate-500"
                  initialDimension={{ width: 720, height: 280 }}
                >
                  <AreaChart
                    accessibilityLayer
                    data={chartSeries}
                    margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                  >
                    <defs>
                      {Object.entries(metricMeta).map(([key, meta]) => (
                        <linearGradient
                          key={key}
                          id={`overview-fill-${key}`}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor={meta.color}
                            stopOpacity={0.2}
                          />
                          <stop
                            offset="100%"
                            stopColor={meta.color}
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      stroke="rgba(148, 163, 184, 0.12)"
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                      minTickGap={24}
                    />
                    <YAxis
                      yAxisId="amount"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={56}
                      tickFormatter={(value: number) =>
                        `₱${Math.round(value / 1000)}k`
                      }
                    />
                    <YAxis
                      yAxisId="count"
                      orientation="right"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={44}
                      tickFormatter={(value: number) => formatCount(value)}
                    />
                    <ChartTooltip
                      cursor={{
                        stroke: "rgba(148, 163, 184, 0.35)",
                        strokeDasharray: "4 4",
                      }}
                      content={
                        <ChartTooltipContent
                          className="border-slate-700/80 bg-slate-950/95 text-slate-100"
                          indicator="line"
                          labelFormatter={(label) => String(label)}
                          formatter={(value, name) => {
                            const numeric =
                              typeof value === "number"
                                ? value
                                : Number(value ?? 0)
                            const key = String(name)
                            const label =
                              key === "deposits"
                                ? metricMeta.deposits.label
                                : key === "sales"
                                  ? metricMeta.sales.label
                                  : metricMeta.registered.label
                            return (
                              <div className="flex w-full items-center justify-between gap-6">
                                <span className="text-slate-400">
                                  {label}
                                </span>
                                <span className="font-mono font-medium text-slate-50 tabular-nums">
                                  {key === "registered"
                                    ? formatCount(numeric)
                                    : formatPeso(numeric)}
                                </span>
                              </div>
                            )
                          }}
                        />
                      }
                    />
                    <ChartLegend
                      itemSorter={(item) =>
                        item.dataKey === "deposits"
                          ? 0
                          : item.dataKey === "sales"
                            ? 1
                            : 2
                      }
                      content={
                        <ChartLegendContent className="text-slate-400" />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="deposits"
                      yAxisId="amount"
                      stroke={metricMeta.deposits.color}
                      strokeWidth={2.25}
                      fill="url(#overview-fill-deposits)"
                      dot={false}
                      activeDot={{
                        r: 5,
                        strokeWidth: 2,
                        stroke: "var(--card)",
                        fill: metricMeta.deposits.color,
                      }}
                      isAnimationActive
                      animationDuration={650}
                      animationEasing="ease-out"
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      yAxisId="amount"
                      stroke={metricMeta.sales.color}
                      strokeWidth={2.25}
                      fill="url(#overview-fill-sales)"
                      dot={false}
                      activeDot={{
                        r: 5,
                        strokeWidth: 2,
                        stroke: "var(--card)",
                        fill: metricMeta.sales.color,
                      }}
                      isAnimationActive
                      animationDuration={650}
                      animationEasing="ease-out"
                    />
                    <Area
                      type="monotone"
                      dataKey="registered"
                      yAxisId="count"
                      stroke={metricMeta.registered.color}
                      strokeWidth={2.25}
                      fill="url(#overview-fill-registered)"
                      dot={false}
                      activeDot={{
                        r: 5,
                        strokeWidth: 2,
                        stroke: "var(--card)",
                        fill: metricMeta.registered.color,
                      }}
                      isAnimationActive
                      animationDuration={650}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ChartContainer>
              </CardContent>
            </Card>
            {isSmUp ? datePicker : null}
          </section>
        </div>
      </div>
    </div>
  )
}
