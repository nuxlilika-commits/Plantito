"use client"

import Link from "next/link"
import { Leaf, Wallet } from "lucide-react"

import {
  formatNotificationWhen,
  type MemberNotification,
} from "@/lib/member-notifications"
import { cn } from "cn"

function NotificationIcon({
  category,
  light,
}: {
  category: MemberNotification["category"]
  light?: boolean
}) {
  if (category === "wallet") {
    return (
      <Wallet
        className={cn(
          "size-4 shrink-0",
          light ? "text-lime-700" : "text-lime-300",
        )}
        aria-hidden
      />
    )
  }
  return (
    <Leaf
      className={cn(
        "size-4 shrink-0",
        light ? "text-cyan-400" : "text-cyan-300",
      )}
      aria-hidden
    />
  )
}

export function MemberNotificationsList({
  items,
  unreadIds,
  hrefForItem,
  onItemClick,
  emptyLabel = "No notifications yet",
  className,
  tone = "dark",
}: {
  items: MemberNotification[]
  unreadIds?: Set<string>
  /** Where each row navigates. Defaults to the item deep link. */
  hrefForItem?: (item: MemberNotification) => string
  onItemClick?: (item: MemberNotification) => void
  emptyLabel?: string
  className?: string
  tone?: "dark" | "light"
}) {
  const light = tone === "light"

  if (items.length === 0) {
    return (
      <p
        className={cn(
          "px-3 py-6 text-center text-sm",
          light ? "text-slate-500" : "text-slate-400",
        )}
      >
        {emptyLabel}
      </p>
    )
  }

  return (
    <ul
      className={cn(
        light ? undefined : "divide-y divide-slate-700/50",
        className,
      )}
    >
      {items.map((item) => {
        const unread = unreadIds?.has(item.id) ?? false
        return (
          <li key={item.id}>
            <Link
              href={hrefForItem?.(item) ?? item.href}
              onClick={() => onItemClick?.(item)}
              className={cn(
                "flex min-h-14 items-start gap-3 px-3 py-3 transition-colors",
                light
                  ? cn(
                      "hover:bg-[#f4f7f0]",
                      unread ? "bg-[#f4f7f0]/80" : "bg-white",
                    )
                  : cn(
                      "hover:bg-slate-800/80",
                      unread ? "bg-slate-800/40" : "opacity-80",
                    ),
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-8 shrink-0 items-center justify-center",
                  light ? "bg-[#eaf3e6]" : "bg-slate-950/50",
                )}
              >
                <NotificationIcon category={item.category} light={light} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start gap-2">
                  <span
                    className={cn(
                      "min-w-0 flex-1 text-sm leading-snug",
                      light
                        ? unread
                          ? "font-semibold text-slate-50"
                          : "font-medium text-slate-500"
                        : unread
                          ? "font-semibold text-slate-50"
                          : "font-medium text-slate-200",
                    )}
                  >
                    {item.title}
                  </span>
                  {unread ? (
                    <span
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-lime-400"
                      aria-label="Unread"
                    />
                  ) : null}
                </span>
                <span
                  className={cn(
                    "mt-0.5 block text-xs leading-snug",
                    light ? "text-slate-500" : "text-slate-400",
                  )}
                >
                  {item.body}
                </span>
                <span
                  className={cn(
                    "mt-1 block text-[11px] font-medium",
                    light ? "text-slate-500/80" : "text-slate-500",
                  )}
                >
                  {formatNotificationWhen(item.at)}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
