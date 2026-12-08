"use client"

import { useMemo } from "react"
import { format, parseISO, startOfDay, subDays } from "date-fns"
import { Area, AreaChart, YAxis } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { WalletActivity } from "@/lib/mock/wallet"

const CHART_DAYS = 7

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const chartConfig = {
  value: {
    label: "Portfolio",
    color: "rgb(163 230 53)",
  },
} satisfies ChartConfig

function buildSeries(transactions: WalletActivity[], currentTotal: number) {
  const end = startOfDay(new Date())
  const completed = transactions
    .filter((item) => item.status === "completed" && Number.isFinite(item.amount))
    .map((item) => ({
      at: parseISO(item.at).getTime(),
      amount: item.amount,
    }))
    .filter((item) => Number.isFinite(item.at))
    .sort((a, b) => a.at - b.at)

  const points: { date: string; label: string; value: number }[] = []

  for (let offset = CHART_DAYS - 1; offset >= 0; offset -= 1) {
    const day = startOfDay(subDays(end, offset))
    const dayEnd = day.getTime() + 24 * 60 * 60 * 1000 - 1
    const after = completed
      .filter((item) => item.at > dayEnd)
      .reduce((sum, item) => sum + item.amount, 0)
    const value = Math.max(0, Number((currentTotal - after).toFixed(2)))
    points.push({
      date: format(day, "yyyy-MM-dd"),
      label: format(day, "MMM d"),
      value,
    })
  }

  return points
}

function totalInvested(transactions: WalletActivity[]) {
  return transactions
    .filter((item) => item.status === "completed" && item.kind === "package")
    .reduce((sum, item) => {
      const invested = item.details?.investedAmount
      if (typeof invested === "number" && Number.isFinite(invested)) {
        return sum + Math.max(0, invested)
      }
      return sum + Math.abs(item.amount)
    }, 0)
}

export function ProfilePortfolioChart({
  deposit,
  earnings,
  transactions,
}: {
  deposit: number
  earnings: number
  transactions: WalletActivity[]
}) {
  const invested = useMemo(() => totalInvested(transactions), [transactions])
  const total = Math.max(0, deposit + earnings)

  const series = useMemo(
    () => buildSeries(transactions, total),
    [transactions, total],
  )

  const first = series[0]?.value ?? total
  const last = series[series.length - 1]?.value ?? total
  const up = last >= first

  return (
    <section
      aria-label="Portfolio chart"
      className="overflow-hidden rounded-2xl bg-slate-800/55"
    >
      <ChartContainer
        config={chartConfig}
        className="aspect-[2.2/1] w-full px-1 pt-2 pb-1"
        initialDimension={{ width: 360, height: 160 }}
      >
        <AreaChart data={series} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="profilePortfolioFill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={up ? "rgb(163 230 53)" : "rgb(251 113 133)"}
                stopOpacity={0.35}
              />
              <stop
                offset="100%"
                stopColor={up ? "rgb(163 230 53)" : "rgb(251 113 133)"}
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <YAxis domain={["dataMin", "dataMax"]} hide />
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
            stroke={up ? "rgb(163 230 53)" : "rgb(251 113 133)"}
            strokeWidth={2}
            fill="url(#profilePortfolioFill)"
            isAnimationActive={false}
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0 }}
          />
        </AreaChart>
      </ChartContainer>

      <div className="grid grid-cols-2 gap-4 px-1 pt-1">
        <div className="px-1 py-2">
          <p className="text-[10px] font-medium tracking-[0.12em] text-slate-500 uppercase">
            Invested
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            {pesoFormatter.format(invested)}
          </p>
        </div>
        <div className="px-1 py-2">
          <p className="text-[10px] font-medium tracking-[0.12em] text-slate-500 uppercase">
            Earnings
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-lime-300 tabular-nums">
            {pesoFormatter.format(earnings)}
          </p>
        </div>
      </div>
    </section>
  )
}
