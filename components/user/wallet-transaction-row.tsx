"use client"

import { format, parseISO } from "date-fns"
import { ArrowDownLeft, ArrowUpRight, Sparkles } from "lucide-react"

import { cn } from "cn"
import type { WalletActivity } from "@/lib/mock/wallet"

const signedPesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  signDisplay: "exceptZero",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatSignedPeso(value: number) {
  return signedPesoFormatter.format(value)
}

function amountClass(item: WalletActivity) {
  if (item.status === "rejected") return "text-slate-500 line-through"
  if (item.amount > 0) return "text-lime-300"
  return "text-slate-50"
}

export function WalletTransactionRow({
  item,
  hidden = false,
}: {
  item: WalletActivity
  hidden?: boolean
}) {
  const incoming = item.amount > 0
  const isEarning = item.kind === "earning"
  const Icon = isEarning ? Sparkles : incoming ? ArrowDownLeft : ArrowUpRight

  return (
    <li className="flex items-center gap-3 rounded-2xl bg-slate-800/70 px-3.5 py-3 shadow-[0_8px_20px_rgba(0,0,0,0.16)] ring-1 ring-slate-700/60">
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full",
          isEarning
            ? "bg-amber-400/15 text-amber-300"
            : incoming
              ? "bg-lime-400/15 text-lime-300"
              : "bg-slate-800 text-slate-200"
        )}
        aria-hidden
      >
        <Icon className="size-5" strokeWidth={2.25} />
      </span>

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="truncate text-sm font-semibold text-slate-100">
          {item.label}
        </p>
        <p className="truncate text-xs text-slate-500">
          {format(parseISO(item.at), "d MMMM yyyy")}
          {isEarning ? (
            <>
              <span className="mx-1.5 text-slate-700" aria-hidden>
                ·
              </span>
              Earnings
            </>
          ) : null}
          {item.status === "pending" ? (
            <>
              <span className="mx-1.5 text-slate-700" aria-hidden>
                ·
              </span>
              <span className="text-amber-300/90">Pending</span>
            </>
          ) : null}
          {item.status === "rejected" ? (
            <>
              <span className="mx-1.5 text-slate-700" aria-hidden>
                ·
              </span>
              <span className="text-rose-300/80">Rejected</span>
            </>
          ) : null}
        </p>
      </div>

      <div className="shrink-0 space-y-0.5 text-right">
        <p
          className={cn(
            "font-mono text-sm font-semibold tabular-nums",
            amountClass(item)
          )}
        >
          {hidden ? "••••" : formatSignedPeso(item.amount)}
        </p>
        <p className="font-mono text-xs tabular-nums text-slate-500">
          {hidden ? "••••" : formatSignedPeso(item.fee ?? 0)}
        </p>
      </div>
    </li>
  )
}
