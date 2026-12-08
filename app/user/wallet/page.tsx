"use client"

import { useState } from "react"
import Link from "next/link"
import {
  BanknoteArrowDown,
  BanknoteArrowUp,
  Eye,
  EyeOff,
} from "lucide-react"

import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WalletTransactionRow } from "@/components/user/wallet-transaction-row"
import { useMemberStatus } from "@/components/user/member-status-context"
import { useWalletState } from "@/hooks/use-wallet-state"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const pesoWholeFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

function splitBalance(value: number) {
  const [whole, fraction = "00"] = value.toFixed(2).split(".")
  const wholeFormatted = new Intl.NumberFormat("en-PH").format(Number(whole))
  return { whole: wholeFormatted, fraction }
}

const walletActions = [
  {
    key: "deposit",
    label: "Deposit",
    href: "/user/wallet/deposit",
    icon: BanknoteArrowDown,
  },
  {
    key: "withdraw",
    label: "Withdraw",
    href: "/user/wallet/withdrawal",
    icon: BanknoteArrowUp,
  },
] as const

export default function WalletPage() {
  const { wallet, loading, error } = useWalletState()
  const { canPerformActions } = useMemberStatus()
  const [creditsHidden, setCreditsHidden] = useState(false)

  if (loading) {
    return (
      <UserPageFrame
        header={
          <UserPageHeader hideAvatar flush />
        }
      >
        <p className="text-sm text-slate-500">Loading wallet…</p>
      </UserPageFrame>
    )
  }

  if (error || !wallet) {
    return (
      <UserPageFrame
        header={
          <UserPageHeader hideAvatar flush />
        }
      >
        <p className="text-sm text-rose-300" role="alert">
          Could not load wallet: {error ?? "Wallet data is unavailable."}
        </p>
      </UserPageFrame>
    )
  }

  const depositParts = splitBalance(wallet.deposit)
  const earningsParts = splitBalance(wallet.earnings)
  const recent = wallet.transactions.slice(0, 4)

  return (
    <UserPageFrame
      header={<UserPageHeader hideAvatar flush />}
    >
      <section
        aria-label="Credits"
        className="relative shrink-0 overflow-hidden rounded-[2rem] bg-gradient-to-br from-cyan-400 via-teal-400 to-lime-400 px-4 pt-10 pb-4 text-slate-950 shadow-[0_24px_48px_rgba(34,211,238,0.18)]"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.35),transparent_55%)]"
        />

        <div className="absolute top-3.5 left-3.5 z-10 flex items-center gap-2">
          <p className="text-sm font-medium text-slate-950/70">Credits</p>
          <button
            type="button"
            aria-label={creditsHidden ? "Show credits" : "Hide credits"}
            aria-pressed={creditsHidden}
            className="inline-flex size-8 items-center justify-center rounded-full text-slate-950/70 transition-colors hover:bg-black/10 hover:text-slate-950"
            onClick={() => setCreditsHidden((value) => !value)}
          >
            {creditsHidden ? (
              <EyeOff className="size-4" aria-hidden />
            ) : (
              <Eye className="size-4" aria-hidden />
            )}
          </button>
        </div>

        <div className="relative z-10 flex min-h-[6.5rem] items-center justify-center">
          <p
            aria-label={
              creditsHidden
                ? "Credits hidden"
                : pesoWholeFormatter.format(wallet.deposit)
            }
            className="flex min-w-0 items-baseline justify-center font-semibold tracking-tight tabular-nums"
          >
            {creditsHidden ? (
              <span className="text-6xl leading-none text-slate-950">
                ••••••
              </span>
            ) : (
              <span className="text-6xl leading-none text-slate-950">
                {depositParts.whole}
              </span>
            )}
          </p>
        </div>

        <div
          aria-label="Wallet actions"
          className="relative z-10 mt-2 grid grid-cols-2 gap-2"
        >
          {walletActions.map((action) => {
            const Icon = action.icon
            return (
              <Link
                key={action.key}
                href={action.href}
                aria-disabled={!canPerformActions}
                tabIndex={canPerformActions ? undefined : -1}
                title={
                  canPerformActions
                    ? undefined
                    : "Unavailable while account actions are disabled"
                }
                onClick={(event) => {
                  if (!canPerformActions) event.preventDefault()
                }}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  canPerformActions
                    ? "bg-slate-950/15 text-slate-950 ring-1 ring-slate-950/15 hover:bg-slate-950/25 active:scale-[0.98]"
                    : "cursor-not-allowed bg-slate-950/10 text-slate-950/45 ring-1 ring-slate-950/10"
                }`}
              >
                <Icon className="size-4" strokeWidth={2.25} aria-hidden />
                {action.label}
              </Link>
            )
          })}
        </div>
      </section>

      <section
        aria-label="Earnings"
        className="flex items-center justify-between gap-3 rounded-2xl bg-slate-800/55 px-4 py-3.5 ring-1 ring-slate-700/55"
      >
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
            Earnings
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Claimed from completed harvests
          </p>
        </div>
        <p
          aria-label={pesoFormatter.format(wallet.earnings)}
          className="shrink-0 text-lg font-semibold tabular-nums tracking-tight text-lime-300"
        >
          {`₱${earningsParts.whole}.${earningsParts.fraction}`}
        </p>
      </section>

      <section aria-label="Transactions" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100">
            Transactions
          </h2>
          <Link
            href="/user/transaction"
            className="rounded-full bg-slate-950 px-3 py-1 text-xs font-medium text-slate-300 ring-1 ring-slate-800/80 transition-colors hover:bg-slate-900 hover:text-slate-100"
          >
            see all
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="rounded-2xl bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
            <p className="text-sm font-medium text-slate-200">
              No transactions yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Package purchases will show up here.
            </p>
          </div>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-slate-800/55">
            {recent.map((item) => (
              <WalletTransactionRow
                key={item.id}
                item={item}
                embedded
              />
            ))}
          </ul>
        )}
      </section>
    </UserPageFrame>
  )
}
