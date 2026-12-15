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

import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { formatDuration } from "@/lib/mock/packages"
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

const kindMeta: Record<
  WalletActivityKind,
  { label: string; Icon: LucideIcon; tone: string }
> = {
  earning: {
    label: "Earnings",
    Icon: PhilippinePeso,
    tone: "bg-lime-400/15 text-lime-300",
  },
  deposit: {
    label: "Deposit",
    Icon: BanknoteArrowDown,
    tone: "bg-lime-400/15 text-lime-300",
  },
  package: {
    label: "Investment",
    Icon: Sprout,
    tone: "bg-cyan-400/15 text-cyan-300",
  },
  withdrawal: {
    label: "Withdrawal",
    Icon: BanknoteArrowUp,
    tone: "bg-lime-400/15 text-lime-300",
  },
}

const statusLabel: Record<WalletActivity["status"], string> = {
  pending: "Pending",
  completed: "Completed",
  rejected: "Rejected",
}

function formatAccountNumber(value: string) {
  const digits = value.replace(/\D/g, "")
  if (digits.length <= 4) return digits
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`
  if (digits.length <= 11) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  }
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim()
}

function DetailRow({
  label,
  value,
  valueClassName,
}: {
  label: string
  value: string
  valueClassName?: string
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <p className="shrink-0 text-xs font-medium tracking-[0.08em] text-slate-500 uppercase">
        {label}
      </p>
      <p
        className={cn(
          "min-w-0 text-right text-sm font-medium text-slate-100 break-words",
          valueClassName,
        )}
      >
        {value}
      </p>
    </div>
  )
}

function detailRowsFor(item: WalletActivity) {
  const details = item.details
  const requestAt =
    (item.kind === "deposit" || item.kind === "withdrawal") &&
    details?.requestedAt
      ? details.requestedAt
      : item.at

  const rows: { label: string; value: string; valueClassName?: string }[] = [
    { label: "Type", value: kindMeta[item.kind].label },
    {
      label: "Status",
      value: statusLabel[item.status],
      valueClassName:
        item.status === "pending"
          ? "text-amber-300"
          : item.status === "rejected"
            ? "text-rose-300"
            : "text-lime-300",
    },
    {
      label: "Date",
      value: format(parseISO(requestAt), "d MMMM yyyy · h:mm a"),
    },
  ]

  if (item.kind === "deposit") {
    if (details?.method) rows.push({ label: "Method", value: details.method })
    if (details?.reviewedAt) {
      rows.push({
        label: "Reviewed",
        value: format(parseISO(details.reviewedAt), "d MMMM yyyy · h:mm a"),
      })
    }
    if (details?.note) rows.push({ label: "Note", value: details.note })
  }

  if (item.kind === "withdrawal") {
    if (details?.method) rows.push({ label: "E-wallet", value: details.method })
    if (details?.accountName) {
      rows.push({ label: "Account name", value: details.accountName })
    }
    if (details?.accountNumber) {
      rows.push({
        label: "Account number",
        value: formatAccountNumber(details.accountNumber),
      })
    }
    if (details?.reviewedAt) {
      rows.push({
        label: "Reviewed",
        value: format(parseISO(details.reviewedAt), "d MMMM yyyy · h:mm a"),
      })
    }
    if (details?.note) rows.push({ label: "Note", value: details.note })
  }

  if (item.kind === "package" || item.kind === "earning") {
    if (item.label === "Healthy plant earnings") {
      rows.push({
        label: "Source",
        value: "Healthy plant care reward",
      })
      rows.push({
        label: "Goes to",
        value: "Earnings (withdrawable)",
      })
    }
    if (details?.packageName) {
      rows.push({ label: "Plant", value: details.packageName })
    }
    if (
      item.kind === "earning" &&
      typeof details?.investedAmount === "number" &&
      Number.isFinite(details.investedAmount)
    ) {
      rows.push({
        label: "Invested",
        value: pesoFormatter.format(details.investedAmount),
      })
    }
    if (
      typeof details?.durationMinutes === "number" &&
      Number.isFinite(details.durationMinutes)
    ) {
      rows.push({
        label: "Grow time",
        value: formatDuration(details.durationMinutes),
      })
    }
    if (
      typeof details?.earningsPercent === "number" &&
      Number.isFinite(details.earningsPercent)
    ) {
      rows.push({
        label: "Earn rate",
        value: `${details.earningsPercent}%`,
      })
    }
    if (
      item.kind === "package" &&
      typeof details?.claimAmount === "number" &&
      Number.isFinite(details.claimAmount)
    ) {
      rows.push({
        label: "Expected harvest",
        value: pesoFormatter.format(details.claimAmount),
      })
    }
  }

  return rows
}

export function WalletTransactionDetailDrawer({
  item,
  open,
  onOpenChange,
}: {
  item: WalletActivity | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const meta = item ? kindMeta[item.kind] : null
  const Icon =
    item?.kind === "deposit" &&
    item.label.startsWith("Daily check-in reward")
      ? Gift
      : meta?.Icon
  const rows = item ? detailRowsFor(item) : []

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        phoneFrame
        className="border-slate-700/80 bg-slate-950 text-slate-100 data-[vaul-drawer-direction=bottom]:max-h-[85vh]"
      >
        {item && meta && Icon ? (
          <>
            <DrawerHeader className="px-5 pb-3 pt-2">
              <DrawerTitle className="sr-only">{item.label}</DrawerTitle>
              <div className="relative flex items-center">
                <span
                  className={cn(
                    "relative z-10 flex size-11 shrink-0 items-center justify-center rounded-full",
                    meta.tone,
                  )}
                  aria-hidden
                >
                  <Icon className="size-5" strokeWidth={2.25} />
                </span>
                <p
                  className={cn(
                    "absolute inset-x-0 text-center text-3xl font-bold tracking-tight tabular-nums",
                    item.status === "rejected"
                      ? "text-slate-500 line-through"
                      : item.amount > 0
                        ? "text-lime-300"
                        : "text-slate-50",
                  )}
                >
                  {signedPesoFormatter.format(item.amount)}
                </p>
              </div>
            </DrawerHeader>

            <div className="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <div className="divide-y divide-slate-800 rounded-2xl bg-slate-900/80 px-4 ring-1 ring-slate-700/60">
                {rows.map((row) => (
                  <DetailRow
                    key={`${row.label}-${row.value}`}
                    label={row.label}
                    value={row.value}
                    valueClassName={row.valueClassName}
                  />
                ))}
              </div>
            </div>
          </>
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}
