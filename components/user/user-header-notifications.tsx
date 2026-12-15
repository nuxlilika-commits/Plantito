"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell } from "lucide-react"

import { MemberNotificationsList } from "@/components/user/member-notifications-list"
import {
  Popover,
  PopoverArrow,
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
                "bg-slate-950/10 text-slate-950/85 hover:bg-slate-950/15",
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
        side="bottom"
        sideOffset={10}
        alignOffset={-4}
        avoidCollisions={false}
        className="w-[min(20rem,calc(430px-1.5rem))] gap-0 overflow-visible rounded-xl border-0 bg-transparent p-0 text-slate-900 shadow-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
      >
        <PopoverArrow
          width={14}
          height={8}
          className="fill-[#f4f7f0]"
        />
        <div className="overflow-hidden rounded-xl bg-white shadow-[0_10px_28px_rgba(31,44,28,0.2)]">
          <div className="flex items-center justify-between gap-2 bg-[#f4f7f0] px-3 py-2.5">
            <p className="text-sm font-semibold text-slate-50">Notifications</p>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11px] font-semibold text-lime-700 transition-colors hover:text-lime-400"
              >
                Mark all as read
              </button>
            ) : (
              <p className="text-[11px] font-medium text-slate-500">
                Wallet · Garden
              </p>
            )}
          </div>

          <div className="max-h-[min(20rem,48vh)] overflow-y-auto bg-white">
            {loading && preview.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-slate-500">
                Loading…
              </p>
            ) : (
              <MemberNotificationsList
                items={preview}
                unreadIds={unreadIds}
                hrefForItem={() => "/user/notifications"}
                onItemClick={() => setOpen(false)}
                emptyLabel="No notifications yet"
                tone="light"
              />
            )}
          </div>

          <Link
            href="/user/notifications"
            onClick={() => setOpen(false)}
            className="block bg-[#f4f7f0] px-3 py-2.5 text-center text-sm font-semibold text-lime-700 transition-colors hover:bg-[#eaf3e6] hover:text-lime-400"
          >
            {items.length > PREVIEW_LIMIT
              ? `View all ${items.length} notifications`
              : "Open notifications"}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
