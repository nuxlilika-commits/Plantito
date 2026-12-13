"use client"

import { format, parseISO } from "date-fns"
import {
  BanknoteArrowDown,
  BanknoteArrowUp,
  Gift,
  PhilippinePeso,
  Sprout,
  type LucideIcon,
} from "lucide-react"

import { cn } from "cn"
import type { WalletActivity, WalletActivityKind } from "@/lib/mock/wallet"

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

function friendlyActivityLabel(item: WalletActivity) {
  if (item.label === "Healthy plant earnings") {
    const pesos = Math.abs(item.amount)
    const whole = Number.isInteger(pesos) ? pesos : Number(pesos.toFixed(2))
    return whole === 1
      ? "You earned 1 peso from your plant"
      : `You earned ${whole} pesos from your plant`
  }
  return item.label
}

function amountClass(item: WalletActivity) {
  if (item.status === "rejected") return "text-slate-500 line-through"
  if (item.amount > 0) return "text-lime-300"
  return "text-slate-50"
}

const activityVisual: Record<
  WalletActivityKind,
  { Icon: LucideIcon; tone: string }
> = {
  earning: {
    Icon: PhilippinePeso,
    tone: "bg-lime-400/15 text-lime-300",
  },
  deposit: {
    Icon: BanknoteArrowDown,
    tone: "bg-lime-400/15 text-lime-300",
  },
  package: {
    Icon: Sprout,
    tone: "bg-cyan-400/15 text-cyan-300",
  },
  withdrawal: {
    Icon: BanknoteArrowUp,
    tone: "bg-lime-400/15 text-lime-300",
  },
}

export function WalletTransactionRow({
  item,
  displayLabel,
  hidden = false,
  embedded = false,
  onSelect,
}: {
  item: WalletActivity
  displayLabel?: string
  hidden?: boolean
  /** Flat row for lists inside a shared card. */
  embedded?: boolean
  onSelect?: (item: WalletActivity) => void
}) {
  const { Icon: ActivityIcon, tone } = activityVisual[item.kind]
  const isDailyCheckInReward =
    item.kind === "deposit" && item.label.startsWith("Daily check-in reward")
  const Icon = isDailyCheckInReward ? Gift : ActivityIcon
  const clickable = typeof onSelect === "function"

  const content = (
    <>
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full",
          tone,
        )}
        aria-hidden
      >
        <Icon className="size-5" strokeWidth={2.25} />
      </span>

      <div className="min-w-0 flex-1 space-y-0.5 text-left">
        <p className="truncate text-base font-semibold text-slate-100">
          {displayLabel ?? friendlyActivityLabel(item)}
        </p>
        <p className="truncate text-sm text-slate-400">
          {format(parseISO(item.at), "d MMMM yyyy")}
          {item.status === "pending" ? (
            <>
              <span className="mx-1.5 text-slate-600" aria-hidden>
                ·
              </span>
              <span className="text-amber-300">Pending</span>
            </>
          ) : null}
          {item.status === "rejected" ? (
            <>
              <span className="mx-1.5 text-slate-600" aria-hidden>
                ·
              </span>
              <span className="text-rose-300">Rejected</span>
            </>
          ) : null}
        </p>
      </div>

      <p
        className={cn(
          "shrink-0 text-base font-semibold tabular-nums",
          amountClass(item),
        )}
      >
        {hidden ? "••••" : formatSignedPeso(item.amount)}
      </p>
    </>
  )

  return (
    <li
      className={cn(
        embedded
          ? null
          : "rounded-2xl bg-slate-800/70 shadow-[0_8px_20px_rgba(0,0,0,0.16)] ring-1 ring-slate-700/60",
      )}
    >
      {clickable ? (
        <button
          type="button"
          onClick={() => onSelect(item)}
          className={cn(
            "flex min-h-14 w-full items-center gap-3 px-3.5 py-3.5 text-left transition-colors",
            "hover:bg-slate-800/70 active:bg-slate-800/90",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime-400/40",
          )}
        >
          {content}
        </button>
      ) : (
        <div className="flex min-h-14 items-center gap-3 px-3.5 py-3.5">
          {content}
        </div>
      )}
    </li>
  )
}
