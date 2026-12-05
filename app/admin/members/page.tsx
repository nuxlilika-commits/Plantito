"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { format, isValid, parseISO } from "date-fns"
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  ListFilter,
  PieChart as PieChartIcon,
  Search,
} from "lucide-react"
import { MembersChart } from "./members-chart"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { StatCard } from "@/components/admin/stat-card"
import { Separator } from "@/components/ui/separator"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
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
import { automaticMemberStatus } from "@/lib/mock/account"
import {
  type Member,
  type MemberStatus,
} from "@/lib/mock/members"
import {
  APP_DATA_UPDATED_EVENT,
  loadAdminMembers,
  setMemberStatus,
} from "@/lib/supabase/data"

type StatusFilter = "all" | MemberStatus

const PAGE_SIZE = 5

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
]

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
  MemberStatus,
  {
    label: string
    boxClass: string
    radioClass: string
    selectedClass: string
    hint: string
  }
> = {
  inactive: {
    label: "Inactive",
    boxClass: "bg-amber-400",
    radioClass:
      "border-amber-400/70 focus-visible:border-amber-400 focus-visible:ring-amber-400/30 data-checked:border-amber-400 data-checked:bg-amber-400 dark:data-checked:bg-amber-400",
    selectedClass:
      "bg-amber-400/15 text-amber-100 ring-1 ring-amber-400/40",
    hint: "Automatic — no package purchase yet",
  },
  active: {
    label: "Active",
    boxClass: "bg-lime-400",
    radioClass:
      "border-lime-400/70 focus-visible:border-lime-400 focus-visible:ring-lime-400/30 data-checked:border-lime-400 data-checked:bg-lime-400 dark:data-checked:bg-lime-400",
    selectedClass:
      "bg-lime-400/15 text-lime-100 ring-1 ring-lime-400/40",
    hint: "Automatic — set when a package is purchased",
  },
  suspended: {
    label: "Suspended",
    boxClass: "bg-rose-500",
    radioClass:
      "border-rose-400/70 focus-visible:border-rose-400 focus-visible:ring-rose-400/30 data-checked:border-rose-400 data-checked:bg-rose-500 dark:data-checked:bg-rose-500",
    selectedClass:
      "bg-rose-400/15 text-rose-100 ring-1 ring-rose-400/40",
    hint: "Admin action — blocked from deposits and purchases",
  },
}

