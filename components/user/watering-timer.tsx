"use client"

import { Droplets } from "lucide-react"

import { PackageToolIcon } from "@/components/admin/package-tool-icon"
import {
  appliedGrowthForPurchase,
  formatCountdown,
  type WateringSession,
} from "@/lib/mock/plant"
import { cn } from "cn"

export function WateringTimer({
  session,
  variant = "card",
  className,
}: {
  session: WateringSession
  /** `header` sits flush in UserPageHeader’s brand slot. */
  variant?: "card" | "header"
  className?: string
}) {
  const { purchase, remainingMs, progress } = session
  const percent = Math.round(progress * 100)
  const grown = appliedGrowthForPurchase(purchase)

  if (variant === "header") {
    return (
      <div
        className={cn(
          "relative flex h-9 min-w-0 w-full items-center gap-2.5",
          className,
        )}
        aria-label={`${purchase.packageName} growing · +${grown}/${purchase.growthPercent} exp`}
      >
        <PackageToolIcon
          imageSrc={purchase.imageDataUrl}
          className="size-9 shrink-0"
        />
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 pb-1">
          <p className="inline-flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-slate-50">
            <Droplets className="size-3.5 shrink-0 text-cyan-300" aria-hidden />
            <span className="truncate">{purchase.packageName}</span>
          </p>
          <p
            className="shrink-0 font-mono text-base font-semibold tabular-nums text-lime-300"
            aria-live="polite"
            aria-atomic="true"
          >
            {formatCountdown(remainingMs)}
          </p>
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-full bg-slate-900"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${purchase.packageName} stake progress`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-[width] duration-300 ease-linear"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "rounded-2xl bg-slate-950/55 p-3.5 ring-1 ring-cyan-400/25",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <PackageToolIcon
          imageSrc={purchase.imageDataUrl}
          className="size-11 shrink-0"
        />

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium tracking-[0.14em] text-cyan-300 uppercase">
                <Droplets className="size-3" aria-hidden />
                Growing now
              </p>
              <p className="truncate text-sm font-semibold text-slate-50">
                {purchase.packageName}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                +{grown} / {purchase.growthPercent} exp with timer
              </p>
            </div>
            <p
              className="shrink-0 font-mono text-2xl font-semibold tabular-nums text-lime-300"
              aria-live="polite"
              aria-atomic="true"
            >
              {formatCountdown(remainingMs)}
            </p>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full bg-slate-900"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${purchase.packageName} stake progress`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-[width] duration-300 ease-linear"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
