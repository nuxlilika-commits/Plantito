"use client"

import { useId, useMemo, useState } from "react"
import { format, parseISO, startOfDay, subDays } from "date-fns"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { WalletActivity } from "@/lib/mock/wallet"
import { cn } from "cn"

const CHART_DAYS = 7
const TOP_PLANT_LIMIT = 6

type ChartMetric = "invested" | "earnings"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const pesoWholeFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

const pesoShortFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  notation: "compact",
  maximumFractionDigits: 1,
})

const BAR_COLORS = [
  "var(--brand-lime-400)",
  "var(--brand-cyan-400)",
  "#a3e635",
  "#67e8f9",
  "#86efac",
  "#5eead4",
]

function formatMobileMoney(value: number) {
  if (Math.abs(value) >= 100_000) return pesoShortFormatter.format(value)
  return pesoWholeFormatter.format(value)
}

function investmentAmount(item: WalletActivity) {
  const invested = item.details?.investedAmount
  if (typeof invested === "number" && Number.isFinite(invested)) {
    return Math.max(0, invested)
  }
  return Math.abs(item.amount)
}

function metricAmount(item: WalletActivity, metric: ChartMetric) {
  if (item.status !== "completed" || !Number.isFinite(item.amount)) return 0
  if (metric === "invested") {
    return item.kind === "package" ? investmentAmount(item) : 0
  }
  return item.kind === "earning" ? Math.max(0, item.amount) : 0
}

function plantNameFromActivity(item: WalletActivity) {
  const raw =
    item.details?.packageName?.trim() ||
    item.label.replace(/\s+harvest$/i, "").trim()
  if (!raw) return null
  return raw.split("·")[0]?.trim() || raw
}

