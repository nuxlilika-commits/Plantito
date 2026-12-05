"use client"

import Link from "next/link"
import { format, parseISO } from "date-fns"
import { Award, ChevronRight, Settings, Users } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { AvatarBadgeFrame } from "@/components/user/avatar-badge-frame"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserHairline, UserPageHeader } from "@/components/user/user-page-header"
import { accountStatusMeta } from "@/lib/mock/account"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { cn } from "cn"
import { useWalletState } from "@/hooks/use-wallet-state"

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export default function ProfilePage() {
  const { wallet: account, loading, error } = useWalletState()
  const { plant, error: plantError } = useMemberPlant()
  const equippedId = plant?.equippedId ?? null
  const plantLevel = plant?.level
  const claimableCount = plant?.claimableCount ?? 0

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
        Loading profile…
      </div>
    )
  }
  if (error || !account) {
    return (
      <div
        className="flex min-h-full items-center justify-center text-sm text-rose-300"
        role="alert"
      >
        Could not load profile: {error ?? "Profile data is unavailable."}
      </div>
    )
  }

  const meta = accountStatusMeta[account.status]
  const details = [
    { label: "Email", value: account.email },
    { label: "Phone", value: account.phone, mono: true },
    {
      label: "Joined",
      value: format(parseISO(account.joinedAt), "MMM d, yyyy"),
    },
    { label: "Account ID", value: account.accountId, mono: true },
  ] as const

  return (
    <UserPageFrame
      gap="lg"
      header={
        <UserPageHeader
          hideAvatar
          flush
          showBottomRule
          rightAction={
            <Link
              href="/user/settings"
              aria-label="Settings"
              title="Settings"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900/70 text-slate-300 ring-1 ring-slate-700/70 transition-colors hover:bg-slate-700 hover:text-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50"
            >
              <Settings className="size-4" aria-hidden />
            </Link>
          }
        />
      }
    >
      <section
        aria-label="Identity"
        className="login-enter flex flex-col items-center pt-1 text-center"
      >
        <Link
          href="/user/profile/achievements"
          className="relative mb-5 rounded-full outline-none transition-transform hover:scale-[1.02] focus-visible:ring-2 focus-visible:ring-lime-300/60"
          aria-label="View achievements"
        >
          {!equippedId ? (
            <>
              <div
                aria-hidden
                className="absolute -inset-3 rounded-full bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.28),transparent_68%)]"
              />
              <div
                aria-hidden
                className="absolute -inset-1 rounded-full bg-gradient-to-br from-cyan-300/50 via-teal-300/20 to-lime-300/45 opacity-80"
              />
            </>
          ) : null}
          <AvatarBadgeFrame
            badgeId={equippedId}
            sizeClassName="relative size-[5.75rem]"
          >
            <Avatar className="size-full bg-slate-950 ring-2 ring-slate-950">
              <AvatarFallback className="bg-slate-950 text-xl font-semibold tracking-tight text-cyan-300">
                {initials(account.memberName)}
              </AvatarFallback>
            </Avatar>
          </AvatarBadgeFrame>
        </Link>

        <h2 className="text-[1.7rem] font-semibold leading-none tracking-tight text-slate-50">
          {account.memberName}
        </h2>
        <p className="mt-2 font-mono text-sm text-slate-400">
          @{account.username}
        </p>
        <span
          className={cn(
            "mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1",
            meta.badgeClass,
          )}
        >
          <span
            aria-hidden
            className={cn("size-1.5 rounded-full", meta.dotClass)}
          />
          {meta.label}
        </span>
      </section>

      <Link
        href="/user/profile/achievements"
        className="login-enter login-enter-form flex items-center gap-3 rounded-2xl bg-slate-800/55 px-4 py-3.5 ring-1 ring-slate-700/55 transition-colors hover:bg-slate-800 hover:ring-slate-600/70"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lime-400/15 text-lime-300 ring-1 ring-lime-400/25">
          <Award className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-100">
              Achievements
            </span>
            {claimableCount > 0 ? (
              <span className="rounded-full bg-lime-400/20 px-1.5 py-0.5 text-[10px] font-medium text-lime-200 ring-1 ring-lime-400/30">
                {claimableCount} new
              </span>
            ) : null}
          </span>
          <span className="mt-0.5 block text-xs text-slate-500">
            {plantError ?? (plantLevel == null ? "Loading plant level…" : `Plant level ${plantLevel} · avatar frames`)}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-slate-500" aria-hidden />
      </Link>

      <Link
        href="/user/referral"
        className="login-enter login-enter-form flex items-center gap-3 rounded-2xl bg-slate-800/55 px-4 py-3.5 ring-1 ring-slate-700/55 transition-colors hover:bg-slate-800 hover:ring-slate-600/70"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/25">
          <Users className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-sm font-semibold text-slate-100">Referral</span>
          <span className="mt-0.5 block text-xs text-slate-500">
            Invite friends and earn from their watering
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-slate-500" aria-hidden />
      </Link>

      <section
        aria-label="Account details"
        className="login-enter login-enter-form space-y-0"
      >
        <UserHairline className="mb-1" />
        <dl>
          {details.map((row, index) => (
            <div
              key={row.label}
              className={cn(
                "flex items-baseline justify-between gap-4 py-3.5",
                index < details.length - 1 && "border-b border-slate-800/70"
              )}
            >
              <dt className="shrink-0 text-sm text-slate-500">{row.label}</dt>
              <dd
                className={cn(
                  "min-w-0 truncate text-right text-sm text-slate-200",
                  "mono" in row && row.mono && "font-mono tabular-nums"
                )}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <UserHairline className="mt-1" />
      </section>

    </UserPageFrame>
  )
}
