"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell } from "lucide-react"

import { hidesUserBottomNav } from "@/lib/user-bottom-nav"
import { cn } from "cn"

/** Bell → FAQ. Shown on mobile-nav tab pages unless forced off. */
export function UserHeaderNotifications({
  force,
  onLime = false,
  compact = false,
}: {
  /** `true`/`false` overrides auto; omit for tab-page auto. */
  force?: boolean
  onLime?: boolean
  compact?: boolean
}) {
  const pathname = usePathname()
  const visible =
    force ?? !hidesUserBottomNav(pathname)

  if (!visible) return null

  return (
    <Link
      href="/user/notifications"
      aria-label="Notifications"
      title="Notifications"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950/30",
        onLime
          ? cn(
              compact ? "size-9" : "size-10",
              "text-slate-950/85 hover:bg-slate-950/10",
            )
          : cn(
              compact ? "size-9" : "size-10",
              compact && "bg-white/75 ring-1 ring-slate-700/10",
              "text-slate-200 hover:bg-slate-800 hover:text-slate-50 focus-visible:ring-lime-400/50",
            ),
      )}
    >
      <Bell
        className={onLime || compact ? "size-4" : "size-5"}
        aria-hidden
        strokeWidth={1.75}
      />
    </Link>
  )
}
