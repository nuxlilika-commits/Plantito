"use client"

import {
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
} from "react"
import {
  endOfDay,
  format,
  isWithinInterval,
  parseISO,
  startOfDay,
} from "date-fns"
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  PieChart as PieChartIcon,
  Search,
  X,
} from "lucide-react"
import { type DateRange } from "react-day-picker"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { StatCard } from "@/components/admin/stat-card"
import { Separator } from "@/components/ui/separator"
import { WithdrawalChart } from "./withdrawal-chart"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useAdminQueue } from "@/components/admin/admin-queue-context"
import {
  type Withdrawal,
  type WithdrawalStatus,
} from "@/lib/mock/withdrawals"
import { reviewWithdrawal } from "@/lib/supabase/data"

type StatusFilter = "all" | WithdrawalStatus

const PAGE_SIZE = 5

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

const countFormatter = new Intl.NumberFormat("en-PH")

function formatPeso(value: number) {
  return pesoFormatter.format(value)
}

function formatCount(value: number) {
  return countFormatter.format(value)
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

const statusMeta: Record<
  WithdrawalStatus,
  { label: string; boxClass: string; hint: string }
> = {
  pending: {
    label: "Pending",
    boxClass: "bg-amber-400",
    hint: "Awaiting payout review",
  },
  approved: {
    label: "Approved",
    boxClass: "bg-lime-400",
    hint: "Funds released to member payout account",
  },
  rejected: {
    label: "Rejected",
    boxClass: "bg-rose-500",
    hint: "Withdrawal could not be processed",
  },
}

const rangeStart = new Date(0)
const rangeEnd = new Date()

function formatDateRangeLabel(range: DateRange | undefined) {
  if (!range?.from) return "All time"
  if (!range.to || range.from.getTime() === range.to.getTime()) {
    return format(range.from, "MMM d, yyyy")
  }
  return `${format(range.from, "MMM d")} – ${format(range.to, "MMM d, yyyy")}`
}

const calendarClassName =
  "w-full rounded-none bg-transparent text-slate-100 [--cell-radius:0.5rem] [&_button[data-range-middle=true]]:bg-cyan-400/10 [&_button[data-range-middle=true]]:text-slate-200 [&_button[data-range-start=true]]:bg-cyan-400/25 [&_button[data-range-start=true]]:text-cyan-100 [&_button[data-range-end=true]]:bg-cyan-400/25 [&_button[data-range-end=true]]:text-cyan-100 [&_button[data-selected-single=true]]:bg-cyan-400/25 [&_button[data-selected-single=true]]:text-cyan-100"

const calendarClassNames = {
  range_start:
    "relative isolate z-0 rounded-l-(--cell-radius) bg-cyan-400/10 after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-cyan-400/10",
  range_middle: "rounded-none bg-cyan-400/10",
  range_end:
    "relative isolate z-0 rounded-r-(--cell-radius) bg-cyan-400/10 after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-cyan-400/10",
  today:
    "rounded-(--cell-radius) bg-slate-800/80 text-slate-100 data-[selected=true]:rounded-none",
  weekday:
    "flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-slate-500 select-none",
  caption_label: "text-sm font-medium text-slate-200 select-none",
  button_previous:
    "size-(--cell-size) p-0 text-slate-400 select-none hover:bg-slate-800 hover:text-slate-100 aria-disabled:opacity-50",
  button_next:
    "size-(--cell-size) p-0 text-slate-400 select-none hover:bg-slate-800 hover:text-slate-100 aria-disabled:opacity-50",
}

function DateRangeCalendar({
  dateRange,
  onSelect,
}: {
  dateRange: DateRange | undefined
  onSelect: (range: DateRange | undefined) => void
}) {
  return (
    <Calendar
      mode="range"
      numberOfMonths={1}
      selected={dateRange}
      defaultMonth={dateRange?.from ?? rangeEnd}
      disabled={{ before: rangeStart, after: rangeEnd }}
      onSelect={onSelect}
      className={calendarClassName}
      classNames={calendarClassNames}
    />
  )
}

function DateFilterTrigger({
  dateLabel,
  ...props
}: ComponentProps<typeof Button> & { dateLabel: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={dateLabel}
      title={dateLabel}
      className="size-9 shrink-0 border-slate-700 bg-slate-900/80 p-0 text-slate-300 hover:bg-slate-800 hover:text-slate-100 sm:h-9 sm:w-auto sm:min-w-[11.5rem] sm:justify-start sm:gap-2 sm:px-3 aria-expanded:border-cyan-400/40 aria-expanded:bg-cyan-400/10 aria-expanded:text-cyan-100"
      {...props}
    >
      <CalendarDays aria-hidden="true" className="size-3.5 text-cyan-300" />
      <span className="hidden truncate sm:inline">{dateLabel}</span>
    </Button>
  )
}

function StatusBadge({ status }: { status: WithdrawalStatus }) {
  const meta = statusMeta[status]
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 rounded-[2px] ${meta.boxClass}`}
      />
      {meta.label}
    </span>
  )
}

function WithdrawalDetail({
  withdrawal,
  reviewNote,
  onReviewNoteChange,
  onApprove,
  onReject,
  onClose,
  compact = false,
}: {
  withdrawal: Withdrawal
  reviewNote: string
  onReviewNoteChange: (value: string) => void
  onApprove: () => void
  onReject: () => void
  onClose: () => void
  compact?: boolean
}) {
  const isPending = withdrawal.status === "pending"
  const noteId = compact
    ? "withdrawal-review-note-mobile"
    : "withdrawal-review-note"

  return (
    <div className={compact ? "flex flex-col" : "flex h-full flex-col"}>
      <div
        className={
          compact
            ? "border-b border-slate-800/80 px-4 py-3"
            : "border-b border-slate-800/80 px-5 py-5"
        }
      >
        <div className="flex items-center gap-3">
          <Avatar
            size={compact ? "default" : "lg"}
            className="bg-slate-900 ring-1 ring-slate-700/80"
          >
            <AvatarFallback className="bg-slate-900 text-sm font-medium text-cyan-300">
              {initials(withdrawal.memberName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2
                className={
                  compact
                    ? "truncate text-base font-semibold text-slate-50"
                    : "truncate text-lg font-semibold text-slate-50"
                }
              >
                {withdrawal.memberName}
              </h2>
              <StatusBadge status={withdrawal.status} />
            </div>
            <p className="truncate font-mono text-sm text-slate-400">
              @{withdrawal.username}
            </p>
          </div>
        </div>
      </div>

      <div
        className={
          compact
            ? "space-y-3 px-4 py-3"
            : "flex-1 space-y-6 overflow-y-auto px-5 py-5"
        }
      >
        <div
          className={
            compact ? "grid grid-cols-2 gap-2" : "grid grid-cols-2 gap-3"
          }
        >
          <div
            className={
              compact
                ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
                : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
            }
          >
            <p className="text-xs text-slate-500">Amount</p>
            <p
              className={
                compact
                  ? "mt-0.5 font-mono text-sm text-slate-50 tabular-nums"
                  : "mt-1 font-mono text-base text-slate-50 tabular-nums"
              }
            >
              {formatPeso(withdrawal.amount)}
            </p>
          </div>
          <div
            className={
              compact
                ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
                : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
            }
          >
            <p className="text-xs text-slate-500">Method</p>
            <p
              className={
                compact
                  ? "mt-0.5 truncate text-sm text-slate-50"
                  : "mt-1 text-base text-slate-50"
              }
            >
              {withdrawal.method}
            </p>
          </div>
          <div
            className={
              compact
                ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
                : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
            }
          >
            <p className="text-xs text-slate-500">Account name</p>
            <p
              className={
                compact
                  ? "mt-0.5 truncate text-xs text-slate-200"
                  : "mt-1 text-sm text-slate-200"
              }
            >
              {withdrawal.accountName}
            </p>
          </div>
          <div
            className={
              compact
                ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
                : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
            }
          >
            <p className="text-xs text-slate-500">Account number</p>
            <p
              className={
                compact
                  ? "mt-0.5 truncate font-mono text-xs text-slate-200"
                  : "mt-1 font-mono text-sm text-slate-200"
              }
            >
              {withdrawal.accountNumber}
            </p>
          </div>
        </div>

        <dl className={compact ? "space-y-1.5 text-sm" : "space-y-3 text-sm"}>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Withdrawal ID</dt>
            <dd className="font-mono text-right text-slate-200">
              {withdrawal.id}
            </dd>
          </div>
          {!compact && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Member ID</dt>
              <dd className="font-mono text-right text-slate-200">
                {withdrawal.memberId}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Requested</dt>
            <dd className="text-right text-slate-200">
              {format(
                parseISO(withdrawal.requestedAt),
                compact ? "MMM d · h:mm a" : "MMM d, yyyy · h:mm a",
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Reviewed</dt>
            <dd className="text-right text-slate-200">
              {withdrawal.reviewedAt
                ? format(
                    parseISO(withdrawal.reviewedAt),
                    compact ? "MMM d · h:mm a" : "MMM d, yyyy · h:mm a",
                  )
                : "—"}
            </dd>
          </div>
          {!compact && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Status</dt>
              <dd className="max-w-[14rem] text-right text-slate-300">
                {statusMeta[withdrawal.status].hint}
              </dd>
            </div>
          )}
          {withdrawal.note && (
            <div className="space-y-1.5">
              <dt className="text-slate-500">Note</dt>
              <dd className="rounded-lg bg-slate-900/70 px-3 py-2.5 text-slate-300 ring-1 ring-slate-800/80">
                {withdrawal.note}
              </dd>
            </div>
          )}
        </dl>

        {isPending && (
          <div className={compact ? "space-y-1.5" : "space-y-2"}>
            <Label
              htmlFor={noteId}
              className="text-xs font-medium tracking-wide text-slate-400 uppercase"
            >
              Review note
            </Label>
            <Textarea
              id={noteId}
              value={reviewNote}
              onChange={(event) => onReviewNoteChange(event.target.value)}
              placeholder="Optional note for approval or rejection"
              className={
                compact
                  ? "min-h-16 border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500"
                  : "min-h-20 border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500"
              }
            />
          </div>
        )}
      </div>

      <div
        className={
          compact
            ? "space-y-2 border-t border-slate-800/80 px-4 py-3"
            : "space-y-2 border-t border-slate-800/80 px-5 py-4"
        }
      >
        {isPending ? (
          <>
            <Button
              type="button"
              className="h-9 w-full bg-lime-400 text-slate-950 hover:bg-lime-300"
              onClick={onApprove}
            >
              <Check aria-hidden="true" className="size-3.5" />
              Approve withdrawal
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 w-full border-rose-400/40 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20 hover:text-rose-100"
              onClick={onReject}
            >
              <X aria-hidden="true" className="size-3.5" />
              Reject
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
            onClick={onClose}
          >
            Close
          </Button>
        )}
      </div>
    </div>
  )
}

export default function WithdrawalPage() {
  const { withdrawals, error: queueError, refresh } = useAdminQueue()
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reviewNote, setReviewNote] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [dateOpen, setDateOpen] = useState(false)
  const [isDesktopDatePicker, setIsDesktopDatePicker] = useState(false)
  const [showStatusChart, setShowStatusChart] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined)

  useEffect(() => {
    const dateMedia = window.matchMedia("(min-width: 640px)")
    const desktopMedia = window.matchMedia("(min-width: 1024px)")

    const syncDate = () => {
      setIsDesktopDatePicker(dateMedia.matches)
      setDateOpen(false)
    }
    const syncDesktop = () => {
      setIsDesktop(desktopMedia.matches)
      if (desktopMedia.matches) setShowStatusChart(false)
    }

    syncDate()
    syncDesktop()
    dateMedia.addEventListener("change", syncDate)
    desktopMedia.addEventListener("change", syncDesktop)
    return () => {
      dateMedia.removeEventListener("change", syncDate)
      desktopMedia.removeEventListener("change", syncDesktop)
    }
  }, [])

  const selectedWithdrawal =
    withdrawals.find((w) => w.id === selectedId) ?? null
  const dateLabel = formatDateRangeLabel(dateRange)

  function handleDateSelect(range: DateRange | undefined) {
    setDateRange(range)
    setPage(1)
  }

  function handleDateReset() {
    setDateRange(undefined)
    setPage(1)
    setDateOpen(false)
  }

  const inDateRange = useMemo(() => {
    if (!dateRange?.from) return withdrawals

    const from = startOfDay(dateRange.from)
    const to = endOfDay(dateRange.to ?? dateRange.from)

    return withdrawals.filter((withdrawal) =>
      isWithinInterval(parseISO(withdrawal.requestedAt), {
        start: from,
        end: to,
      }),
    )
  }, [withdrawals, dateRange])

  const counts = useMemo(() => {
    return inDateRange.reduce(
      (acc, withdrawal) => {
        acc.total += 1
        acc[withdrawal.status] += 1
        if (withdrawal.status === "approved") {
          acc.approvedVolume += withdrawal.amount
        }
        return acc
      },
      {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        approvedVolume: 0,
      },
    )
  }, [inDateRange])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return inDateRange.filter((withdrawal) => {
      if (statusFilter !== "all" && withdrawal.status !== statusFilter)
        return false
      if (!q) return true
      return (
        withdrawal.memberName.toLowerCase().includes(q) ||
        withdrawal.username.toLowerCase().includes(q) ||
        withdrawal.id.toLowerCase().includes(q) ||
        withdrawal.accountName.toLowerCase().includes(q) ||
        withdrawal.accountNumber.toLowerCase().includes(q) ||
        withdrawal.method.toLowerCase().includes(q)
      )
    })
  }, [inDateRange, query, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(Math.max(1, page), totalPages)

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  const dateKey = dateRange?.from
    ? `${dateRange.from.toISOString()}|${(dateRange.to ?? dateRange.from).toISOString()}`
    : "all"

  const listKey = `${statusFilter}|${query.trim().toLowerCase()}|${dateKey}|${currentPage}`

  const statusFilters: { value: StatusFilter; label: string; count: number }[] =
    [
      { value: "all", label: "All", count: counts.total },
      { value: "pending", label: "Pending", count: counts.pending },
      { value: "approved", label: "Approved", count: counts.approved },
      { value: "rejected", label: "Rejected", count: counts.rejected },
    ]

  const summaryStats: {
    key: string
    label: string
    value: string
  }[] = [
    {
      key: "pending",
      label: "Pending",
      value: formatCount(counts.pending),
    },
    {
      key: "approved",
      label: "Approved",
      value: formatCount(counts.approved),
    },
  ]

  async function handleApprove() {
    if (!selectedWithdrawal || selectedWithdrawal.status !== "pending") return
    const note = reviewNote.trim() || null
    try {
      await reviewWithdrawal(
        selectedWithdrawal.id,
        "approved",
        note ?? undefined,
      )
    } catch (error) {
      toast.error("Withdrawal review failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    toast.success("Withdrawal approved", {
      description: `${formatPeso(selectedWithdrawal.amount)} released to @${selectedWithdrawal.username}.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
    setConfirmOpen(false)
    setSelectedId(null)
    setReviewNote("")
  }

  async function handleReject() {
    if (!selectedWithdrawal || selectedWithdrawal.status !== "pending") return
    const note = reviewNote.trim()
    if (!note) {
      toast.error("Add a rejection note", {
        description: "Explain why this withdrawal could not be processed.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }
    try {
      await reviewWithdrawal(selectedWithdrawal.id, "rejected", note)
    } catch (error) {
      toast.error("Withdrawal review failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    toast.success("Withdrawal rejected", {
      description: `${selectedWithdrawal.id} marked as rejected.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
    setSelectedId(null)
    setReviewNote("")
  }

  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand space-y-6">
          <AdminPageBanner page="withdrawal" />
          {queueError ? (
            <p className="text-sm text-rose-300" role="alert">
              Could not load request queues: {queueError}
              <button
                type="button"
                onClick={() => void refresh()}
                className="ml-2 underline"
              >
                Retry
              </button>
            </p>
          ) : null}
          {!isDesktop ? (
            <header className="flex flex-col items-center gap-3 sm:flex-row sm:items-end sm:justify-end sm:gap-4">
              <div className="flex flex-col items-center gap-3 sm:items-end">
                <div className="text-center sm:text-right">
                  <p className="text-xs font-medium tracking-[0.14em] text-slate-500 uppercase">
                    Total Withdrawal
                  </p>
                  <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-emerald-400 tabular-nums sm:text-5xl">
                    {formatPeso(counts.approvedVolume)}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className={
                    showStatusChart
                      ? "h-9 shrink-0 border-cyan-400/40 bg-cyan-400/10 text-cyan-100 hover:bg-cyan-400/20 hover:text-cyan-50"
                      : "h-9 shrink-0 border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                  }
                  aria-pressed={showStatusChart}
                  onClick={() => setShowStatusChart((open) => !open)}
                >
                  <PieChartIcon
                    aria-hidden="true"
                    className="size-3.5 text-cyan-300"
                  />
                  {showStatusChart ? "Hide chart" : "Status chart"}
                </Button>
              </div>
            </header>
          ) : null}
          <Separator className="bg-slate-800/80" />
        </div>

        {!isDesktop && showStatusChart && (
          <section
            aria-label="Withdrawal status chart"
            className="login-enter login-enter-form rounded-xl bg-slate-950/55 px-4 py-5 ring-1 ring-slate-800/80 backdrop-blur-sm"
          >
            <WithdrawalChart
              total={counts.total}
              pending={counts.pending}
              approved={counts.approved}
              rejected={counts.rejected}
            />
          </section>
        )}

        <section
          aria-label="Withdrawal requests"
          className="login-enter login-enter-footer overflow-hidden rounded-xl bg-slate-950/55 ring-1 ring-slate-800/80 backdrop-blur-sm"
        >
          {isDesktop && (
            <div
              aria-label="Withdrawal summary"
              className="grid grid-cols-4 gap-3 border-b border-slate-800/80 p-4"
            >
              {summaryStats.map((stat) => (
                <StatCard
                  key={stat.key}
                  value={stat.value}
                  label={stat.label}
                  split="50/50"
                />
              ))}
              <div className="col-span-2 min-w-0 rounded-xl bg-slate-950/55 text-slate-100 ring-1 ring-slate-800/80">
                <div className="flex min-h-20 items-center justify-between gap-4 px-4 sm:px-5">
                  <p className="mt-1 min-w-0 whitespace-nowrap font-mono text-4xl font-bold tracking-tight text-emerald-400 tabular-nums sm:text-5xl">
                    {formatPeso(counts.approvedVolume)}
                  </p>
                  <p className="shrink-0 text-right text-xs font-medium tracking-[0.14em] text-emerald-400/80 uppercase sm:text-slate-500">
                    Total Withdrawal
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-4 border-b border-slate-800/80 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex w-full items-center gap-2 lg:max-w-xl">
                <div className="relative min-w-0 flex-1">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-500"
                  />
                  <Input
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value)
                      setPage(1)
                    }}
                    placeholder="Search member, account, or withdrawal ID"
                    className="h-9 border-slate-700 bg-slate-900/60 pr-3 pl-9 text-slate-100 placeholder:text-slate-500 focus-visible:border-slate-700 focus-visible:ring-0"
                    aria-label="Search withdrawals"
                  />
                </div>

                {isDesktopDatePicker ? (
                  <Popover open={dateOpen} onOpenChange={setDateOpen}>
                    <PopoverTrigger asChild>
                      <DateFilterTrigger dateLabel={dateLabel} />
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      side="bottom"
                      sideOffset={8}
                      className="w-auto border-0 bg-slate-950 p-0 text-slate-100 shadow-xl ring-1 ring-slate-700/80"
                    >
                      <PopoverHeader className="border-b border-slate-800 px-3 py-2.5">
                        <PopoverTitle className="text-sm text-slate-100">
                          Date range
                        </PopoverTitle>
                        <PopoverDescription className="text-xs text-slate-400">
                          Filter withdrawals by requested date.
                        </PopoverDescription>
                      </PopoverHeader>
                      <DateRangeCalendar
                        dateRange={dateRange}
                        onSelect={handleDateSelect}
                      />
                      <div className="flex items-center justify-between gap-2 border-t border-slate-800 px-3 py-2.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                          onClick={handleDateReset}
                        >
                          All time
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="bg-lime-400 text-slate-950 hover:bg-lime-300"
                          onClick={() => setDateOpen(false)}
                        >
                          Apply
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                ) : (
                  <>
                    <DateFilterTrigger
                      dateLabel={dateLabel}
                      onClick={() => setDateOpen(true)}
                    />
                    <Drawer open={dateOpen} onOpenChange={setDateOpen}>
                      <DrawerContent className="border-slate-800 bg-slate-950 text-slate-100">
                        <DrawerHeader className="border-b border-slate-800 text-left">
                          <DrawerTitle className="text-slate-100">
                            Date range
                          </DrawerTitle>
                          <DrawerDescription className="text-slate-400">
                            Filter withdrawals by requested date.
                          </DrawerDescription>
                        </DrawerHeader>
                        <div className="flex justify-center overflow-y-auto px-2">
                          <DateRangeCalendar
                            dateRange={dateRange}
                            onSelect={handleDateSelect}
                          />
                        </div>
                        <DrawerFooter className="flex-row border-t border-slate-800">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="flex-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                            onClick={handleDateReset}
                          >
                            All time
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="flex-1 bg-lime-400 text-slate-950 hover:bg-lime-300"
                            onClick={() => setDateOpen(false)}
                          >
                            Apply
                          </Button>
                        </DrawerFooter>
                      </DrawerContent>
                    </Drawer>
                  </>
                )}
              </div>

              <div
                role="tablist"
                aria-label="Filter by status"
                className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end"
              >
                {statusFilters.map((filter) => {
                  const isSelected = statusFilter === filter.value
                  return (
                    <button
                      key={filter.value}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => {
                        setStatusFilter(filter.value)
                        setPage(1)
                      }}
                      className={
                        isSelected
                          ? "inline-flex items-center gap-1.5 rounded-md bg-cyan-400/15 px-2.5 py-1.5 text-sm font-medium text-cyan-200 ring-1 ring-cyan-400/35 transition-colors"
                          : "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-400 ring-1 ring-transparent transition-colors hover:bg-slate-900/80 hover:text-slate-200"
                      }
                    >
                      {filter.label}
                      <span
                        className={
                          isSelected
                            ? "font-mono text-xs text-cyan-300/80 tabular-nums"
                            : "font-mono text-xs text-slate-500 tabular-nums"
                        }
                      >
                        {formatCount(filter.count)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="h-[23.5rem] lg:h-[28.5rem]">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800/80 hover:bg-transparent">
                  <TableHead className="px-4 text-slate-400 sm:px-5">
                    Member
                  </TableHead>
                  <TableHead className="text-slate-400">Amount</TableHead>
                  <TableHead className="hidden text-slate-400 md:table-cell">
                    Method
                  </TableHead>
                  <TableHead className="hidden text-slate-400 lg:table-cell">
                    Requested
                  </TableHead>
                  <TableHead className="text-slate-400">Status</TableHead>
                  <TableHead className="w-12 px-4 text-right text-slate-400 sm:px-5">
                    <span className="sr-only">View</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody key={listKey}>
                {pageItems.length === 0 ? (
                  <TableRow className="members-row-enter border-0 hover:bg-transparent">
                    <TableCell
                      colSpan={6}
                      className="h-[20.5rem] px-4 text-center align-middle text-sm text-slate-500 sm:px-5 lg:h-[25.5rem]"
                    >
                      No withdrawals match this search.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {pageItems.map((withdrawal, index) => (
                      <TableRow
                        key={withdrawal.id}
                        className="members-row-enter border-slate-800/80 hover:bg-slate-900/40"
                        style={{ animationDelay: `${index * 45}ms` }}
                      >
                        <TableCell className="h-[4.1rem] px-4 py-3 sm:px-5 lg:h-[5.1rem] lg:py-5">
                          <div className="flex items-center gap-3">
                            <Avatar className="bg-slate-900 ring-1 ring-slate-700/80">
                              <AvatarFallback className="bg-slate-900 text-xs font-medium text-cyan-300">
                                {initials(withdrawal.memberName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-50">
                                {withdrawal.memberName}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                @{withdrawal.username}
                                <span className="hidden sm:inline">
                                  {" "}
                                  · {withdrawal.accountNumber}
                                </span>
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-sm text-slate-100 tabular-nums">
                          {formatPeso(withdrawal.amount)}
                        </TableCell>
                        <TableCell className="hidden text-sm text-slate-300 md:table-cell">
                          {withdrawal.method}
                        </TableCell>
                        <TableCell className="hidden text-sm text-slate-300 lg:table-cell">
                          {format(
                            parseISO(withdrawal.requestedAt),
                            "MMM d · h:mm a",
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={withdrawal.status} />
                        </TableCell>
                        <TableCell className="px-4 text-right sm:px-5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`View ${withdrawal.memberName}`}
                            className="text-slate-400 hover:bg-transparent hover:text-slate-100"
                            onClick={() => {
                              setSelectedId(withdrawal.id)
                              setReviewNote("")
                            }}
                          >
                            <Eye aria-hidden="true" className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {Array.from(
                      { length: PAGE_SIZE - pageItems.length },
                      (_, index) => (
                        <TableRow
                          key={`spacer-${index}`}
                          aria-hidden="true"
                          className="border-slate-800/80 hover:bg-transparent"
                        >
                          <TableCell
                            colSpan={6}
                            className="h-[4.1rem] px-4 py-3 sm:px-5 lg:h-[5.1rem] lg:py-5"
                          />
                        </TableRow>
                      ),
                    )}
                  </>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-800/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-slate-500 tabular-nums">
              Page {currentPage} of {totalPages} · {PAGE_SIZE} per page
            </p>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1 || filtered.length === 0}
                aria-label="Previous page"
                className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
              >
                <ChevronLeft aria-hidden="true" className="size-3.5" />
                Prev
              </Button>
              {Array.from({ length: totalPages }, (_, index) => {
                const pageNumber = index + 1
                const isActive = pageNumber === currentPage
                return (
                  <Button
                    key={pageNumber}
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={filtered.length === 0}
                    aria-label={`Page ${pageNumber}`}
                    aria-current={isActive ? "page" : undefined}
                    className={
                      isActive
                        ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-200 hover:bg-cyan-400/20 hover:text-cyan-100"
                        : "border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    }
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </Button>
                )
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages || filtered.length === 0}
                aria-label="Next page"
                className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
                onClick={() =>
                  setPage(Math.min(totalPages, currentPage + 1))
                }
              >
                Next
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </div>
        </section>
      </div>

      {isDesktop ? (
        <Sheet
          open={selectedWithdrawal !== null}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedId(null)
              setReviewNote("")
            }
          }}
        >
          <SheetContent
            side="right"
            showCloseButton={false}
            className="w-full gap-0 border-l border-slate-800 bg-slate-950 p-0 text-slate-100 sm:max-w-md"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>
                {selectedWithdrawal
                  ? `Withdrawal ${selectedWithdrawal.id}`
                  : "Withdrawal details"}
              </SheetTitle>
              <SheetDescription>
                Review withdrawal amount, payout account, and approval status.
              </SheetDescription>
            </SheetHeader>
            {selectedWithdrawal && (
              <WithdrawalDetail
                withdrawal={selectedWithdrawal}
                reviewNote={reviewNote}
                onReviewNoteChange={setReviewNote}
                onApprove={() => setConfirmOpen(true)}
                onReject={handleReject}
                onClose={() => {
                  setSelectedId(null)
                  setReviewNote("")
                  setConfirmOpen(false)
                }}
              />
            )}
          </SheetContent>
        </Sheet>
      ) : (
        <Drawer
          open={selectedWithdrawal !== null}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedId(null)
              setReviewNote("")
              setConfirmOpen(false)
            }
          }}
        >
          <DrawerContent className="border-slate-800 bg-slate-950 text-slate-100">
            <DrawerHeader className="sr-only">
              <DrawerTitle>
                {selectedWithdrawal
                  ? `Withdrawal ${selectedWithdrawal.id}`
                  : "Withdrawal details"}
              </DrawerTitle>
              <DrawerDescription>
                Review withdrawal amount, payout account, and approval status.
              </DrawerDescription>
            </DrawerHeader>
            {selectedWithdrawal && (
              <WithdrawalDetail
                withdrawal={selectedWithdrawal}
                reviewNote={reviewNote}
                onReviewNoteChange={setReviewNote}
                onApprove={() => setConfirmOpen(true)}
                onReject={handleReject}
                onClose={() => {
                  setSelectedId(null)
                  setReviewNote("")
                  setConfirmOpen(false)
                }}
                compact
              />
            )}
          </DrawerContent>
        </Drawer>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="z-[60] border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-50">
              Approve withdrawal?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              {selectedWithdrawal
                ? `Release ${formatPeso(selectedWithdrawal.amount)} to @${selectedWithdrawal.username} via ${selectedWithdrawal.method}. This cannot be undone.`
                : "Release this withdrawal to the member."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-900/60">
            <AlertDialogCancel className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-lime-400 text-slate-950 hover:bg-lime-300"
              onClick={handleApprove}
            >
              Approve withdrawal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
