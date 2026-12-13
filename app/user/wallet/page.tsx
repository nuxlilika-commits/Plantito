"use client"

import Link from "next/link"
import { BanknoteArrowDown, BanknoteArrowUp } from "lucide-react"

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

  if (loading) {
    return (
      <UserPageFrame
        header={
          <UserPageHeader
            hideAvatar
            flush
            transparent={false}
            showBottomRule={false}
            className="!py-0"
            brand={
              <h1 className="font-brand truncate text-[1.35rem] font-bold leading-none tracking-tight text-slate-950">
                My Money
              </h1>
            }
          />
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
          <UserPageHeader
            hideAvatar
            flush
            transparent={false}
            showBottomRule={false}
            className="!py-0"
            brand={
              <h1 className="font-brand truncate text-[1.35rem] font-bold leading-none tracking-tight text-slate-950">
                My Money
              </h1>
            }
          />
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
      header={
        <UserPageHeader
          hideAvatar
          flush
          transparent={false}
          showBottomRule={false}
          className="!py-0"
          brand={
            <h1 className="font-brand truncate text-[1.35rem] font-bold leading-none tracking-tight text-slate-950">
              My Money
            </h1>
          }
        />
      }
    >
      <section
        aria-label="Wallet balance"
        className="relative shrink-0 overflow-hidden bg-gradient-to-br from-cyan-400 via-teal-400 to-lime-400 px-4 pt-6 pb-4 text-slate-950 shadow-[0_24px_48px_rgba(34,211,238,0.18)]"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.35),transparent_55%)]"
        />

        <div className="relative z-10 flex min-h-[6.5rem] items-center justify-center">
          <p
            aria-label={pesoWholeFormatter.format(wallet.deposit)}
            className="flex min-w-0 items-baseline justify-center font-semibold tracking-tight tabular-nums"
          >
            <span className="text-6xl leading-none text-slate-950">
              {depositParts.whole}
            </span>
          </p>
        </div>

        <div
          aria-label="Wallet actions"
          className="relative z-10 mt-2 grid grid-cols-2 gap-2.5"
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
                    ? action.label
                    : "Unavailable while account actions are disabled"
                }
                onClick={(event) => {
                  if (!canPerformActions) event.preventDefault()
                }}
                className={`flex min-h-14 items-center justify-center gap-2 px-3 py-3 text-center text-base font-semibold transition-colors ${
                  canPerformActions
                    ? "bg-slate-950/15 text-slate-950 ring-1 ring-slate-950/15 hover:bg-slate-950/25 active:scale-[0.98]"
                    : "cursor-not-allowed bg-slate-950/10 text-slate-950/45 ring-1 ring-slate-950/10"
                }`}
              >
                <Icon className="size-5" strokeWidth={2.25} aria-hidden />
                {action.label}
              </Link>
            )
          })}
        </div>
      </section>

      <section
        aria-label="Withdrawable"
        className="flex items-center justify-between gap-3 bg-slate-800/55 px-4 py-4 ring-1 ring-slate-700/55"
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-50">
            Withdrawable
          </p>
          <p className="mt-1 text-sm text-slate-200">
            Money you can cash out from harvests
          </p>
        </div>
        <p
          aria-label={pesoFormatter.format(wallet.earnings)}
          className="shrink-0 text-xl font-semibold tabular-nums tracking-tight text-lime-300"
        >
          {`₱${earningsParts.whole}.${earningsParts.fraction}`}
        </p>
      </section>

      <section aria-label="Recent money history" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100">
            Recent history
          </h2>
          <Link
            href="/user/transaction"
            className="inline-flex min-h-10 items-center rounded-full bg-slate-950 px-3.5 py-1.5 text-sm font-medium text-slate-200 ring-1 ring-slate-800/80 transition-colors hover:bg-slate-900 hover:text-slate-50"
          >
            See all
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
            <p className="text-base font-medium text-slate-200">
              No history yet
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              Deposits, plans, and cash-outs will show up here.
            </p>
          </div>
        ) : (
          <ul className="overflow-hidden bg-slate-800/55">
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
