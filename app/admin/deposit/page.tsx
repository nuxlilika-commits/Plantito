"use client"

import {
  useEffect,
  useMemo,
  useRef,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { StatCard } from "@/components/admin/stat-card"
import { Separator } from "@/components/ui/separator"
import { DepositChart } from "./deposit-chart"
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
  type Deposit,
  type DepositStatus,
} from "@/lib/mock/deposits"
import { reviewDeposit } from "@/lib/supabase/data"

type StatusFilter = DepositStatus

/** Matches measured desktop deposit row height (avatar/receipt cells). */
const ROW_HEIGHT_PX = 73
const MIN_PAGE_SIZE = 5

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

/** Pending rows use request time; reviewed rows use approval time for admin totals. */
function depositActivityAt(deposit: Deposit) {
  if (deposit.status === "pending") return deposit.requestedAt
  return deposit.reviewedAt ?? deposit.requestedAt
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

const statusMeta: Record<
  DepositStatus,
  { label: string; boxClass: string; hint: string }
> = {
  pending: {
    label: "Pending",
    boxClass: "bg-amber-400",
    hint: "Awaiting payment verification",
  },
  confirmed: {
    label: "Approved",
    boxClass: "bg-lime-400",
    hint: "Funds credited to member balance",
  },
  rejected: {
    label: "Rejected",
    boxClass: "bg-rose-500",
    hint: "Payment could not be verified",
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

function StatusBadge({ status }: { status: DepositStatus }) {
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

export default function DepositPage() {
  const { deposits, error: queueError, refresh } = useAdminQueue()
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(MIN_PAGE_SIZE)
  const [receiptPreview, setReceiptPreview] = useState<{
    url: string
    memberName: string
  } | null>(null)
  const [reviewTargetId, setReviewTargetId] = useState<string | null>(null)
  const [reviewNote, setReviewNote] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [dateOpen, setDateOpen] = useState(false)
  const [isDesktopDatePicker, setIsDesktopDatePicker] = useState(false)
  const [showStatusChart, setShowStatusChart] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined)
  const tableViewportRef = useRef<HTMLDivElement | null>(null)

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

  const reviewTarget =
    deposits.find((d) => d.id === reviewTargetId) ?? null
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
    if (!dateRange?.from) return deposits

    const from = startOfDay(dateRange.from)
    const to = endOfDay(dateRange.to ?? dateRange.from)

    return deposits.filter((deposit) =>
      isWithinInterval(parseISO(depositActivityAt(deposit)), {
        start: from,
        end: to,
      }),
    )
  }, [deposits, dateRange])

  const counts = useMemo(() => {
    return inDateRange.reduce(
      (acc, deposit) => {
        acc.total += 1
        acc[deposit.status] += 1
        if (deposit.status === "confirmed") {
          acc.confirmedVolume += deposit.amount
        }
        return acc
      },
      {
        total: 0,
        pending: 0,
        confirmed: 0,
        rejected: 0,
        confirmedVolume: 0,
      },
    )
  }, [inDateRange])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return inDateRange
      .filter((deposit) => {
        if (deposit.status !== statusFilter) return false
        if (!q) return true
        return (
          deposit.memberName.toLowerCase().includes(q) ||
          deposit.username.toLowerCase().includes(q) ||
          deposit.id.toLowerCase().includes(q) ||
          deposit.reference.toLowerCase().includes(q) ||
          deposit.method.toLowerCase().includes(q)
        )
      })
      .sort(
        (a, b) =>
          parseISO(depositActivityAt(b)).getTime() -
          parseISO(depositActivityAt(a)).getTime(),
      )
  }, [inDateRange, query, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(Math.max(1, page), totalPages)

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, currentPage, pageSize])

  const dateKey = dateRange?.from
    ? `${dateRange.from.toISOString()}|${(dateRange.to ?? dateRange.from).toISOString()}`
    : "all"

  const listKey = `${statusFilter}|${query.trim().toLowerCase()}|${dateKey}|${currentPage}|${pageSize}`
  const showActions = statusFilter === "pending"
  const tableColSpan = showActions ? 7 : 6

  useEffect(() => {
    const node = tableViewportRef.current
    if (!node || typeof ResizeObserver === "undefined") return

    const updatePageSize = () => {
      const thead = node.querySelector("thead")
      const theadHeight = thead?.getBoundingClientRect().height ?? 40
      const available = node.clientHeight - theadHeight
      const next = Math.max(
        MIN_PAGE_SIZE,
        Math.floor(available / ROW_HEIGHT_PX),
      )
      setPageSize((prev) => (prev === next ? prev : next))
    }

    const observer = new ResizeObserver(updatePageSize)
    observer.observe(node)
    updatePageSize()
    return () => observer.disconnect()
  }, [])

  const summaryStats: {
    key: StatusFilter
    label: string
    value: string
  }[] = [
    {
      key: "pending",
      label: "Pending",
      value: formatCount(counts.pending),
    },
    {
      key: "confirmed",
      label: "Approved",
      value: formatCount(counts.confirmed),
    },
    {
      key: "rejected",
      label: "Rejected",
      value: formatCount(counts.rejected),
    },
  ]

  function openConfirm(depositId: string) {
    setReviewTargetId(depositId)
    setReviewNote("")
    setRejectOpen(false)
    setConfirmOpen(true)
  }

  function openReject(depositId: string) {
    setReviewTargetId(depositId)
    setReviewNote("")
    setConfirmOpen(false)
    setRejectOpen(true)
  }

  function closeReviewDialogs() {
    setConfirmOpen(false)
    setRejectOpen(false)
    setReviewTargetId(null)
    setReviewNote("")
  }

  async function handleConfirm() {
    if (!reviewTarget || reviewTarget.status !== "pending") return
    try {
      await reviewDeposit(reviewTarget.id, "confirmed")
    } catch (error) {
      toast.error("Deposit review failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    toast.success("Deposit approved", {
      description: `${formatPeso(reviewTarget.amount)} credited to @${reviewTarget.username}.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
    closeReviewDialogs()
  }

  async function handleReject() {
    if (!reviewTarget || reviewTarget.status !== "pending") return
    const note = reviewNote.trim()
    if (!note) {
      toast.error("Add a rejection note", {
        description: "Explain why this deposit could not be verified.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }
    try {
      await reviewDeposit(reviewTarget.id, "rejected", note)
    } catch (error) {
      toast.error("Deposit review failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    toast.success("Deposit rejected", {
      description: `${formatPeso(reviewTarget.amount)} from @${reviewTarget.username} marked as rejected.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
    closeReviewDialogs()
  }

  return (
    <div className="pay-yaman-grid flex h-full min-h-0 flex-col text-slate-100">
      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand shrink-0 space-y-6">
          <AdminPageBanner page="deposit" />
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
                  <p className="text-xs font-medium tracking-[0.14em] text-emerald-400/80 uppercase sm:text-slate-500">
                    Total Deposit
                  </p>
                  <p className="mt-1 text-4xl font-bold tracking-tight text-emerald-400 tabular-nums sm:text-5xl">
                    {formatPeso(counts.confirmedVolume)}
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
          {!isDesktop ? (
            <Separator className="bg-slate-800/80" />
          ) : null}
        </div>

        {!isDesktop && showStatusChart && (
          <section
            aria-label="Deposit status chart"
            className="login-enter login-enter-form shrink-0 rounded-xl bg-slate-950/55 px-4 py-5 ring-1 ring-slate-800/80 backdrop-blur-sm"
          >
            <DepositChart
              total={counts.total}
              pending={counts.pending}
              confirmed={counts.confirmed}
              rejected={counts.rejected}
            />
          </section>
        )}

        <div className="flex min-h-0 flex-1 flex-col">
        <section
          aria-label="Deposit requests"
          className="login-enter login-enter-footer flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-slate-950/55 ring-1 ring-slate-800/80 backdrop-blur-sm"
        >
          <div
            role="tablist"
            aria-label="Filter by status"
            className={
              isDesktop
                ? "grid shrink-0 grid-cols-5 gap-3 border-b border-slate-800/80 p-4"
                : "grid shrink-0 grid-cols-3 gap-3 border-b border-slate-800/80 p-4"
            }
          >
            {summaryStats.map((stat) => (
              <StatCard
                key={stat.key}
                value={stat.value}
                label={stat.label}
                split="50/50"
                selected={statusFilter === stat.key}
                onClick={() => {
                  setStatusFilter(stat.key)
                  setPage(1)
                }}
              />
            ))}
            {isDesktop ? (
              <div className="col-span-2 min-w-0 rounded-xl bg-slate-950/55 text-slate-100 ring-1 ring-slate-800/80">
                <div className="flex min-h-20 items-center justify-between gap-4 px-4 sm:px-5">
                  <p className="mt-1 min-w-0 whitespace-nowrap text-4xl font-bold tracking-tight text-emerald-400 tabular-nums sm:text-5xl">
                    {formatPeso(counts.confirmedVolume)}
                  </p>
                  <p className="shrink-0 text-right text-xs font-medium tracking-[0.14em] text-emerald-400/80 uppercase sm:text-slate-500">
                    Total Deposit
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col gap-4 border-b border-slate-800/80 px-4 py-4 sm:px-5">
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
                  placeholder="Search member, method, or deposit ID"
                  className="h-9 border-slate-700 bg-slate-900/60 pr-3 pl-9 text-slate-100 placeholder:text-slate-500 focus-visible:border-slate-700 focus-visible:ring-0"
                  aria-label="Search deposits"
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
                          Pending by request date; reviewed by approval date.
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
                          Pending by request date; reviewed by approval date.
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
          </div>

          <div ref={tableViewportRef} className="min-h-0 flex-1 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800/80 hover:bg-transparent">
                  <TableHead className="h-10 px-4 text-slate-400 sm:px-5">
                    Member
                  </TableHead>
                  <TableHead className="h-10 text-slate-400">Receipt</TableHead>
                  <TableHead className="h-10 text-slate-400">Amount</TableHead>
                  <TableHead className="hidden h-10 text-slate-400 md:table-cell">
                    Method
                  </TableHead>
                  <TableHead className="hidden h-10 text-slate-400 lg:table-cell">
                    Date
                  </TableHead>
                  <TableHead className="h-10 text-slate-400">Status</TableHead>
                  {showActions ? (
                    <TableHead className="h-10 px-4 text-right text-slate-400 sm:px-5">
                      Actions
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody key={listKey}>
                {pageItems.length === 0 ? (
                  <TableRow className="members-row-enter border-0 hover:bg-transparent">
                    <TableCell
                      colSpan={tableColSpan}
                      className="h-[20rem] px-4 text-center align-middle text-sm text-slate-500 sm:px-5"
                    >
                      No deposits match this search.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {pageItems.map((deposit, index) => (
                      <TableRow
                        key={deposit.id}
                        className="members-row-enter border-slate-800/80 hover:bg-slate-900/40"
                        style={{ animationDelay: `${index * 45}ms` }}
                      >
                        <TableCell className="h-[73px] px-4 py-2 sm:px-5">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              size="sm"
                              className="bg-slate-900 ring-1 ring-slate-700/80"
                            >
                              <AvatarFallback className="bg-slate-900 text-[10px] font-medium text-cyan-300">
                                {initials(deposit.memberName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-50">
                                {deposit.memberName}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                @{deposit.username}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-2">
                          {deposit.receiptUrl ? (
                            <button
                              type="button"
                              aria-label={`View receipt from ${deposit.memberName}`}
                              className="block size-10 overflow-hidden rounded-md bg-slate-950 ring-1 ring-slate-700/80 transition-opacity hover:opacity-90"
                              onClick={() => {
                                setReceiptPreview({
                                  url: deposit.receiptUrl!,
                                  memberName: deposit.memberName,
                                })
                              }}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={deposit.receiptUrl}
                                alt=""
                                className="size-full object-cover"
                              />
                            </button>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-2 text-sm text-slate-100 tabular-nums">
                          {formatPeso(deposit.amount)}
                        </TableCell>
                        <TableCell className="hidden py-2 text-sm text-slate-300 md:table-cell">
                          {deposit.method}
                        </TableCell>
                        <TableCell className="hidden py-2 text-sm text-slate-300 lg:table-cell">
                          {format(
                            parseISO(depositActivityAt(deposit)),
                            "MMM d · h:mm a",
                          )}
                        </TableCell>
                        <TableCell className="py-2">
                          <StatusBadge status={deposit.status} />
                        </TableCell>
                        {showActions ? (
                          <TableCell className="px-4 py-2 text-right sm:px-5">
                            <div className="inline-flex items-center justify-end overflow-hidden rounded-md ring-1 ring-slate-700/70">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Reject ${deposit.memberName}`}
                                className="h-7 gap-1 rounded-none border-0 bg-slate-900/80 px-2 text-xs font-medium text-slate-300 shadow-none hover:bg-slate-800 hover:text-slate-100 sm:px-2.5"
                                onClick={() => openReject(deposit.id)}
                              >
                                <X aria-hidden="true" className="size-3.5" />
                                <span className="hidden sm:inline">Reject</span>
                              </Button>
                              <span
                                aria-hidden="true"
                                className="h-7 w-px shrink-0 bg-slate-700/80"
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Approve ${deposit.memberName}`}
                                className="h-7 gap-1 rounded-none border-0 bg-lime-400 px-2 text-xs font-medium text-slate-950 shadow-none hover:bg-lime-300 hover:text-slate-950 sm:px-2.5"
                                onClick={() => openConfirm(deposit.id)}
                              >
                                <Check aria-hidden="true" className="size-3.5" />
                                <span className="hidden sm:inline">Approve</span>
                              </Button>
                            </div>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                    {Array.from(
                      { length: Math.max(0, pageSize - pageItems.length) },
                      (_, index) => (
                        <TableRow
                          key={`spacer-${index}`}
                          aria-hidden="true"
                          className="border-slate-800/80 hover:bg-transparent"
                        >
                          <TableCell
                            colSpan={tableColSpan}
                            className="h-[73px] px-4 py-2 sm:px-5"
                          />
                        </TableRow>
                      ),
                    )}
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        <nav
          aria-label="Deposit pages"
          className="mt-3 flex shrink-0 flex-col gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-xs text-slate-500 tabular-nums">
            Page {currentPage} of {totalPages} · {pageSize} per page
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
        </nav>
        </div>
      </div>

      <Dialog
        open={receiptPreview !== null}
        onOpenChange={(open) => {
          if (!open) setReceiptPreview(null)
        }}
      >
        <DialogContent
          showCloseButton={false}
          overlayClassName="z-[60] bg-black/85 supports-backdrop-filter:backdrop-blur-sm"
          className="fixed inset-0 top-0 left-0 z-[60] flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-black p-0 text-slate-100 shadow-none ring-0 sm:max-w-none"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>
              {receiptPreview
                ? `Receipt · ${receiptPreview.memberName}`
                : "Receipt"}
            </DialogTitle>
            <DialogDescription>
              Fullscreen deposit receipt preview
            </DialogDescription>
          </DialogHeader>
          <div className="absolute top-3 right-3 z-10">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Close receipt"
              className="size-10 border-slate-600 bg-slate-950/80 text-slate-100 hover:bg-slate-900 hover:text-white"
              onClick={() => setReceiptPreview(null)}
            >
              <X className="size-5" aria-hidden="true" />
            </Button>
          </div>
          {receiptPreview ? (
            <div className="flex min-h-0 flex-1 items-center justify-center p-4 sm:p-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={receiptPreview.url}
                alt={`Deposit receipt from ${receiptPreview.memberName}`}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open) closeReviewDialogs()
          else setConfirmOpen(true)
        }}
      >
        <AlertDialogContent className="z-[60] border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-50">
              Approve deposit?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              {reviewTarget
                ? `Credit ${formatPeso(reviewTarget.amount)} to @${reviewTarget.username} via ${reviewTarget.method}. This cannot be undone.`
                : "Credit this deposit to the member account."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-900/60">
            <AlertDialogCancel className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-lime-400 text-slate-950 hover:bg-lime-300"
              onClick={handleConfirm}
            >
              Approve deposit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={rejectOpen}
        onOpenChange={(open) => {
          if (!open) closeReviewDialogs()
          else setRejectOpen(true)
        }}
      >
        <AlertDialogContent className="z-[60] border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-50">
              Reject deposit?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              {reviewTarget
                ? `Mark ${formatPeso(reviewTarget.amount)} from @${reviewTarget.username} as rejected. Add a note explaining why.`
                : "Add a note explaining why this deposit could not be verified."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2 px-6 pb-2">
            <Label htmlFor="deposit-reject-note" className="text-slate-300">
              Rejection note
            </Label>
            <Textarea
              id="deposit-reject-note"
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
              placeholder="Explain why this deposit could not be verified"
              className="min-h-24 border-slate-700 bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus-visible:border-slate-600 focus-visible:ring-0"
            />
          </div>
          <AlertDialogFooter className="border-slate-800 bg-slate-900/60">
            <AlertDialogCancel className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-500 text-white hover:bg-rose-400"
              onClick={(event) => {
                event.preventDefault()
                void handleReject()
              }}
            >
              Reject deposit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
