"use client"

import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export type WithdrawalChartCounts = {
  pending: number
  approved: number
  rejected: number
  total: number
}

const chartConfig = {
  pending: {
    label: "Pending",
    color: "#fcd34d",
  },
  approved: {
    label: "Approved",
    color: "#bef264",
  },
  rejected: {
    label: "Rejected",
    color: "#fda4af",
  },
  value: {
    label: "Requests",
    color: "#67e8f9",
  },
} satisfies ChartConfig

const sliceMeta = [
  { key: "pending" as const, color: "#fcd34d" },
  { key: "approved" as const, color: "#bef264" },
  { key: "rejected" as const, color: "#fda4af" },
]

export function WithdrawalChart({
  pending,
  approved,
  rejected,
}: WithdrawalChartCounts) {
  const values = { pending, approved, rejected }
  const data = sliceMeta.map((slice) => ({
    status: slice.key,
    label: chartConfig[slice.key].label,
    value: values[slice.key],
    fill: slice.color,
  }))

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-[16/10] w-full min-h-[12rem] [&_.recharts-cartesian-axis-tick_text]:fill-slate-500"
      initialDimension={{ width: 360, height: 220 }}
    >
      <BarChart
        accessibilityLayer
        data={data}
        margin={{ top: 24, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid
          vertical={false}
          stroke="rgba(148, 163, 184, 0.12)"
        />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={10}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={28}
        />
        <ChartTooltip
          cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
          content={<ChartTooltipContent hideLabel nameKey="status" />}
        />
        <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
          {data.map((entry) => (
            <Cell key={entry.status} fill={entry.fill} />
          ))}
          <LabelList
            dataKey="value"
            position="top"
            offset={8}
            className="fill-slate-100 font-mono text-xs tabular-nums"
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
