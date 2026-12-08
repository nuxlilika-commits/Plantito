"use client"

import { useMemo } from "react"
import Link from "next/link"
import { ChevronRight, Sprout } from "lucide-react"

import { HomePromoMarquee } from "@/components/user/home-promo-marquee"
import { ProfilePortfolioChart } from "@/components/user/profile-portfolio-chart"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WalletTransactionRow } from "@/components/user/wallet-transaction-row"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { useMemberStatus } from "@/components/user/member-status-context"
import { useSharedResource } from "@/hooks/use-shared-resource"
import { useWalletState } from "@/hooks/use-wallet-state"
import { plantMarketResource } from "@/lib/member-data-warm"
import { buildPlantPackageBoardsFromState } from "@/lib/mock/milestone-plans"
import { expirePackageNotes } from "@/lib/mock/packages"
import { formatCountdown } from "@/lib/mock/plant"

const pesoWholeFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

export default function UserHomePage() {
  const { wallet, loading: walletLoading, error: walletError } = useWalletState()
  const { plant, error: plantError } = useMemberPlant()
  const { status } = useMemberStatus()
  const { data: market } = useSharedResource(plantMarketResource)

  const recent = wallet?.transactions.slice(0, 4) ?? []
  const sessions = plant?.activeSessions ?? []
  const primarySession = sessions[0] ?? null
  const claimableCount = plant?.harvestClaimableCount ?? 0
  const claimableAmount = plant?.harvestClaimableAmount ?? 0
  const planProgress = Math.round((primarySession?.progress ?? 0) * 100)

  const promoBoards = useMemo(() => {
    if (!market) return []
    return buildPlantPackageBoardsFromState({
      species: market.state.species,
      templates: market.state.packages,
      level: market.state.level,
      progress: market.state.progress,
      currentSpeciesId: market.state.currentSpeciesId,
    }).boards
      .map((board) => {
        if (!board.pkg) return null
        const pkg = expirePackageNotes(board.pkg)
        if (!pkg.notes.trim()) return null
        return { ...board, pkg }
      })
      .filter((board): board is NonNullable<typeof board> => board != null)
  }, [market])

  return (
    <UserPageFrame header={<UserPageHeader hideAvatar flush />}>
      {status === "inactive" ? (
        <p
          className="rounded-2xl bg-amber-300/15 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-300/25"
          role="status"
        >
          Your account is inactive until you start a plan.{" "}
          <Link
            href="/user/package"
            className="font-semibold text-amber-100 underline-offset-2 hover:underline"
          >
            Browse plans
          </Link>
        </p>
      ) : null}

      {!plantError && (claimableCount > 0 || primarySession) ? (
        <section aria-label="Active plan">
          {claimableCount > 0 ? (
            <Link
              href="/user/plant"
              className="flex items-center gap-3 rounded-2xl bg-lime-400 px-4 py-3.5 text-slate-950 transition-colors hover:bg-lime-300"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-950/10">
                <Sprout className="size-5" aria-hidden strokeWidth={2.25} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium tracking-[0.14em] text-slate-950/65 uppercase">
                  Harvest ready
                </span>
                <span className="mt-0.5 block truncate text-sm font-semibold">
                  {claimableCount} plan{claimableCount === 1 ? "" : "s"} ·{" "}
                  {pesoWholeFormatter.format(claimableAmount)}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            </Link>
          ) : primarySession ? (
            <Link
              href="/user/plant"
              className="block rounded-2xl bg-slate-800/80 px-4 py-3.5 transition-colors hover:bg-slate-800"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
                    Growing now
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-slate-50">
                    {primarySession.purchase.packageName}
                  </p>
                </div>
                <p className="shrink-0 font-mono text-sm tabular-nums text-cyan-300">
                  {formatCountdown(primarySession.remainingMs)}
                </p>
              </div>
              <div
                className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-950"
                role="progressbar"
                aria-valuenow={planProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Active plan progress"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-[width] duration-700 ease-out"
                  style={{ width: `${planProgress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Claim{" "}
                {pesoWholeFormatter.format(
                  primarySession.purchase.claimAmount,
                )}{" "}
                when ready
                {sessions.length > 1
                  ? ` · +${sessions.length - 1} more`
                  : null}
              </p>
            </Link>
          ) : null}
        </section>
      ) : null}

      <section
        aria-label="Portfolio"
        className="min-w-0 shrink-0 overflow-hidden rounded-[1.5rem] bg-slate-800/80 px-3 pb-3 pt-3.5"
      >
        {walletLoading ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Loading chart…
          </p>
        ) : walletError || !wallet ? (
          <p className="py-10 text-center text-sm text-rose-300" role="alert">
            Could not load portfolio chart.
          </p>
        ) : (
          <ProfilePortfolioChart
            variant="mobile"
            deposit={wallet.deposit}
            earnings={wallet.earnings}
            transactions={wallet.transactions}
          />
        )}
      </section>

      <HomePromoMarquee boards={promoBoards} />

      <section aria-label="Recent activity" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100">
            Recent activity
          </h2>
          <Link
            href="/user/transaction"
            className="rounded-full bg-slate-950 px-3 py-1 text-xs font-medium text-slate-300 ring-1 ring-slate-800/80 transition-colors hover:bg-slate-900 hover:text-slate-100"
          >
            see all
          </Link>
        </div>

        {walletLoading ? (
          <p className="text-sm text-slate-500">Loading activity…</p>
        ) : walletError ? (
          <p className="text-sm text-rose-300" role="alert">
            Could not load activity.
          </p>
        ) : recent.length === 0 ? (
          <div className="rounded-2xl bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
            <p className="text-sm font-medium text-slate-200">
              No activity yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Deposits, plans, and harvests will show up here.
            </p>
          </div>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-slate-800/55">
            {recent.map((item) => (
              <WalletTransactionRow key={item.id} item={item} embedded />
            ))}
          </ul>
        )}
      </section>
    </UserPageFrame>
  )
}