function StatusBadge({ status }: { status: MemberStatus }) {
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

function MemberDetail({
  member,
  onSuspendToggle,
  onClose,
  compact = false,
}: {
  member: Member
  onSuspendToggle: (id: string) => void
  onClose: () => void
  compact?: boolean
}) {
  const isSuspended = member.status === "suspended"
  const autoStatus = automaticMemberStatus(member.packagesBought)
  const lastActiveAt = parseISO(member.lastActiveAt)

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
              {initials(member.name)}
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
                {member.name}
              </h2>
              <StatusBadge status={member.status} />
            </div>
            <p className="truncate font-mono text-sm text-slate-400">
              @{member.username}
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
        <div className={compact ? "space-y-2" : "space-y-3"}>
          <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">
            Account status
          </p>
          <div className="rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={member.status} />
              {!isSuspended && (
                <span className="text-[0.65rem] font-medium tracking-wide text-slate-500 uppercase">
                  Automatic
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              {isSuspended
                ? `Suspended by admin. Lifting restores ${statusMeta[autoStatus].label.toLowerCase()} (${autoStatus === "active" ? "has package purchase" : "no purchase yet"}).`
                : statusMeta[member.status].hint}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className={
              isSuspended
                ? "h-9 w-full border-lime-400/40 bg-lime-400/10 text-lime-200 hover:bg-lime-400/20 hover:text-lime-100"
                : "h-9 w-full border-rose-400/40 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20 hover:text-rose-100"
            }
            onClick={() => onSuspendToggle(member.id)}
          >
            {isSuspended ? "Lift suspension" : "Suspend member"}
          </Button>
        </div>

        <div
          className={
            compact ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-3"
          }
        >
          <div
            className={
              compact
                ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
                : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
            }
          >
            <p className="text-[0.65rem] text-slate-500 sm:text-xs">Balance</p>
            <p
              className={
                compact
                  ? "mt-0.5 truncate font-mono text-sm text-slate-50 tabular-nums"
                  : "mt-1 font-mono text-base text-slate-50 tabular-nums"
              }
            >
              {formatPeso(member.balance)}
            </p>
          </div>
          <div
            className={
              compact
                ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
                : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
            }
          >
            <p className="text-[0.65rem] text-slate-500 sm:text-xs">Deposits</p>
            <p
              className={
                compact
                  ? "mt-0.5 truncate font-mono text-sm text-slate-50 tabular-nums"
                  : "mt-1 font-mono text-base text-slate-50 tabular-nums"
              }
            >
              {formatPeso(member.totalDeposits)}
            </p>
          </div>
          <div
            className={
              compact
                ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
                : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
            }
          >
            <p className="text-[0.65rem] text-slate-500 sm:text-xs">Packages</p>
            <p
              className={
                compact
                  ? "mt-0.5 font-mono text-sm text-slate-50 tabular-nums"
                  : "mt-1 font-mono text-base text-slate-50 tabular-nums"
              }
            >
              {formatCount(member.packagesBought)}
            </p>
          </div>
          {!compact && (
            <div className="rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80">
              <p className="text-xs text-slate-500">Member ID</p>
              <p className="mt-1 truncate font-mono text-sm text-slate-200">
                {member.id}
              </p>
            </div>
          )}
        </div>

        <dl className={compact ? "space-y-1.5 text-sm" : "space-y-3 text-sm"}>
          {compact && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Member ID</dt>
              <dd className="truncate font-mono text-right text-slate-200">
                {member.id}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Email</dt>
            <dd className="truncate text-right text-slate-200">{member.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Phone</dt>
            <dd className="font-mono text-right text-slate-200 tabular-nums">
              {member.phone}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Joined</dt>
            <dd className="text-right text-slate-200">
              {format(parseISO(member.joinedAt), "MMM d, yyyy")}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Last active</dt>
            <dd className="text-right text-slate-200">
              {isValid(lastActiveAt) ? format(lastActiveAt, "MMM d, yyyy") : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Referrer</dt>
            <dd className="text-right text-slate-200">
              {member.referrer ? `@${member.referrer}` : "—"}
            </dd>
          </div>
          {!compact && (
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Verification</dt>
              <dd className="max-w-[14rem] text-right text-slate-300">
                {statusMeta[member.status].hint}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div
        className={
          compact
            ? "border-t border-slate-800/80 px-4 py-3"
            : "border-t border-slate-800/80 px-5 py-4"
        }
      >
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
          onClick={onClose}
        >
          Close
        </Button>
      </div>
    </div>
  )
}

function pageWindow(current: number, total: number, size = 5) {
  if (total <= size) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }
  const half = Math.floor(size / 2)
  let start = Math.max(1, current - half)
  const end = Math.min(total, start + size - 1)
  start = Math.max(1, end - size + 1)
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
}

export default function MembersPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [showStatusChart, setShowStatusChart] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)

  const refreshMembers = useCallback(async () => {
    try {
      setMembers(await loadAdminMembers())
      setLoadError(null)
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load members.",
      )
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshMembers)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshMembers)
    window.addEventListener("focus", refreshMembers)
    return () => {
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshMembers)
      window.removeEventListener("focus", refreshMembers)
    }
  }, [refreshMembers])

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)")
    const sync = () => {
      setIsDesktop(media.matches)
      setFilterOpen(false)
      if (media.matches) setShowStatusChart(false)
    }
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  const selectedMember = members.find((m) => m.id === selectedId) ?? null
  const statusFilterLabel =
    statusFilters.find((filter) => filter.value === statusFilter)?.label ??
    "All"

  function handleStatusFilterChange(value: StatusFilter) {
    setStatusFilter(value)
    setPage(1)
    setFilterOpen(false)
  }

  const counts = useMemo(() => {
    return members.reduce(
      (acc, member) => {
        acc.total += 1
        acc[member.status] += 1
        return acc
      },
      { total: 0, inactive: 0, active: 0, suspended: 0 },
    )
  }, [members])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return members.filter((member) => {
      if (statusFilter !== "all" && member.status !== statusFilter) return false
      if (!q) return true
      return (
        member.name.toLowerCase().includes(q) ||
        member.username.toLowerCase().includes(q) ||
        member.email.toLowerCase().includes(q) ||
        member.id.toLowerCase().includes(q) ||
        member.phone.replace(/\s+/g, "").includes(q.replace(/\s+/g, ""))
      )
    })
  }, [members, query, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const visiblePages = pageWindow(currentPage, totalPages)

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  const listKey = `${statusFilter}|${query.trim().toLowerCase()}|${currentPage}`

  const summaryStats: {
    key: string
    label: string
    value: string
  }[] = [
    {
      key: "total",
      label: "Total Members",
      value: formatCount(counts.total),
    },
    {
      key: "active",
      label: "Active",
      value: formatCount(counts.active),
    },
    {
      key: "inactive",
      label: "Inactive",
      value: formatCount(counts.inactive),
    },
    {
      key: "suspended",
      label: "Suspended",
      value: formatCount(counts.suspended),
    },
  ]

  async function handleSuspendToggle(id: string) {
    const current = members.find((m) => m.id === id)
    if (!current) return

    const nextSuspended = current.status !== "suspended"
    const nextStatus = nextSuspended
      ? "suspended"
      : automaticMemberStatus(current.packagesBought)
    try {
      await setMemberStatus(id, nextStatus)
      await refreshMembers()
    } catch (error) {
      toast.error("Member status could not be updated", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }

    if (nextSuspended) {
      toast.success("Member suspended", {
        description: `${current.name} can no longer deposit or purchase.`,
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
    } else {
      toast.success("Suspension lifted", {
        description: `${current.name} is now ${statusMeta[nextStatus].label.toLowerCase()}.`,
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
    }
  }

  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand space-y-6">
          <AdminPageBanner page="members" />
          {loadError ? (
            <p className="text-sm text-rose-300" role="alert">
              Could not load members: {loadError}
              <button
                type="button"
                onClick={() => void refreshMembers()}
                className="ml-2 underline"
              >
                Retry
              </button>
            </p>
          ) : null}
          {!isDesktop ? (
            <header className="flex justify-end">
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
                <PieChartIcon aria-hidden="true" className="size-3.5 text-cyan-300" />
                {showStatusChart ? "Hide chart" : "Status chart"}
              </Button>
            </header>
          ) : null}
          <Separator className="bg-slate-800/80" />
        </div>

        {!isDesktop && showStatusChart && (
          <section
            aria-label="Member status chart"
            className="login-enter login-enter-form rounded-xl bg-slate-950/55 px-4 py-5 ring-1 ring-slate-800/80 backdrop-blur-sm"
          >
            <MembersChart
              total={counts.total}
              active={counts.active}
              inactive={counts.inactive}
              suspended={counts.suspended}
            />
          </section>
        )}

        <section
          aria-label="Member directory"
          className="login-enter login-enter-footer overflow-hidden rounded-xl bg-slate-950/55 ring-1 ring-slate-800/80 backdrop-blur-sm"
        >
          {isDesktop && (
            <div
              aria-label="Member summary"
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
            </div>
          )}

          <div className="flex flex-col gap-4 border-b border-slate-800/80 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex w-full items-center gap-2 lg:max-w-md">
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
                    placeholder="Search name, username, email, or ID"
                    className="h-9 border-slate-700 bg-slate-900/60 pr-3 pl-9 text-slate-100 placeholder:text-slate-500 focus-visible:border-slate-700 focus-visible:ring-0"
                    aria-label="Search members"
                  />
                </div>

                {!isDesktop && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Filter by status: ${statusFilterLabel}`}
                      title={statusFilterLabel}
                      className={
                        statusFilter === "all"
                          ? "size-9 shrink-0 border-slate-700 bg-slate-900/80 p-0 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                          : "size-9 shrink-0 border-cyan-400/40 bg-cyan-400/10 p-0 text-cyan-200 hover:bg-cyan-400/20 hover:text-cyan-100"
                      }
                      onClick={() => setFilterOpen(true)}
                    >
                      <ListFilter
                        aria-hidden="true"
                        className={
                          statusFilter === "all"
                            ? "size-3.5 text-cyan-300"
                            : "size-3.5"
                        }
                      />
                    </Button>
                    <Drawer open={filterOpen} onOpenChange={setFilterOpen}>
                      <DrawerContent className="border-slate-800 bg-slate-950 text-slate-100">
                        <DrawerHeader className="border-b border-slate-800 text-left">
                          <DrawerTitle className="text-slate-100">
                            Filter by status
                          </DrawerTitle>
                          <DrawerDescription className="text-slate-400">
                            Choose which members to show.
                          </DrawerDescription>
                        </DrawerHeader>
                        <div
                          role="listbox"
                          aria-label="Filter by status"
                          className="flex flex-col gap-1 px-3 py-3"
                        >
                          {statusFilters.map((filter) => {
                            const isSelected = statusFilter === filter.value
                            const meta =
                              filter.value === "all"
                                ? null
                                : statusMeta[filter.value]
                            return (
                              <button
                                key={filter.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() =>
                                  handleStatusFilterChange(filter.value)
                                }
                                className={
                                  isSelected
                                    ? meta
                                      ? `flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium ${meta.selectedClass}`
                                      : "flex items-center justify-between gap-3 rounded-lg bg-cyan-400/15 px-3 py-3 text-left text-sm font-medium text-cyan-100 ring-1 ring-cyan-400/35"
                                    : "flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-300 ring-1 ring-transparent hover:bg-slate-900/80 hover:text-slate-100"
                                }
                              >
                                <span className="inline-flex items-center gap-2">
                                  {meta && (
                                    <span
                                      aria-hidden="true"
                                      className={`size-2.5 shrink-0 rounded-[2px] ${meta.boxClass}`}
                                    />
                                  )}
                                  {filter.label}
                                </span>
                                {isSelected && (
                                  <Check
                                    aria-hidden="true"
                                    className={`size-4 ${
                                      meta
                                        ? meta.boxClass.replace("bg-", "text-")
                                        : "text-cyan-300"
                                    }`}
                                  />
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </DrawerContent>
                    </Drawer>
                  </>
                )}
              </div>

              {isDesktop && (
                <RadioGroup
                  value={statusFilter}
                  onValueChange={(value) => {
                    if (!value) return
                    handleStatusFilterChange(value as StatusFilter)
                  }}
                  aria-label="Filter by status"
                  className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 lg:w-auto lg:justify-end"
                >
                  {statusFilters.map((filter) => {
                    const id = `member-status-${filter.value}`
                    const isSelected = statusFilter === filter.value
                    const meta =
                      filter.value === "all"
                        ? null
                        : statusMeta[filter.value]
                    return (
                      <div
                        key={filter.value}
                        className="flex items-center gap-2"
                      >
                        <RadioGroupItem
                          id={id}
                          value={filter.value}
                          className={
                            meta
                              ? `border-slate-500 bg-slate-900 dark:bg-slate-900 [&_[data-slot=radio-group-indicator]_span]:bg-slate-950 ${meta.radioClass}`
                              : "border-slate-500 bg-slate-900 focus-visible:border-cyan-400 focus-visible:ring-cyan-400/30 data-checked:border-cyan-400 data-checked:bg-cyan-400 dark:bg-slate-900 dark:data-checked:bg-cyan-400 [&_[data-slot=radio-group-indicator]_span]:bg-slate-950"
                          }
                        />
                        <Label
                          htmlFor={id}
                          className={
                            isSelected
                              ? "inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-50"
                              : "inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-slate-100"
                          }
                        >
                          {meta && (
                            <span
                              aria-hidden="true"
                              className={`size-2 shrink-0 rounded-[2px] ${meta.boxClass}`}
                            />
                          )}
                          {filter.label}
                        </Label>
                      </div>
                    )
                  })}
                </RadioGroup>
              )}
            </div>
          </div>

          <div className="h-[23.5rem] lg:h-[28.5rem]">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800/80 hover:bg-transparent">
                  <TableHead className="px-4 text-slate-400 sm:px-5">
                    Member
                  </TableHead>
                  <TableHead className="hidden text-slate-400 md:table-cell">
                    Balance
                  </TableHead>
                  <TableHead className="hidden text-slate-400 lg:table-cell">
                    Packages
                  </TableHead>
                  <TableHead className="hidden text-slate-400 md:table-cell">
                    Joined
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
                      No members match this search.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {pageItems.map((member, index) => (
                      <TableRow
                        key={member.id}
                        className="members-row-enter border-slate-800/80 hover:bg-slate-900/40"
                        style={{ animationDelay: `${index * 45}ms` }}
                      >
                        <TableCell className="h-[4.1rem] px-4 py-3 sm:px-5 lg:h-[5.1rem] lg:py-5">
                          <div className="flex items-center gap-3">
                            <Avatar className="bg-slate-900 ring-1 ring-slate-700/80">
                              <AvatarFallback className="bg-slate-900 text-xs font-medium text-cyan-300">
                                {initials(member.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-50">
                                {member.name}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                @{member.username}
                                <span className="hidden sm:inline">
                                  {" "}
                                  · {member.email}
                                </span>
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden font-mono text-sm text-slate-100 tabular-nums md:table-cell">
                          {formatPeso(member.balance)}
                        </TableCell>
                        <TableCell className="hidden font-mono text-sm text-slate-300 tabular-nums lg:table-cell">
                          {formatCount(member.packagesBought)}
                        </TableCell>
                        <TableCell className="hidden text-sm text-slate-300 md:table-cell">
                          {format(parseISO(member.joinedAt), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={member.status} />
                        </TableCell>
                        <TableCell className="px-4 text-right sm:px-5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`View ${member.name}`}
                            className="text-slate-400 hover:bg-transparent hover:text-slate-100"
                            onClick={() => setSelectedId(member.id)}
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
              {visiblePages[0] > 1 && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={filtered.length === 0}
                    aria-label="Page 1"
                    className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    onClick={() => setPage(1)}
                  >
                    1
                  </Button>
                  {visiblePages[0] > 2 && (
                    <span className="px-1 text-xs text-slate-500">…</span>
                  )}
                </>
              )}
              {visiblePages.map((pageNumber) => {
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
              {visiblePages[visiblePages.length - 1] < totalPages && (
                <>
                  {visiblePages[visiblePages.length - 1] < totalPages - 1 && (
                    <span className="px-1 text-xs text-slate-500">…</span>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={filtered.length === 0}
                    aria-label={`Page ${totalPages}`}
                    className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    onClick={() => setPage(totalPages)}
                  >
                    {totalPages}
                  </Button>
                </>
              )}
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
          open={selectedMember !== null}
          onOpenChange={(open) => {
            if (!open) setSelectedId(null)
          }}
        >
          <SheetContent
            side="right"
            showCloseButton={false}
            className="w-full gap-0 border-l border-slate-800 bg-slate-950 p-0 text-slate-100 sm:max-w-md"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>
                {selectedMember ? selectedMember.name : "Member details"}
              </SheetTitle>
              <SheetDescription>
                Review member profile, balances, and verification status.
              </SheetDescription>
            </SheetHeader>
            {selectedMember && (
              <MemberDetail
                member={selectedMember}
                onSuspendToggle={handleSuspendToggle}
                onClose={() => setSelectedId(null)}
              />
            )}
          </SheetContent>
        </Sheet>
      ) : (
        <Drawer
          open={selectedMember !== null}
          onOpenChange={(open) => {
            if (!open) setSelectedId(null)
          }}
        >
          <DrawerContent className="border-slate-800 bg-slate-950 text-slate-100">
            <DrawerHeader className="sr-only">
              <DrawerTitle>
                {selectedMember ? selectedMember.name : "Member details"}
              </DrawerTitle>
              <DrawerDescription>
                Review member profile, balances, and verification status.
              </DrawerDescription>
            </DrawerHeader>
            {selectedMember && (
              <MemberDetail
                member={selectedMember}
                onSuspendToggle={handleSuspendToggle}
                onClose={() => setSelectedId(null)}
                compact
              />
            )}
          </DrawerContent>
        </Drawer>
      )}
    </div>
  )
}
