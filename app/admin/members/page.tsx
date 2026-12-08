"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { format, parseISO } from "date-fns"
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  PieChart as PieChartIcon,
  Search,
  ShieldCheck,
} from "lucide-react"
import { MembersChart } from "./members-chart"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { MemberActivityHeatmaps } from "@/components/admin/member-activity-heatmap"
import { StatCard } from "@/components/admin/stat-card"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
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
  emptyMemberDailyActivity,
  loadAdminMemberDailyActivity,
  loadAdminMemberReferralSummary,
  loadAdminMembers,
  setMemberStatus,
  type AdminMemberReferralLevel,
  type MemberDailyActivity,
} from "@/lib/supabase/data"

type StatusFilter = MemberStatus

/** Matches measured desktop member row height (avatar + two text lines). */
const ROW_HEIGHT_PX = 69
const MIN_PAGE_SIZE = 5


type MemberDetailCacheEntry = {
  activity: MemberDailyActivity
  referralLevels: AdminMemberReferralLevel[]
  activityError: string | null
  referralError: string | null
  ready: boolean
}

const memberDetailCache = new Map<string, MemberDetailCacheEntry>()
const memberDetailInflight = new Map<string, Promise<MemberDetailCacheEntry>>()

function emptyReferralLevels(): AdminMemberReferralLevel[] {
  return Array.from({ length: 10 }, (_, index) => {
    const level = index + 1
    return {
      level,
      rate: level === 1 ? 10 : 1,
      claimableAmount: 0,
      claimedAmount: 0,
    }
  })
}

function getCachedMemberDetail(memberId: string): MemberDetailCacheEntry | null {
  return memberDetailCache.get(memberId) ?? null
}

function prefetchMemberDetail(memberId: string): Promise<MemberDetailCacheEntry> {
  const cached = memberDetailCache.get(memberId)
  if (cached?.ready) return Promise.resolve(cached)

  const pending = memberDetailInflight.get(memberId)
  if (pending) return pending

  const request = Promise.allSettled([
    loadAdminMemberDailyActivity(memberId),
    loadAdminMemberReferralSummary(memberId),
  ]).then(([activityResult, referralResult]) => {
    const entry: MemberDetailCacheEntry = {
      activity:
        activityResult.status === "fulfilled"
          ? activityResult.value
          : emptyMemberDailyActivity(),
      activityError:
        activityResult.status === "rejected"
          ? activityResult.reason instanceof Error
            ? activityResult.reason.message
            : "Unable to load member activity."
          : null,
      referralLevels:
        referralResult.status === "fulfilled"
          ? referralResult.value.commissionLevels
          : emptyReferralLevels(),
      referralError:
        referralResult.status === "rejected"
          ? referralResult.reason instanceof Error
            ? referralResult.reason.message
            : "Unable to load referral levels."
          : null,
      ready: true,
    }
    memberDetailCache.set(memberId, entry)
    return entry
  })

  memberDetailInflight.set(memberId, request)
  void request.finally(() => {
    memberDetailInflight.delete(memberId)
  })
  return request
}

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
  }
