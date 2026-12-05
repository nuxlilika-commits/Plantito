"use client"

import { useMemo } from "react"
import Link from "next/link"

import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WalletTransactionRow } from "@/components/user/wallet-transaction-row"
import { useWalletTransactions } from "@/hooks/use-wallet-transactions"

export default function ClaimedEarningsPage() {
  const { transactions: walletTransactions, error } = useWalletTransactions()
  const earnings = useMemo(
    () => walletTransactions?.filter((item) => item.kind === "earning") ?? null,
    [walletTransactions],
  )

  return (
    <UserPageFrame
      header={
        <UserPageHeader
          title="Claimed earnings"
          description="Rewards claimed from your harvests."
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      {error ? (
        <p className="text-sm text-rose-300" role="alert">
          Could not load earnings: {error}
        </p>
      ) : earnings === null ? (
        <p className="text-sm text-slate-500">Loading claimed earnings…</p>
      ) : earnings.length === 0 ? (
        <div className="rounded-2xl bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
          <p className="text-sm font-medium text-slate-200">
            No claimed earnings yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Rewards you claim from harvests will appear here.
          </p>
          <Link
            href="/user/plant"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-lime-400 px-3 text-sm font-medium text-slate-950 transition-colors hover:bg-lime-300"
          >
            View plant
          </Link>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {earnings.map((item) => (
            <WalletTransactionRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </UserPageFrame>
  )
}