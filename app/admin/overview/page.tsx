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
  subDays,
} from "date-fns"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  PhilippinePeso,
  Users,
  type LucideIcon,
} from "lucide-react"
import { type DateRange } from "react-day-picker"
import Link from "next/link"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { cn } from "cn"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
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
  type Deposit,
} from "@/lib/mock/deposits"
import type { Member } from "@/lib/mock/members"
import type { Withdrawal } from "@/lib/mock/withdrawals"
import {
  APP_DATA_UPDATED_EVENT,
  loadAdminMembers,
  loadAdminPlantPurchases,
  loadDepositRequests,
  loadWithdrawalRequests,
} from "@/lib/supabase/data"

type ChartMetric = "deposits" | "withdrawals" | "active" | "registered"

type DailyPoint = {
  date: string
  label: string
  deposits: number
  withdrawals: number
  active: number
  registered: number
}

type PlantPurchase = {
  userId: string
  purchasedAt: string
  cycleIndex: number
}

type OverviewData = {
  deposits: Deposit[]
  withdrawals: Withdrawal[]
  members: Member[]
  purchases: PlantPurchase[]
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
    color: "#22d3ee",
  },
  withdrawals: {
    label: "Withdrawals",
    color: "#38bdf8",
  },
  active: {
    label: "Active Users",
    color: "#a3e635",
  },
  registered: {
    label: "Registered",
    color: "#94a3b8",
  },
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function formatPesoTick(value: number) {
  if (value === 0) return "₱0"
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    const millions = value / 1_000_000
    return `₱${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`
  }
  if (abs >= 1_000) {
    const thousands = value / 1_000
    return `₱${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`
  }
  return `₱${Math.round(value)}`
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
      withdrawals: 0,
      active: 0,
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

  for (const withdrawal of data.withdrawals) {
    if (withdrawal.status !== "approved") continue
    const key = dateKey(withdrawal.reviewedAt ?? withdrawal.requestedAt)
    const point = key ? pointsByDate.get(key) : undefined
    if (point) point.withdrawals += withdrawal.amount
  }

  for (const member of data.members) {
    const joinedKey = dateKey(member.joinedAt)
    const joinedPoint = joinedKey ? pointsByDate.get(joinedKey) : undefined
    if (joinedPoint) joinedPoint.registered += 1
  }

  // Active Users chart = inactive users who make their first investment that day
  // (first cycle_index = 1 purchase). Status cards still use status === "active".
  const firstInvestDayByUser = new Map<string, string>()
  for (const purchase of data.purchases) {
    if (purchase.cycleIndex !== 1) continue
    const key = dateKey(purchase.purchasedAt)
    if (!key) continue
    const existing = firstInvestDayByUser.get(purchase.userId)
    if (!existing || key < existing) {
      firstInvestDayByUser.set(purchase.userId, key)
    }
  }
  for (const day of firstInvestDayByUser.values()) {
    const point = pointsByDate.get(day)
    if (point) point.active += 1
  }

  return points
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
  const [chartMetric, setChartMetric] = useState<ChartMetric>("deposits")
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
        loadAdminPlantPurchases(),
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
        desktopOpen={false}
        onOpenChange={setDateOpen}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        dateLabel={dateLabel}
        seriesStart={seriesStart}
        seriesEnd={seriesEnd}
        className="w-auto max-w-full shrink-0"
      />
    ) : null

  const chartConfig = {
    deposits: {
      label: metricMeta.deposits.label,
      color: metricMeta.deposits.color,
    },
    withdrawals: {
      label: metricMeta.withdrawals.label,
      color: metricMeta.withdrawals.color,
    },
    active: {
      label: metricMeta.active.label,
      color: metricMeta.active.color,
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

  const chartSeries = filteredDailySeries
  const activeMetric = metricMeta[chartMetric]
  const activeChartConfig = {
    [chartMetric]: chartConfig[chartMetric],
  } satisfies ChartConfig
  const isPesoMetric =
    chartMetric === "deposits" || chartMetric === "withdrawals"
  const formatChartValue = isPesoMetric ? formatPeso : formatCount
  const formatChartTick = isPesoMetric ? formatPesoTick : formatCount

  const pendingDeposits = useMemo(
    () =>
      overviewData.deposits
        .filter((deposit) => deposit.status === "pending")
        .sort(
          (a, b) =>
            parseISO(b.requestedAt).getTime() -
            parseISO(a.requestedAt).getTime(),
        ),
    [overviewData.deposits],
  )
  const topReferrers = useMemo(
    () =>
      [...overviewData.members]
        .filter((member) => member.invitedCount > 0)
        .sort((a, b) => {
          if (b.invitedCount !== a.invitedCount) {
            return b.invitedCount - a.invitedCount
          }
          return b.qualifyingCount - a.qualifyingCount
        })
        .slice(0, 8),
    [overviewData.members],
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
  const overviewStats: {
    key: string
    label: string
    value: number
    icon: LucideIcon
    format: "peso" | "count"
  }[] = [
    {
      key: "deposits",
      label: "Total Deposits",
      value: depositsTotal,
      icon: ArrowDownToLine,
      format: "peso",
    },
    {
      key: "withdrawals",
      label: "Total Withdrawal",
      value: withdrawalsTotal,
      icon: ArrowUpFromLine,
      format: "peso",
    },
    {
      key: "registered",
      label: "Registered Users",
      value: registeredTotal,
      icon: Users,
      format: "count",
    },
    {
      key: "active",
      label: "Active Users",
      value: activeTotal,
      icon: BadgeCheck,
      format: "count",
    },
  ]

  const statsCards = overviewStats.map((stat) => {
    const Icon = stat.icon
    const display = formatCount(stat.value)

    return (
      <Card
        key={stat.key}
        className="border-0 bg-slate-950/50 py-0 text-slate-200 shadow-none ring-1 ring-slate-800/80"
      >
        <CardHeader className="gap-4 py-5 sm:py-6">
          <div className="flex items-center justify-between gap-3">
            <CardDescription className="text-[0.7rem] font-medium tracking-[0.14em] text-slate-500 uppercase">
              {stat.label}
            </CardDescription>
            {stat.format === "peso" ? (
              <PhilippinePeso
                aria-hidden="true"
                className="size-3.5 text-slate-600"
              />
            ) : (
              <Icon aria-hidden="true" className="size-3.5 text-slate-600" />
            )}
          </div>
          <CardTitle className="text-2xl leading-none tracking-tight text-slate-50 tabular-nums sm:text-[1.75rem]">
            {display}
          </CardTitle>
        </CardHeader>
      </Card>
    )
  })

  return (
    <div className="pay-yaman-grid flex h-full min-h-0 flex-col overflow-y-auto text-slate-100 md:!overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />

      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col gap-3 px-3 py-4 sm:gap-4 sm:px-4 sm:py-5 lg:px-6">
        {dataError ? (
          <p
            className="login-enter login-enter-brand shrink-0 text-sm text-rose-300"
            role="alert"
          >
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

        <div className="flex min-h-0 flex-1 flex-col gap-3 sm:gap-4">
          <Collapsible
            open={isSmUp || statsOpen}
            onOpenChange={(open) => {
              if (!isSmUp) setStatsOpen(open)
            }}
            className="order-2 shrink-0 sm:order-1"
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
                className="login-enter login-enter-form mt-3 grid gap-3 sm:mt-0 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4"
              >
                {statsCards}
              </section>
            </CollapsibleContent>
          </Collapsible>

          <section
            aria-label="Overview charts"
            className="login-enter login-enter-footer order-1 grid shrink-0 gap-3 sm:order-2 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]"
          >
            <Card className="min-w-0 border-0 bg-slate-950/55 text-slate-100 shadow-none ring-1 ring-slate-800/80 backdrop-blur-sm">
              <CardHeader className="gap-3 border-b border-slate-800/70 py-3">
                <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <Tabs
                      value={chartMetric}
                      onValueChange={(value) =>
                        setChartMetric(value as ChartMetric)
                      }
                      className="w-full min-w-0"
                    >
                      <TabsList
                        aria-label="Chart metric"
                        variant="line"
                        className="h-auto w-full justify-start gap-0 rounded-none bg-transparent p-0"
                      >
                        {(
                          [
                            "deposits",
                            "withdrawals",
                            "active",
                            "registered",
                          ] as const
                        ).map((key) => (
                          <TabsTrigger
                            key={key}
                            value={key}
                            className="rounded-none border-transparent px-3 py-1.5 text-xs !text-slate-500 shadow-none after:bg-cyan-300 hover:!text-slate-200 focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-none data-active:!border-transparent data-active:!bg-transparent data-active:!text-cyan-200 data-active:!shadow-none dark:data-active:!border-transparent dark:data-active:!bg-transparent sm:text-sm"
                          >
                            {metricMeta[key].label}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>
                  </div>
                  {datePicker}
                </div>
              </CardHeader>

              <CardContent className="px-2 pt-3 pb-2 sm:px-3">
                <ChartContainer
                  config={activeChartConfig}
                  className="!aspect-auto h-64 w-full sm:h-72 [&_.recharts-cartesian-axis-tick_text]:fill-slate-500"
                  initialDimension={{ width: 720, height: 260 }}
                >
                  <AreaChart
                    accessibilityLayer
                    data={chartSeries}
                    margin={{ top: 12, right: 12, left: 4, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient
                        id={`overview-fill-${chartMetric}`}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={activeMetric.color}
                          stopOpacity={0.28}
                        />
                        <stop
                          offset="100%"
                          stopColor={activeMetric.color}
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      stroke="rgba(148, 163, 184, 0.1)"
                      strokeDasharray="3 6"
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                      minTickGap={28}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={48}
                      tickFormatter={formatChartTick}
                    />
                    <ChartTooltip
                      cursor={{
                        stroke: "rgba(148, 163, 184, 0.28)",
                        strokeDasharray: "4 4",
                      }}
                      content={
                        <ChartTooltipContent
                          className="border-slate-700/80 bg-slate-950/95 text-slate-100"
                          indicator="line"
                          labelFormatter={(label) => String(label)}
                          formatter={(value) => {
                            const numeric =
                              typeof value === "number"
                                ? value
                                : Number(value ?? 0)
                            return (
                              <div className="flex w-full items-center justify-between gap-6">
                                <span className="text-slate-400">
                                  {activeMetric.label}
                                </span>
                                <span className="font-medium text-slate-50 tabular-nums">
                                  {formatChartValue(numeric)}
                                </span>
                              </div>
                            )
                          }}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey={chartMetric}
                      stroke={activeMetric.color}
                      strokeWidth={2}
                      fill={`url(#overview-fill-${chartMetric})`}
                      dot={false}
                      activeDot={{
                        r: 4,
                        strokeWidth: 2,
                        stroke: "#020617",
                        fill: activeMetric.color,
                      }}
                      isAnimationActive
                      animationDuration={550}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="flex min-h-0 min-w-0 flex-col gap-0 border-0 bg-slate-950/55 text-slate-100 shadow-none ring-1 ring-slate-800/80 backdrop-blur-sm">
              <CardHeader className="border-b border-slate-800/70 py-2.5 [.border-b]:pb-2.5">
                <div className="flex items-center justify-between gap-3">
                  <CardDescription className="text-xs text-slate-500">
                    Top referrers
                  </CardDescription>
                  <Link
                    href="/admin/members"
                    className="text-[11px] font-medium text-cyan-300/90 transition-colors hover:text-cyan-200"
                  >
                    View members
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="flex min-h-0 flex-1 flex-col px-0 pt-0 pb-2">
                {topReferrers.length === 0 ? (
                  <p className="flex flex-1 items-center justify-center px-4 text-center text-sm text-slate-500">
                    No members with invites yet.
                  </p>
                ) : (
                  <ul className="min-h-0 flex-1 divide-y divide-slate-800/70 overflow-y-auto">
                    {topReferrers.map((member, index) => {
                      const count = member.invitedCount
                      return (
                        <li key={member.id}>
                          <Link
                            href="/admin/members"
                            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-900/50"
                          >
                            <span className="w-4 shrink-0 text-[11px] text-slate-600 tabular-nums">
                              {index + 1}
                            </span>
                            <Avatar
                              size="sm"
                              className="bg-slate-900 ring-1 ring-slate-700/80"
                            >
                              <AvatarFallback className="bg-slate-900 text-[10px] font-medium text-lime-300">
                                {initials(member.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-slate-100">
                                {member.name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                @{member.username}
                              </p>
                            </div>
                            <p className="shrink-0 text-xs text-slate-400">
                              referred {formatCount(count)}{" "}
                              {count === 1 ? "person" : "people"}
                            </p>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </section>

          <section
            aria-label="Pending deposits"
            className="login-enter login-enter-footer order-3 min-h-0 flex-1"
          >
            <Card className="flex h-full min-h-0 flex-col border-0 bg-slate-950/55 text-slate-100 shadow-none ring-1 ring-slate-800/80 backdrop-blur-sm">
              <CardContent className="flex min-h-0 flex-1 flex-col px-0 py-0">
                {pendingDeposits.length === 0 ? (
                  <p className="flex flex-1 items-center justify-center px-4 text-center text-sm text-slate-500">
                    No pending deposits.
                  </p>
                ) : (
                  <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-800/70 px-4 py-2 sm:px-5">
                      <p className="text-sm font-medium text-slate-200">
                        Pending deposits
                      </p>
                      <Link
                        href="/admin/deposit"
                        className="shrink-0 text-[11px] font-medium text-cyan-300/90 transition-colors hover:text-cyan-200"
                      >
                        Review all
                      </Link>
                    </div>
                    <table className="w-full min-w-[40rem] border-collapse text-left">
                      <thead className="sticky top-0 z-[1] bg-slate-950/95">
                        <tr className="border-b border-slate-800/70 text-[11px] tracking-wide text-slate-500 uppercase">
                          <th className="px-4 py-2 font-medium sm:px-5">
                            Member
                          </th>
                          <th className="hidden px-3 py-2 font-medium sm:table-cell">
                            Method
                          </th>
                          <th className="hidden px-3 py-2 font-medium md:table-cell">
                            Date
                          </th>
                          <th className="px-4 py-2 text-right font-medium sm:px-5">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {pendingDeposits.map((deposit) => (
                          <tr
                            key={deposit.id}
                            className="border-b border-slate-800/60 last:border-0"
                          >
                            <td className="px-4 py-2.5 sm:px-5">
                              <Link
                                href="/admin/deposit"
                                className="flex min-w-0 items-center gap-2.5"
                              >
                                <Avatar
                                  size="sm"
                                  className="bg-slate-900 ring-1 ring-slate-700/80"
                                >
                                  <AvatarFallback className="bg-slate-900 text-[10px] font-medium text-amber-300">
                                    {initials(deposit.memberName)}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="min-w-0">
                                  <span className="block truncate text-sm font-medium text-slate-100">
                                    {deposit.memberName}
                                  </span>
                                  <span className="block truncate text-[11px] text-slate-500">
                                    @{deposit.username}
                                  </span>
                                </span>
                              </Link>
                            </td>
                            <td className="hidden px-3 py-2.5 text-sm text-slate-300 sm:table-cell">
                              {deposit.method}
                            </td>
                            <td className="hidden px-3 py-2.5 text-sm text-slate-400 md:table-cell">
                              {format(
                                parseISO(deposit.requestedAt),
                                "MMM d · h:mm a",
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right text-sm text-slate-100 tabular-nums sm:px-5">
                              {formatPeso(deposit.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </div>
  )
}