> = {
  inactive: {
    label: "Inactive",
    boxClass: "bg-amber-400",
  },
  active: {
    label: "Active",
    boxClass: "bg-lime-400",
  },
  suspended: {
    label: "Suspended",
    boxClass: "bg-rose-500",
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

function MemberReferralLevelsTable({
  levels,
  error,
}: {
  levels: AdminMemberReferralLevel[]
  error: string | null
}) {
  return (
    <div className="space-y-2">
      {error ? (
        <p className="text-xs text-rose-300" role="alert">
          {error}
        </p>
      ) : null}
      <div className="overflow-hidden rounded-lg ring-1 ring-slate-800/80">
        <table className="w-full text-sm">
          <thead className="bg-slate-900/80 text-left text-xs text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">Level</th>
              <th className="px-3 py-2 font-medium">Rate</th>
              <th className="px-3 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {levels.map((level) => {
              const amount = level.claimableAmount + level.claimedAmount
              return (
                <tr key={level.level} className="bg-slate-950/40">
                  <td className="px-3 py-2 text-slate-200">
                    {level.level === 1 ? "Direct" : level.level}
                  </td>
                  <td className="px-3 py-2 text-slate-300 tabular-nums">
                    {level.rate}%
                  </td>
                  <td
                    className={`px-3 py-2 text-right tabular-nums ${
                      amount > 0 ? "text-slate-100" : "text-slate-600"
                    }`}
                  >
                    {formatPeso(amount)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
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
  const cached = getCachedMemberDetail(member.id)
  const [activity, setActivity] = useState<MemberDailyActivity>(
    () => cached?.activity ?? emptyMemberDailyActivity(),
  )
  const [activityLoading, setActivityLoading] = useState(() => !cached?.ready)
  const [activityError, setActivityError] = useState<string | null>(
    () => cached?.activityError ?? null,
  )
  const [referralLevels, setReferralLevels] = useState<
    AdminMemberReferralLevel[]
  >(() => cached?.referralLevels ?? emptyReferralLevels())
  const [referralError, setReferralError] = useState<string | null>(
    () => cached?.referralError ?? null,
  )

  useEffect(() => {
    let cancelled = false
    const existing = getCachedMemberDetail(member.id)
    if (existing?.ready) {
      setActivity(existing.activity)
      setActivityError(existing.activityError)
      setReferralLevels(existing.referralLevels)
      setReferralError(existing.referralError)
      setActivityLoading(false)
      return
    }

    setActivity(emptyMemberDailyActivity())
    setReferralLevels(emptyReferralLevels())
    setActivityError(null)
    setReferralError(null)
    setActivityLoading(true)
    void prefetchMemberDetail(member.id).then((entry) => {
      if (cancelled) return
      setActivity(entry.activity)
      setActivityError(entry.activityError)
      setReferralLevels(entry.referralLevels)
      setReferralError(entry.referralError)
      setActivityLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [member.id])

  const profileHeader = (
    <div className="flex items-start gap-3">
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
        <p className="truncate text-sm text-slate-400">
          @{member.username}
        </p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={isSuspended ? "Lift suspension" : "Suspend member"}
        className={
          isSuspended
            ? "h-9 shrink-0 gap-1.5 border-lime-400/45 bg-lime-400/10 px-3 font-medium text-lime-100 shadow-[0_0_18px_-10px_rgba(163,230,53,0.7)] hover:border-lime-300/60 hover:bg-lime-400/20 hover:text-lime-50"
            : "h-9 shrink-0 gap-1.5 border-rose-400/45 bg-rose-500/10 px-3 font-medium text-rose-100 shadow-[0_0_18px_-10px_rgba(251,113,133,0.7)] hover:border-rose-300/60 hover:bg-rose-500/20 hover:text-rose-50"
        }
        onClick={() => onSuspendToggle(member.id)}
      >
        {isSuspended ? (
          <ShieldCheck aria-hidden="true" className="size-3.5" />
        ) : (
          <Ban aria-hidden="true" className="size-3.5" />
        )}
        {isSuspended ? "Unsuspend" : "Suspend"}
      </Button>
    </div>
  )

  const balanceCards = (
    <div className="grid grid-cols-2 gap-3">
      <div
        className={
          compact
            ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
            : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
        }
      >
        <p className="text-[0.65rem] text-slate-500 sm:text-xs">Credits</p>
        <p
          className={
            compact
              ? "mt-0.5 truncate text-sm text-slate-50 tabular-nums"
              : "mt-1 text-base text-slate-50 tabular-nums"
          }
        >
          {formatPeso(member.depositBalance)}
        </p>
      </div>
      <div
        className={
          compact
            ? "rounded-lg bg-slate-900/70 px-2.5 py-2 ring-1 ring-slate-800/80"
            : "rounded-lg bg-slate-900/70 px-3 py-3 ring-1 ring-slate-800/80"
        }
      >
        <p className="text-[0.65rem] text-slate-500 sm:text-xs">Earnings</p>
        <p
          className={
            compact
              ? "mt-0.5 truncate text-sm text-slate-50 tabular-nums"
              : "mt-1 text-base text-slate-50 tabular-nums"
          }
        >
          {formatPeso(member.earningsBalance)}
        </p>
      </div>
    </div>
  )

  const referralTable = (
    <div className="space-y-2">
      <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">
        Referral levels
      </p>
      <MemberReferralLevelsTable
        levels={referralLevels}
        error={referralError}
      />
    </div>
  )

  const activityBlock = (
    <MemberActivityHeatmaps
      activity={activity}
      loading={activityLoading}
      error={activityError}
    />
  )

  const closeFooter = (
    <div
      className={
        compact
          ? "border-t border-slate-800/80 px-4 py-3"
          : "border-t border-slate-800/80 px-5 py-4 sm:px-6"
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
  )

  if (!compact) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-slate-800/80 px-5 py-4 sm:px-6">
          {profileHeader}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2 md:gap-8">
            <div className="space-y-5">
              {referralTable}
            </div>
            <div className="min-w-0 space-y-5">
              {balanceCards}
              {activityBlock}
            </div>
          </div>
        </div>

        {closeFooter}
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      <div className="border-b border-slate-800/80 px-4 py-3">{profileHeader}</div>

      <div className="space-y-3 overflow-y-auto px-4 py-3">
        {balanceCards}
        {referralTable}
        {activityBlock}
      </div>

      {closeFooter}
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
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(MIN_PAGE_SIZE)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showStatusChart, setShowStatusChart] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)
  const tableViewportRef = useRef<HTMLDivElement | null>(null)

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
      if (media.matches) setShowStatusChart(false)
    }
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  const selectedMember = members.find((m) => m.id === selectedId) ?? null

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
      if (member.status !== statusFilter) return false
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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const visiblePages = pageWindow(currentPage, totalPages)

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, currentPage, pageSize])

  const listKey = `${statusFilter}|${query.trim().toLowerCase()}|${currentPage}|${pageSize}`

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
    <div className="pay-yaman-grid flex h-full min-h-0 flex-col text-slate-100">
      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand shrink-0 space-y-6">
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
          {!isDesktop ? (
            <Separator className="bg-slate-800/80" />
          ) : null}
        </div>

        {!isDesktop && showStatusChart && (
          <section
            aria-label="Member status chart"
            className="login-enter login-enter-form shrink-0 rounded-xl bg-slate-950/55 px-4 py-5 ring-1 ring-slate-800/80 backdrop-blur-sm"
          >
            <MembersChart
              total={counts.total}
              active={counts.active}
              inactive={counts.inactive}
              suspended={counts.suspended}
            />
          </section>
        )}

        <div className="flex min-h-0 flex-1 flex-col">
        <section
          aria-label="Member directory"
          className="login-enter login-enter-footer flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-slate-950/55 ring-1 ring-slate-800/80 backdrop-blur-sm"
        >
          <div
            role="tablist"
            aria-label="Filter by status"
            className={
              isDesktop
                ? "grid shrink-0 grid-cols-4 gap-3 border-b border-slate-800/80 p-4"
                : "grid shrink-0 grid-cols-3 gap-3 border-b border-slate-800/80 p-4"
            }
          >
            {isDesktop ? (
              <StatCard
                value={formatCount(counts.total)}
                label="Total Members"
                split="50/50"
              />
            ) : null}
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
          </div>

          <div className="flex shrink-0 flex-col gap-4 border-b border-slate-800/80 px-4 py-4 sm:px-5">
            <div className="relative min-w-0 w-full lg:max-w-md">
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
          </div>

          <div ref={tableViewportRef} className="min-h-0 flex-1 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800/80 hover:bg-transparent">
                  <TableHead className="h-10 px-4 text-slate-400 sm:px-5">
                    Member
                  </TableHead>
                  <TableHead className="hidden h-10 text-slate-400 md:table-cell">
                    Credits
                  </TableHead>
                  <TableHead className="hidden h-10 text-slate-400 lg:table-cell">
                    Packages
                  </TableHead>
                  <TableHead className="hidden h-10 text-slate-400 md:table-cell">
                    Joined
                  </TableHead>
                  <TableHead className="h-10 px-4 text-slate-400 sm:px-5">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody key={listKey}>
                {pageItems.length === 0 ? (
                  <TableRow className="members-row-enter border-0 hover:bg-transparent">
                    <TableCell
                      colSpan={5}
                      className="h-[20rem] px-4 text-center align-middle text-sm text-slate-500 sm:px-5"
                    >
                      No members match this search.
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {pageItems.map((member, index) => (
                      <TableRow
                        key={member.id}
                        tabIndex={0}
                        aria-label={`View ${member.name}`}
                        className="members-row-enter cursor-pointer border-slate-800/80 hover:bg-slate-900/40"
                        style={{ animationDelay: `${index * 45}ms` }}
                        onMouseEnter={() => {
                          void prefetchMemberDetail(member.id)
                        }}
                        onFocus={() => {
                          void prefetchMemberDetail(member.id)
                        }}
                        onClick={() => setSelectedId(member.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault()
                            setSelectedId(member.id)
                          }
                        }}
                      >
                        <TableCell className="h-[69px] px-4 py-2 sm:px-5">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              size="sm"
                              className="bg-slate-900 ring-1 ring-slate-700/80"
                            >
                              <AvatarFallback className="bg-slate-900 text-[10px] font-medium text-cyan-300">
                                {initials(member.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-50">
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
                        <TableCell className="hidden py-2 text-sm text-slate-100 tabular-nums md:table-cell">
                          {formatPeso(member.depositBalance)}
                        </TableCell>
                        <TableCell className="hidden py-2 text-sm text-slate-300 tabular-nums lg:table-cell">
                          {formatCount(member.packagesBought)}
                        </TableCell>
                        <TableCell className="hidden py-2 text-sm text-slate-300 md:table-cell">
                          {format(parseISO(member.joinedAt), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="px-4 py-2 sm:px-5">
                          <StatusBadge status={member.status} />
                        </TableCell>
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
                            colSpan={5}
                            className="h-[69px] px-4 py-2 sm:px-5"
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
          aria-label="Member pages"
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
        </nav>
        </div>
      </div>

      {isDesktop ? (
        <Dialog
          open={selectedMember !== null}
          onOpenChange={(open) => {
            if (!open) setSelectedId(null)
          }}
        >
          <DialogContent
            showCloseButton={false}
            overlayClassName="bg-black/70 supports-backdrop-filter:backdrop-blur-sm"
            className="flex max-h-[min(92svh,44rem)] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden border-0 bg-slate-950 p-0 text-slate-100 ring-1 ring-slate-700/80 sm:max-w-3xl"
          >
            <DialogHeader className="sr-only">
              <DialogTitle>
                {selectedMember ? selectedMember.name : "Member details"}
              </DialogTitle>
              <DialogDescription>
                Review member profile, balances, and daily activity.
              </DialogDescription>
            </DialogHeader>
            {selectedMember && (
              <MemberDetail
                member={selectedMember}
                onSuspendToggle={handleSuspendToggle}
                onClose={() => setSelectedId(null)}
              />
            )}
          </DialogContent>
        </Dialog>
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
                Review member profile, balances, and daily activity.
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
