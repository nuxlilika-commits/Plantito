"use client"

import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { isSameDay, parseISO } from "date-fns"
import { CalendarDays, ChevronLeft, ChevronRight, Filter, Search, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WalletTransactionDetailDrawer } from "@/components/user/wallet-transaction-detail-drawer"
import { WalletTransactionRow } from "@/components/user/wallet-transaction-row"
import { useWalletTransactions } from "@/hooks/use-wallet-transactions"
import type { WalletActivity, WalletActivityKind } from "@/lib/mock/wallet"
import { cn } from "cn"

const PAGE_SIZE = 8

function parsePageParam(value: string | null) {
  const parsed = Number.parseInt(value ?? "1", 10)
  if (!Number.isFinite(parsed) || parsed < 1) return 1
  return parsed
}

function TransactionContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { transactions: walletTransactions, error } = useWalletTransactions()
  const transactions = walletTransactions
  const [query, setQuery] = useState("")
  const [selectedDate, setSelectedDate] = useState<Date | undefined>()
  const [dateOpen, setDateOpen] = useState(false)
  const [kindFilter, setKindFilter] = useState<WalletActivityKind | "all">("all")
  const [selected, setSelected] = useState<WalletActivity | null>(null)

  const filtered = useMemo(() => {
    if (!transactions) return []
    const needle = query.trim().toLowerCase()
    return transactions.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) {
        return false
      }
      if (selectedDate && !isSameDay(parseISO(item.at), selectedDate)) {
        return false
      }
      if (!needle) return true
      return (
        item.label.toLowerCase().includes(needle) ||
        item.kind.toLowerCase().includes(needle) ||
        item.status.toLowerCase().includes(needle)
      )
    })
  }, [transactions, query, selectedDate, kindFilter])

  const totalPages = useMemo(() => {
    if (filtered.length === 0) return 1
    return Math.ceil(filtered.length / PAGE_SIZE)
  }, [filtered])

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
    if (transactions === null) return
    const requested = parsePageParam(searchParams.get("page"))
    if (requested > totalPages) setPage(totalPages)
  }, [searchParams, setPage, totalPages, transactions])

  const pageItems = useMemo(() => {
    if (filtered.length === 0) return []
    const start = pageIndex * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, pageIndex])

  function onQueryChange(value: string) {
    setQuery(value)
    setPage(1)
  }

  function onDateSelect(date: Date | undefined) {
    setSelectedDate(date)
    setDateOpen(false)
    setPage(1)
  }

  function onKindFilterChange(value: string) {
    setKindFilter(value as WalletActivityKind | "all")
    setPage(1)
  }

  function clearDate() {
    setSelectedDate(undefined)
    setPage(1)
  }

  return (
    <UserPageFrame
      header={
        <UserPageHeader
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      {error ? (
        <p className="text-sm text-rose-300" role="alert">
          Could not load transactions: {error}
        </p>
      ) : transactions === null ? (
        <p className="text-sm text-slate-500">Loading transactions…</p>
      ) : transactions.length === 0 ? (
        <div className="rounded-2xl bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
          <p className="text-sm font-medium text-slate-200">
            No transactions yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Deposits, plans, harvests, and withdrawals will show up here.
          </p>
          <Link
            href="/user/package"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-lime-400 px-3 text-sm font-medium text-slate-950 transition-colors hover:bg-lime-300"
          >
            Browse packages
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500"
            />
            <Input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search transactions"
              aria-label="Search transactions"
              className={cn(
                "h-11 rounded-xl border-slate-700 bg-slate-900/60 py-2.5 pl-9 text-slate-100 placeholder:text-slate-500",
                "focus-visible:border-slate-600 focus-visible:ring-0",
                selectedDate ? "pr-24" : kindFilter !== "all" ? "pr-20" : "pr-11",
              )}
            />
            <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
              {selectedDate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={clearDate}
                  aria-label="Clear date filter"
                  className="size-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="size-3.5" aria-hidden />
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Filter transactions"
                    aria-pressed={kindFilter !== "all"}
                    className={cn(
                      "size-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100",
                      kindFilter !== "all" && "text-cyan-300 hover:text-cyan-200",
                    )}
                  >
                    <Filter className="size-4" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="min-w-40 border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700/80"
                >
                  <DropdownMenuRadioGroup
                    value={kindFilter}
                    onValueChange={onKindFilterChange}
                  >
                    <DropdownMenuRadioItem value="all">All transactions</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="deposit">Deposits</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="withdrawal">Withdrawals</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="package">Packages</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="earning">Earnings</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <Popover open={dateOpen} onOpenChange={setDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={
                      selectedDate
                        ? "Change date filter"
                        : "Filter by date"
                    }
                    aria-pressed={Boolean(selectedDate)}
                    className={cn(
                      "size-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100",
                      selectedDate && "text-cyan-300 hover:text-cyan-200",
                    )}
                  >
                    <CalendarDays className="size-4" aria-hidden />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  sideOffset={8}
                  className="w-auto border-0 bg-slate-950 p-0 text-slate-100 shadow-xl ring-1 ring-slate-700/80"
                >
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={onDateSelect}
                    defaultMonth={selectedDate}
                    className="bg-transparent"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
              <p className="text-sm font-medium text-slate-200">
                No matching transactions
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try another search or clear the date filter.
              </p>
            </div>
          ) : (
            <>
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
                    {filtered.length} total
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
            </>
          )}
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

export default function TransactionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
          Loading transactions…
        </div>
      }
    >
      <TransactionContent />
    </Suspense>
  )
}
