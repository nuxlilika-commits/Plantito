import Image, { type StaticImageData } from "next/image"

import activityBanner from "@/components/admin/banners/activity.jpg"
import depositBanner from "@/components/admin/banners/deposit.jpg"
import membersBanner from "@/components/admin/banners/members.jpg"
import overviewBanner from "@/components/admin/banners/overview.jpg"
import packagesBanner from "@/components/admin/banners/packages.jpg"
import paymentBanner from "@/components/admin/banners/payment.jpg"
import settingsBanner from "@/components/admin/banners/settings.jpg"
import sharedBanner from "@/components/admin/banners/shared.jpg"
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

/** Locked mobile creatives — do not change unless the user explicitly says so. */
const MOBILE_BANNERS: Record<
  AdminBannerPage,
  { src: StaticImageData; alt: string; title: string }
> = {
  overview: {
    src: overviewBanner,
    alt: "Plantito admin overview banner with a glowing Monstera plant",
    title: "Overview",
  },
  packages: {
    src: packagesBanner,
    alt: "Plantito packages banner with watering tools beside a plant",
    title: "Packages",
  },
  payment: {
    src: paymentBanner,
    alt: "Plantito payment modes banner with a wallet near foliage",
    title: "Payment",
  },
  members: {
    src: membersBanner,
    alt: "Plantito members banner with a nursery of small potted plants",
    title: "Members",
  },
  deposit: {
    src: depositBanner,
    alt: "Plantito deposit banner with coins near a thriving plant",
    title: "Deposit",
  },
  withdrawal: {
    src: withdrawalBanner,
    alt: "Plantito withdrawal banner with a harvest basket and plant",
    title: "Withdrawal",
  },
  activity: {
    src: activityBanner,
    alt: "Plantito activity logs banner with a clipboard over foliage",
    title: "Activity Logs",
  },
  settings: {
    src: settingsBanner,
    alt: "Plantito settings banner with a botanical gear motif",
    title: "Settings",
  },
}

type AdminPageBannerProps = {
  page: AdminBannerPage
  /** Desktop/shared creative override; defaults to the textless shared banner. */
  src?: StaticImageData
  className?: string
}

/**
 * Admin header banner.
 * Mobile: original per-page banners (locked — do not alter).
 * Desktop: reusable textless shared banner.
 */
export function AdminPageBanner({
  page,
  src = sharedBanner,
  className,
}: AdminPageBannerProps) {
  const mobile = MOBILE_BANNERS[page]

  return (
    <>
      <h1 className="sr-only">{mobile.title}</h1>

      {/* Mobile — locked implementation */}
      <div
        className={cn(
          "overflow-hidden rounded-xl ring-1 ring-slate-700/50 md:hidden",
          className,
        )}
      >
        <Image
          src={mobile.src}
          alt={mobile.alt}
          priority
          sizes="(max-width: 767px) 100vw, 0px"
          className="h-auto w-full"
        />
      </div>

      {/* Desktop — reusable textless banner, cropped to ~1/4 height */}
      <div
        className={cn(
          "relative hidden aspect-[16/2.25] w-full overflow-hidden rounded-xl ring-1 ring-slate-700/50 md:block",
          className,
        )}
      >
        <Image
          src={src}
          alt="Plantito admin banner"
          priority
          fill
          sizes="(min-width: 768px) 100vw, 0px"
          className="object-cover object-center"
        />
      </div>
    </>
  )
}
