"use client"

import type { ReactNode } from "react"

import { cn } from "cn"
import { useMemberStatus } from "@/components/user/member-status-context"

type UserPageFrameProps = {
  header?: ReactNode
  children: ReactNode
  /** Reserve space for the docked bottom nav (off on plant / auth). */
  withBottomNav?: boolean
  /** Vertical rhythm inside the scroll body. */
  gap?: "none" | "sm" | "md" | "lg"
  className?: string
  /** Extra classes for the scroll/flex body. */
  bodyClassName?: string
}

/**
 * Flush sticky header + independently scrolling body — matches Transactions.
 * Omit `header` for pages that lead with their own content.
 */
export function UserPageFrame({
  header,
  children,
  withBottomNav = true,
  gap = "md",
  className,
  bodyClassName,
}: UserPageFrameProps) {
  const { status, error } = useMemberStatus()
  const suspended = status === "suspended" || Boolean(error)

  return (
    <div
      style={suspended ? { top: "5.5rem" } : undefined}
      className={cn(
        "pay-yaman-grid !absolute inset-0 flex flex-col text-slate-100",
        className
      )}
    >
      {header ? (
        <div className="relative z-10 shrink-0">{header}</div>
      ) : null}

      <div
        data-user-page-body
        className={cn(
          "relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-4",
          header ? "pt-4" : "pt-6",
          gap === "none"
            ? "gap-0"
            : gap === "sm"
              ? "gap-2.5"
              : gap === "lg"
                ? "gap-6"
                : "gap-4",
          withBottomNav
            ? "pb-[calc(4.5rem+env(safe-area-inset-bottom))]"
            : "pb-[max(2rem,env(safe-area-inset-bottom))]",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </div>
  )
}
