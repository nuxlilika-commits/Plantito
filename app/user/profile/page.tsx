"use client"

import Link from "next/link"
import {
  CircleHelp,
  ChevronRight,
  Settings,
  Users,
  WalletCards,
} from "lucide-react"

import { MemberAvatar } from "@/components/user/member-avatar"
import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { ProfilePortfolioChart } from "@/components/user/profile-portfolio-chart"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { useWalletState } from "@/hooks/use-wallet-state"
import { accountStatusMeta } from "@/lib/mock/account"
import { cn } from "cn"

function formatMemberSince(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date)
}

const MENU = [
  {
    href: "/user/referral",
    title: "Referral",
    description: "Invite friends and earn",
    icon: Users,
  },
  {
    href: "/user/e-wallets",
    title: "My e-wallets",
    description: "Payout accounts",
    icon: WalletCards,
  },
  {
    href: "/user/service-center",
    title: "FAQ",
    description: "Help and common questions",
    icon: CircleHelp,
  },
  {
    href: "/user/settings",
    title: "Settings",
    description: "Sessions and security",
    icon: Settings,
  },
] as const

export default function ProfilePage() {
  const { wallet: account, loading, error } = useWalletState()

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
  const memberSince = formatMemberSince(account.joinedAt)
  const statusCta =
    account.status === "inactive"
      ? { href: "/user/package", label: "Open Plans" }
      : account.status === "suspended"
        ? { href: "/user/service-center", label: "Get help" }
        : null

  return (
    <UserPageFrame
      gap="none"
      withBottomNav={false}
      bodyClassName="!px-0 !pt-0"
      header={
        <ProfileChromeHeader
          title="My Profile"
          backHref="/user/plant"
          backLabel="Back to plant"
          right={null}
        />
      }
    >
      <div className="flex flex-1 flex-col gap-8 px-5 pb-8 pt-6">
        <section aria-label="Identity" className="flex items-start gap-4">
          <MemberAvatar
            name={account.memberName}
            src={account.avatarUrl}
            className="size-[4.5rem] shrink-0 ring-2 ring-lime-400/35 ring-offset-2 ring-offset-slate-900"
            fallbackClassName="text-[1.25rem]"
          />

          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 truncate font-brand text-[1.25rem] font-semibold leading-none tracking-tight text-slate-50">
                {account.memberName}
              </h2>
              <Link
                href="/user/profile/edit"
                className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide text-lime-300 ring-1 ring-lime-400/35 transition-colors hover:bg-lime-400/10 hover:text-lime-200"
              >
                Edit
              </Link>
            </div>

            <p className="mt-1.5 truncate text-sm text-slate-400">
              @{account.username}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1",
                  meta.badgeClass,
                )}
              >
                <span
                  aria-hidden
                  className={cn("size-1.5 rounded-full", meta.dotClass)}
                />
                {meta.label}
              </span>
              {memberSince ? (
                <span className="text-[11px] text-slate-500">
                  Since {memberSince}
                </span>
              ) : null}
            </div>
          </div>
        </section>

        <ProfilePortfolioChart
          deposit={account.deposit}
          earnings={account.earnings}
          transactions={account.transactions}
        />

        {statusCta ? (
          <div className="rounded-xl bg-slate-800/70 px-4 py-3">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1",
                meta.badgeClass,
              )}
            >
              <span
                aria-hidden
                className={cn("size-1.5 rounded-full", meta.dotClass)}
              />
              {meta.label}
            </span>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {meta.description}
            </p>
            <Link
              href={statusCta.href}
              className="mt-3 inline-flex text-xs font-semibold text-lime-300 hover:text-lime-200"
            >
              {statusCta.label} →
            </Link>
          </div>
        ) : null}

        <nav
          aria-label="Account"
          className="overflow-hidden rounded-2xl bg-slate-800/70"
        >
          {MENU.map((item, index) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group flex items-center gap-3.5 px-3.5 py-3.5 transition-colors hover:bg-slate-800",
                  index > 0 ? "border-t border-slate-700/60" : null,
                )}
              >
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-950/45 text-lime-300 ring-1 ring-slate-700/70 transition-colors group-hover:bg-lime-400/10 group-hover:ring-lime-400/30">
                  <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-slate-50">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">
                    {item.description}
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-400"
                  aria-hidden
                />
              </Link>
            )
          })}
        </nav>
      </div>
    </UserPageFrame>
  )
}
