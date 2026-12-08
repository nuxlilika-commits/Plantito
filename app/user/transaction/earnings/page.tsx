"use client"

import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WalletTransactionDetailDrawer } from "@/components/user/wallet-transaction-detail-drawer"
import { WalletTransactionRow } from "@/components/user/wallet-transaction-row"
import { useWalletTransactions } from "@/hooks/use-wallet-transactions"
import type { WalletActivity } from "@/lib/mock/wallet"

const PAGE_SIZE = 8

function parsePageParam(value: string | null) {
  const parsed = Number.parseInt(value ?? "1", 10)
  if (!Number.isFinite(parsed) || parsed < 1) return 1
  return parsed
}

function ClaimedEarningsContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { transactions: walletTransactions, error } = useWalletTransactions()
  const earnings = useMemo(
    () => walletTransactions?.filter((item) => item.kind === "earning") ?? null,
    [walletTransactions],
  )
  const [selected, setSelected] = useState<WalletActivity | null>(null)

  const totalPages = useMemo(() => {
    if (!earnings || earnings.length === 0) return 1
    return Math.ceil(earnings.length / PAGE_SIZE)
  }, [earnings])

  const page = Math.min(parsePageParam(searchParams.get("page")), totalPages)
  const pageIndex = page - 1

  const setPage = useCallback(
    (nextPage: number) => {
      const clamped = Math.min(totalPages, Math.max(1, nextPage))
      const params = new URLSearchParams(searchParams.toString())
      if (clamped <= 1) params.delete("page")
      else params.set("page", String(clamped))
      const queryString = params.toString()
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      })
    },
    [pathname, router, searchParams, totalPages],
  )

  useEffect(() => {
    if (earnings === null) return
    const requested = parsePageParam(searchParams.get("page"))
    if (requested > totalPages) setPage(totalPages)
  }, [earnings, searchParams, setPage, totalPages])

  const pageItems = useMemo(() => {
    if (!earnings || earnings.length === 0) return []
    const start = pageIndex * PAGE_SIZE
    return earnings.slice(start, start + PAGE_SIZE)
  }, [earnings, pageIndex])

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
        <div className="space-y-4">
          <ul className="overflow-hidden rounded-2xl bg-slate-800/55">
            {pageItems.map((item) => (
              <WalletTransactionRow
                key={item.id}
                item={item}
                embedded
                onSelect={setSelected}
              />
            ))}
          </ul>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="h-9 border-slate-700 bg-slate-900/40 text-slate-100 hover:bg-slate-800 hover:text-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="size-4" aria-hidden />
                Prev
              </Button>

              <p className="font-mono text-xs tabular-nums text-slate-500">
                {page} / {totalPages}
                <span className="mx-1.5 text-slate-700" aria-hidden>
                  ·
                </span>
                {earnings.length} total
              </p>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="h-9 border-slate-700 bg-slate-900/40 text-slate-100 hover:bg-slate-800 hover:text-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <WalletTransactionDetailDrawer
        item={selected}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      />
    </UserPageFrame>
  )
}

export default function ClaimedEarningsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
          Loading claimed earnings…
        </div>
      }
    >
      <ClaimedEarningsContent />
    </Suspense>
  )
}
