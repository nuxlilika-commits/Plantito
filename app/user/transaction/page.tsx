"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { isSameDay, parseISO } from "date-fns"
import { CalendarDays, Filter, Search, X } from "lucide-react"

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
import { MemberHeaderAvatar } from "@/components/user/member-header-avatar"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WalletTransactionDetailDrawer } from "@/components/user/wallet-transaction-detail-drawer"
import { WalletTransactionRow } from "@/components/user/wallet-transaction-row"
import { useWalletTransactions } from "@/hooks/use-wallet-transactions"
import type { WalletActivity, WalletActivityKind } from "@/lib/mock/wallet"
import { cn } from "cn"

export default function TransactionPage() {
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

  return (
    <UserPageFrame
      bodyClassName="overflow-hidden bg-[#f4f7f0] text-slate-900"
      header={
        <UserPageHeader
          hideAvatar
          flush
          transparent={false}
          showBottomRule={false}
          className="!py-0"
          brand={<MemberHeaderAvatar srOnlyLabel="History" />}
        />
      }
    >
      <section aria-label="History" className="shrink-0 space-y-2.5">
        <h1 className="font-brand text-[1.75rem] font-bold leading-[1.1] tracking-tight text-slate-50">
          My <span className="text-lime-700">History</span>
        </h1>
        <p className="max-w-[20rem] text-[15px] leading-snug text-slate-500">
          Deposits, plans, harvests, and cash-outs in one place.
        </p>
      </section>

      {error ? (
        <p className="text-base text-rose-700" role="alert">
          Could not load history: {error}
        </p>
      ) : transactions === null ? (
        <p className="text-base text-slate-500">Loading history…</p>
      ) : transactions.length === 0 ? (
        <div className="bg-white px-4 py-8 text-center shadow-[0_6px_18px_rgba(31,44,28,0.08)]">
          <p className="text-base font-medium text-slate-50">
            No history yet
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            Deposits, plans, harvests, and cash-outs will show up here.
          </p>
          <Link
            href="/user/package"
            className="mt-4 inline-flex min-h-11 items-center bg-lime-400 px-4 text-base font-semibold text-slate-950 transition-colors hover:bg-lime-300"
          >
            Browse seeds
          </Link>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <div className="relative shrink-0">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-500"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search history"
              aria-label="Search history"
              className={cn(
                "h-12 rounded-none border-0 bg-white py-2.5 pl-11 text-base text-slate-50 shadow-[0_6px_18px_rgba(31,44,28,0.08)] placeholder:text-slate-600",
                "focus-visible:ring-0",
                selectedDate ? "pr-28" : kindFilter !== "all" ? "pr-24" : "pr-14",
              )}
            />
            <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
              {selectedDate ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedDate(undefined)}
                  aria-label="Clear date filter"
                  className="size-11 text-slate-500 hover:bg-slate-100 hover:text-slate-50"
                >
                  <X className="size-4" aria-hidden />
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Filter history"
                    aria-pressed={kindFilter !== "all"}
                    className={cn(
                      "size-11 text-slate-500 hover:bg-slate-100 hover:text-slate-50",
                      kindFilter !== "all" && "text-lime-700 hover:text-lime-700",
                    )}
                  >
                    <Filter className="size-5" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="min-w-40 border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700/80"
                >
                  <DropdownMenuRadioGroup
                    value={kindFilter}
                    onValueChange={(value) =>
                      setKindFilter(value as WalletActivityKind | "all")
                    }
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
                      "size-11 text-slate-500 hover:bg-slate-100 hover:text-slate-50",
                      selectedDate && "text-lime-700 hover:text-lime-700",
                    )}
                  >
                    <CalendarDays className="size-5" aria-hidden />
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
                    onSelect={(date) => {
                      setSelectedDate(date)
                      setDateOpen(false)
                    }}
                    defaultMonth={selectedDate}
                    className="bg-transparent"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white px-4 py-8 text-center shadow-[0_6px_18px_rgba(31,44,28,0.08)]">
              <p className="text-base font-medium text-slate-50">
                No matching history
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                Try another search or clear the date filter.
              </p>
            </div>
          ) : (
            <ul className="history-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-white shadow-[0_6px_18px_rgba(31,44,28,0.08)]">
              {filtered.map((item) => (
                <WalletTransactionRow
                  key={item.id}
                  item={item}
                  embedded
                  onSelect={setSelected}
                />
              ))}
            </ul>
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
