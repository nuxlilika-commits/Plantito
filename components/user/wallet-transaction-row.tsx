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

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatSignedPeso(value: number) {
  return signedPesoFormatter.format(value)
}

function formatPeso(value: number) {
  return pesoFormatter.format(value)
}

function plantName(item: WalletActivity) {
  const name = item.details?.packageName?.trim()
  return name || null
}

function activityCopy(item: WalletActivity): { title: string; detail: string } {
  const plant = plantName(item)
  const pesos = Math.abs(item.amount)

  if (item.label === "Healthy plant earnings") {
    return {
      title: plant ? `${plant} · care earnings` : "Plant care earnings",
      detail: plant
        ? `${formatPeso(pesos)} credited while ${plant} stayed healthy — added to Earnings`
        : `${formatPeso(pesos)} credited while your plant stayed healthy — added to Earnings`,
    }
  }

  if (item.kind === "earning") {
    return {
      title: plant ? `${plant} · harvest` : item.label,
      detail: plant
        ? `Harvest claimed from ${plant} — added to Earnings`
        : "Harvest claimed — added to Earnings",
    }
  }

  if (item.kind === "package") {
    return {
      title: plant ? `Invested in ${plant}` : item.label,
      detail:
        typeof item.details?.claimAmount === "number" &&
        Number.isFinite(item.details.claimAmount)
          ? `Paid from Deposit · expected harvest ${formatPeso(item.details.claimAmount)}`
          : "Paid from Deposit to start growing",
    }
  }

  if (item.kind === "deposit") {
    if (item.label.startsWith("Daily check-in reward")) {
      return {
        title: "Daily check-in reward",
        detail: `${formatPeso(pesos)} added to Deposit`,
      }
    }
    return {
      title: item.label,
      detail: item.details?.method
        ? `Via ${item.details.method} · Deposit balance`
        : "Added to Deposit balance",
    }
  }

  if (item.kind === "withdrawal") {
    const destination = [item.details?.method, item.details?.accountName]
      .filter(Boolean)
      .join(" · ")
    return {
      title: item.label.startsWith("Withdraw") ? item.label : "Withdrawal",
      detail: destination
        ? `From Earnings · ${destination}`
        : "From Earnings · cash out request",
    }
  }

  return { title: item.label, detail: "" }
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
  const copy = activityCopy(item)
  const title = displayLabel ?? copy.title
  const when = format(parseISO(item.at), "d MMM yyyy · h:mm a")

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
          {title}
        </p>
        {copy.detail && !displayLabel ? (
          <p className="line-clamp-2 text-sm leading-snug text-slate-400">
            {copy.detail}
          </p>
        ) : null}
        <p className="truncate text-xs text-slate-500">
          {when}
          {item.status === "pending" ? (
            <>
              <span className="mx-1.5 text-slate-600" aria-hidden>
                ·
              </span>
              <span className="font-medium text-amber-300">Pending</span>
            </>
          ) : null}
          {item.status === "rejected" ? (
            <>
              <span className="mx-1.5 text-slate-600" aria-hidden>
                ·
              </span>
              <span className="font-medium text-rose-300">Rejected</span>
            </>
          ) : null}
          {item.status === "completed" && item.kind === "earning" ? (
            <>
              <span className="mx-1.5 text-slate-600" aria-hidden>
                ·
              </span>
              <span className="font-medium text-lime-400/90">Completed</span>
            </>
          ) : null}
        </p>
      </div>

      <p
        className={cn(
          "shrink-0 self-start pt-0.5 text-base font-semibold tabular-nums",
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
