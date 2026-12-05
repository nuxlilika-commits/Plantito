"use client"

import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export type MembersChartCounts = {
  active: number
  inactive: number
  suspended: number
  total: number
}

const chartConfig = {
  active: {
    label: "Active",
    color: "#bef264",
  },
  inactive: {
    label: "Inactive",
    color: "#fcd34d",
  },
  suspended: {
    label: "Suspended",
    color: "#fda4af",
  },
  value: {
    label: "Members",
    color: "#67e8f9",
  },
} satisfies ChartConfig

const sliceMeta = [
  { key: "active" as const, color: "#bef264" },
  { key: "inactive" as const, color: "#fcd34d" },
  { key: "suspended" as const, color: "#fda4af" },
]

export function MembersChart({
  active,
  inactive,
  suspended,
}: MembersChartCounts) {
  const values = { active, inactive, suspended }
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
          width={44}
          tickFormatter={(value: number) =>
            value >= 1000 ? `${Math.round(value / 100) / 10}k` : String(value)
          }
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
