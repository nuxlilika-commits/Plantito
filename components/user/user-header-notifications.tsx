"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell } from "lucide-react"

import { MemberNotificationsList } from "@/components/user/member-notifications-list"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useMemberNotifications } from "@/hooks/use-member-notifications"
import { hidesUserBottomNav } from "@/lib/user-bottom-nav"
import { cn } from "cn"

const PREVIEW_LIMIT = 5

/** Bell opens a wallet+garden preview popup; content links to the inbox page. */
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
  const visible = force ?? !hidesUserBottomNav(pathname)
  const { items, unreadIds, unreadCount, markAllAsRead, loading } =
    useMemberNotifications()
  const [open, setOpen] = useState(false)
  const preview = items.slice(0, PREVIEW_LIMIT)

  if (!visible) return null

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        title="Notifications"
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950/30",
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
        {unreadCount > 0 ? (
          <span
            className={cn(
              "absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none",
              onLime
                ? "bg-slate-950 text-lime-300"
                : "bg-lime-400 text-slate-950",
            )}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(22rem,calc(100vw-1.5rem))] gap-0 overflow-hidden rounded-none border-0 bg-slate-900 p-0 text-slate-100 shadow-[0_16px_40px_rgba(0,0,0,0.45)] ring-1 ring-slate-700/70"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/60 px-3 py-2.5">
          <p className="text-sm font-semibold text-slate-50">Notifications</p>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllAsRead}
              className="text-[11px] font-semibold text-lime-300 transition-colors hover:text-lime-200"
            >
              Mark all as read
            </button>
          ) : (
            <p className="text-[11px] font-medium text-slate-500">
              Wallet · Garden
            </p>
          )}
        </div>

        <div className="max-h-[min(22rem,50vh)] overflow-y-auto">
          {loading && preview.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-400">
              Loading…
            </p>
          ) : (
            <MemberNotificationsList
              items={preview}
              unreadIds={unreadIds}
              hrefForItem={() => "/user/notifications"}
              onItemClick={() => setOpen(false)}
              emptyLabel="No notifications yet"
            />
          )}
        </div>

        <Link
          href="/user/notifications"
          onClick={() => setOpen(false)}
          className="block border-t border-slate-700/60 px-3 py-3 text-center text-sm font-semibold text-lime-300 transition-colors hover:bg-slate-800/80 hover:text-lime-200"
        >
          {items.length > PREVIEW_LIMIT
            ? `View all ${items.length} notifications`
            : "Open notifications"}
        </Link>
      </PopoverContent>
    </Popover>
  )
}