/** Lifetime invested totals by plant, highest first (max 6). */
function buildTopInvestedPlants(transactions: WalletActivity[]) {
  const totals = new Map<string, number>()

  for (const item of transactions) {
    if (item.kind !== "package" || item.status !== "completed") continue
    const amount = investmentAmount(item)
    if (!(amount > 0)) continue
    const name = plantNameFromActivity(item)
    if (!name) continue
    totals.set(name, (totals.get(name) ?? 0) + amount)
  }

  return [...totals.entries()]
    .map(([name, value]) => ({
      name,
      shortName: name.length > 10 ? `${name.slice(0, 9)}…` : name,
      value: Number(value.toFixed(2)),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, TOP_PLANT_LIMIT)
}

function buildDailySeries(transactions: WalletActivity[], metric: ChartMetric) {
  const end = startOfDay(new Date())
  const completed = transactions
    .map((item) => ({
      at: parseISO(item.at).getTime(),
      amount: metricAmount(item, metric),
    }))
    .filter((item) => Number.isFinite(item.at) && item.amount > 0)

  const points: { date: string; label: string; value: number }[] = []

  for (let offset = CHART_DAYS - 1; offset >= 0; offset -= 1) {
    const day = startOfDay(subDays(end, offset))
    const dayStart = day.getTime()
    const dayEnd = dayStart + 24 * 60 * 60 * 1000 - 1
    const value = Number(
      completed
        .filter((item) => item.at >= dayStart && item.at <= dayEnd)
        .reduce((sum, item) => sum + item.amount, 0)
        .toFixed(2),
    )
    points.push({
      date: format(day, "yyyy-MM-dd"),
      label: format(day, "MMM d"),
      value,
    })
  }

  return points
}

function totalInvested(transactions: WalletActivity[]) {
  return transactions.reduce(
    (sum, item) => sum + metricAmount(item, "invested"),
    0,
  )
}

function totalEarned(transactions: WalletActivity[]) {
  return transactions.reduce(
    (sum, item) => sum + metricAmount(item, "earnings"),
    0,
  )
}

const metricMeta: Record<
  ChartMetric,
  { title: string; stroke: string; configLabel: string }
> = {
  invested: {
    title: "Daily invested",
    stroke: "var(--brand-cyan-400)",
    configLabel: "Invested",
  },
  earnings: {
    title: "Daily earnings",
    stroke: "var(--brand-lime-400)",
    configLabel: "Earnings",
  },
}

const topPlantsChartConfig = {
  value: {
    label: "Invested",
    color: "var(--brand-lime-400)",
  },
} satisfies ChartConfig

function TopInvestedPlantsChart({
  transactions,
}: {
  transactions: WalletActivity[]
}) {
  const plants = useMemo(
    () => buildTopInvestedPlants(transactions),
    [transactions],
  )
  const invested = useMemo(() => totalInvested(transactions), [transactions])

  return (
    <section
      aria-label="Top invested plants"
      className="min-w-0 max-w-full overflow-hidden rounded-2xl bg-slate-800/55 px-3 pt-3.5 pb-3"
    >
      <div className="flex min-w-0 items-baseline justify-between gap-3 px-0.5 pb-2">
        <h2 className="text-sm font-semibold text-slate-100">Top plants</h2>
        <p className="truncate text-xs tabular-nums text-slate-500">
          {pesoShortFormatter.format(invested)} invested
        </p>
      </div>

      {plants.length === 0 ? (
        <p className="px-0.5 py-8 text-center text-sm text-slate-500">
          Start a plan to see your top plants here.
        </p>
      ) : (
        <ChartContainer
          config={topPlantsChartConfig}
          className="max-w-full min-w-0 !aspect-auto h-[14rem] w-full justify-stretch [&_.recharts-cartesian-axis-tick_text]:fill-slate-500"
          initialDimension={{ width: 360, height: 224 }}
        >
          <BarChart
            accessibilityLayer
            data={plants}
            layout="vertical"
            margin={{ top: 4, right: 48, left: 4, bottom: 0 }}
          >
            <XAxis type="number" hide domain={[0, "dataMax"]} />
            <YAxis
              type="category"
              dataKey="shortName"
              width={72}
              tickLine={false}
              axisLine={false}
              tickMargin={6}
              tick={{ fontSize: 11 }}
            />
            <ChartTooltip
              cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
              content={
                <ChartTooltipContent
                  labelFormatter={(_value, items) =>
                    String(items?.[0]?.payload?.name ?? "")
                  }
                  formatter={(value) => (
                    <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
                      {typeof value === "number"
                        ? pesoFormatter.format(value)
                        : String(value)}
                    </span>
                  )}
                />
              }
            />
            <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={22}>
              {plants.map((entry, index) => (
                <Cell
                  key={entry.name}
                  fill={BAR_COLORS[index % BAR_COLORS.length]}
                />
              ))}
              <LabelList
                dataKey="value"
                position="right"
                offset={8}
                className="fill-slate-300 text-[10px] tabular-nums"
                formatter={(value) =>
                  typeof value === "number"
                    ? pesoShortFormatter.format(value)
                    : ""
                }
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
    </section>
  )
}

function MobilePortfolioChart({
  deposit,
  earnings,
  transactions,
}: {
  deposit: number
  earnings: number
  transactions: WalletActivity[]
}) {
  const fillId = `portfolio-fill-${useId().replace(/:/g, "")}`
  const [metric, setMetric] = useState<ChartMetric>("invested")
  const invested = useMemo(() => totalInvested(transactions), [transactions])
  const earnedFromClaims = useMemo(
    () => totalEarned(transactions),
    [transactions],
  )
  const earningsTotal = Math.max(earnings, earnedFromClaims)
  const credits = Math.max(0, deposit)
  const active = metricMeta[metric]

  const chartConfig = {
    value: {
      label: active.configLabel,
      color: active.stroke,
    },
  } satisfies ChartConfig

  const series = useMemo(
    () => buildDailySeries(transactions, metric),
    [transactions, metric],
  )

  const weekTotal = series.reduce((sum, point) => sum + point.value, 0)
  const daysWithActivity = series.filter((point) => point.value > 0).length

  return (
    <section aria-label="Portfolio chart" className="min-w-0 max-w-full overflow-visible">
      <div className="min-w-0 px-0.5 pb-1">
        <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
          Credits
        </p>
        <p className="mt-1 truncate text-[clamp(1.35rem,7vw,1.75rem)] font-semibold leading-none tracking-tight tabular-nums text-slate-50">
          {formatMobileMoney(credits)}
        </p>
        <p className="mt-1.5 truncate text-xs font-medium tabular-nums text-slate-400">
          {active.configLabel}: {formatMobileMoney(weekTotal)} this week
          {daysWithActivity > 0 ? ` · ${daysWithActivity}d active` : null}
        </p>
      </div>

      <ChartContainer
        config={chartConfig}
        className="max-w-full min-w-0 !aspect-auto h-[9.5rem] w-full justify-stretch px-0 pt-2 pb-0"
        initialDimension={{ width: 320, height: 152 }}
      >
        <AreaChart
          data={series}
          margin={{ top: 4, right: 2, left: 2, bottom: 0 }}
        >
          <defs>
            <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={active.stroke} stopOpacity={0.35} />
              <stop offset="100%" stopColor={active.stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis domain={[0, "dataMax"]} hide />
          <ChartTooltip
            cursor={{ stroke: "rgb(100 116 139)", strokeDasharray: "3 3" }}
            content={
              <ChartTooltipContent
                labelFormatter={(_value, items) =>
                  String(items?.[0]?.payload?.label ?? "")
                }
                formatter={(value) => (
                  <span className="ml-auto font-mono font-medium text-foreground tabular-nums">
                    {typeof value === "number"
                      ? pesoFormatter.format(value)
                      : String(value)}
                  </span>
                )}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={active.stroke}
            strokeWidth={2.5}
            fill={`url(#${fillId})`}
            isAnimationActive={false}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        </AreaChart>
      </ChartContainer>

      <div
        className="grid min-w-0 grid-cols-2 gap-2 pt-3"
        role="radiogroup"
        aria-label="Chart metric"
      >
        {(
          [
            {
              id: "invested" as const,
              label: "Invested",
              value: invested,
              accent: "cyan" as const,
            },
            {
              id: "earnings" as const,
              label: "Earnings",
              value: earningsTotal,
              accent: "lime" as const,
            },
          ] as const
        ).map((option) => {
          const selected = metric === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setMetric(option.id)}
              className="flex min-w-0 items-start gap-2.5 overflow-hidden px-0.5 py-1 text-left transition-colors"
            >
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                  selected
                    ? option.accent === "cyan"
                      ? "border-cyan-400 bg-cyan-400/15"
                      : "border-lime-400 bg-lime-400/15"
                    : "border-slate-500 bg-transparent",
                )}
              >
                <span
                  className={cn(
                    "size-2 rounded-full transition-opacity",
                    selected
                      ? option.accent === "cyan"
                        ? "bg-cyan-400 opacity-100"
                        : "bg-lime-400 opacity-100"
                      : "opacity-0",
                  )}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-medium tracking-[0.12em] text-slate-500 uppercase">
                  {option.label}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block truncate text-sm font-semibold tracking-tight tabular-nums",
                    option.accent === "lime" ? "text-lime-300" : "text-slate-100",
                  )}
                  title={pesoFormatter.format(option.value)}
                >
                  {formatMobileMoney(option.value)}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function ProfilePortfolioChart({
  deposit,
  earnings,
  transactions,
  variant = "card",
}: {
  deposit: number
  earnings: number
  transactions: WalletActivity[]
  /** `mobile` = home credits + daily area chart; `card` = top invested plants. */
  variant?: "card" | "mobile"
}) {
  if (variant === "mobile") {
    return (
      <MobilePortfolioChart
        deposit={deposit}
        earnings={earnings}
        transactions={transactions}
      />
    )
  }

  return <TopInvestedPlantsChart transactions={transactions} />
}
