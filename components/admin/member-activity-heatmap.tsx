"use client"

import { useMemo } from "react"
import {
  ContributionHeatmap,
  LIME_CONTRIBUTION_LEVELS,
} from "@/components/contribution-heatmap"
import type { MemberDailyActivity } from "@/lib/supabase/data"

const WEEKS = 26

export function MemberActivityHeatmaps({
  activity,
  loading = false,
  error = null,
}: {
  activity: MemberDailyActivity
  loading?: boolean
  error?: string | null
}) {
  const hasAnyActivity = useMemo(
    () =>
      Object.keys(activity.deposit).length > 0 ||
      Object.keys(activity.withdrawal).length > 0,
    [activity],
  )

  return (
    <div className="space-y-4 rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">
          Daily activity
        </p>
        {error ? (
          <p className="text-[0.65rem] text-rose-300" role="alert">
            {error}
          </p>
        ) : loading ? (
          <p className="text-[0.65rem] text-slate-500">Updating…</p>
        ) : !hasAnyActivity ? (
          <p className="text-[0.65rem] text-slate-500">No activity yet</p>
        ) : null}
      </div>
      <ContributionHeatmap
        label="Deposits"
        values={activity.deposit}
        levels={LIME_CONTRIBUTION_LEVELS}
        weeks={WEEKS}
        showLegend={false}
        emptyLabel="No deposits"
        formatCell={(count) =>
          count === 0
            ? "No deposits"
            : `${count} deposit${count === 1 ? "" : "s"}`
        }
      />
      <ContributionHeatmap
        label="Withdrawals"
        values={activity.withdrawal}
        levels={LIME_CONTRIBUTION_LEVELS}
        weeks={WEEKS}
        showLegend={false}
        emptyLabel="No withdrawals"
        formatCell={(count) =>
          count === 0
            ? "No withdrawals"
            : `${count} withdrawal${count === 1 ? "" : "s"}`
        }
      />
      <div className="flex items-center justify-end gap-1.5 text-[0.55rem] text-slate-500">
        <span>Less</span>
        {LIME_CONTRIBUTION_LEVELS.map((levelClass, index) => (
          <span
            key={`activity-legend-${index}`}
            aria-hidden="true"
            className={`size-2.5 rounded-[2px] ${levelClass}`}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
