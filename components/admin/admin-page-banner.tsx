import Image, { type StaticImageData } from "next/image"

import activityBanner from "@/components/admin/banners/activity.jpg"
import depositBanner from "@/components/admin/banners/deposit.jpg"
import membersBanner from "@/components/admin/banners/members.jpg"
import overviewBanner from "@/components/admin/banners/overview.jpg"
import packagesBanner from "@/components/admin/banners/packages.jpg"
import paymentBanner from "@/components/admin/banners/payment.jpg"
import settingsBanner from "@/components/admin/banners/settings.jpg"
import withdrawalBanner from "@/components/admin/banners/withdrawal.jpg"
import { cn } from "cn"

export type AdminBannerPage =
  | "overview"
  | "packages"
  | "payment"
  | "members"
  | "deposit"
  | "withdrawal"
  | "activity"
  | "settings"

type PageMeta = {
  src: StaticImageData
  alt: string
  title: string
  description: string
}

/** Locked mobile creatives — do not change unless the user explicitly says so. */
const PAGE_META: Record<AdminBannerPage, PageMeta> = {
  overview: {
    src: overviewBanner,
    alt: "Plantito admin overview banner with a glowing Monstera plant",
    title: "Overview",
    description: "Live totals, trends, and requests waiting for review.",
  },
  packages: {
    src: packagesBanner,
    alt: "Plantito packages banner with watering tools beside a plant",
    title: "Packages",
    description: "Mature plant offerings members can invest in.",
  },
  payment: {
    src: paymentBanner,
    alt: "Plantito payment modes banner with a wallet near foliage",
    title: "Payment",
    description: "Deposit and payout rails available to members.",
  },
  members: {
    src: membersBanner,
    alt: "Plantito members banner with a nursery of small potted plants",
    title: "Members",
    description: "Accounts, status, and membership activity.",
  },
  deposit: {
    src: depositBanner,
    alt: "Plantito deposit banner with coins near a thriving plant",
    title: "Deposit",
    description: "Review incoming top-ups and confirm receipts.",
  },
  withdrawal: {
    src: withdrawalBanner,
    alt: "Plantito withdrawal banner with a harvest basket and plant",
    title: "Withdrawal",
    description: "Approve or reject member cash-out requests.",
  },
  activity: {
    src: activityBanner,
    alt: "Plantito activity logs banner with a clipboard over foliage",
    title: "Activity Logs",
    description: "Recent admin and member actions across the workspace.",
  },
  settings: {
    src: settingsBanner,
    alt: "Plantito settings banner with a botanical gear motif",
    title: "Settings",
    description: "Workspace preferences and schedule controls.",
  },
}

type AdminPageBannerProps = {
  page: AdminBannerPage
  className?: string
}

/**
 * Admin header banner.
 * Mobile: original per-page image banners (locked — do not alter).
 * Desktop: title + description only (breadcrumb already shows Admin / page).
 */
export function AdminPageBanner({ page, className }: AdminPageBannerProps) {
  const meta = PAGE_META[page]

  return (
    <>
      <h1 className="sr-only md:hidden">{meta.title}</h1>

      {/* Mobile — locked implementation */}
      <div
        className={cn(
          "overflow-hidden rounded-xl ring-1 ring-slate-700/50 md:hidden",
          className,
        )}
      >
        <Image
          src={meta.src}
          alt={meta.alt}
          priority
          sizes="(max-width: 767px) 100vw, 0px"
          className="h-auto w-full"
        />
      </div>

      {/* Desktop — page intro; no Admin eyebrow (breadcrumb owns that) */}
      <header className={cn("relative hidden md:block", className)}>
        <div className="relative min-w-0 space-y-2">
          <h1 className="font-brand text-3xl font-semibold tracking-tight text-slate-50 lg:text-4xl">
            {meta.title}
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-slate-400">
            {meta.description}
          </p>
        </div>
      </header>
    </>
  )
}
