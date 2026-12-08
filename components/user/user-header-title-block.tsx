"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

import { hidesUserBottomNav } from "@/lib/user-bottom-nav"
import { cn } from "cn"

/** Secondary header block: large title on tab pages; description/trailing anywhere. */
export function UserHeaderTitleBlock({
  title,
  description,
  trailing,
  onLime = false,
}: {
  title?: string
  description?: string
  trailing?: ReactNode
  onLime?: boolean
}) {
  const pathname = usePathname()
  const titleInBar = Boolean(title && hidesUserBottomNav(pathname))
  const showTitle = Boolean(title && !titleInBar)
  const showDescription = Boolean(description)
  const showTrailing = trailing != null

  if (!showTitle && !showDescription && !showTrailing) return null

  const titleContent =
    showTitle || showDescription ? (
      <div className="min-w-0 space-y-1">
        {showTitle ? (
          <h1
            className={cn(
              "text-[1.65rem] font-semibold leading-none tracking-tight",
              onLime ? "text-slate-950" : "text-slate-50",
            )}
          >
            {title}
          </h1>
        ) : null}
        {showDescription ? (
          <p
            className={cn(
              "max-w-[18rem] text-sm leading-snug",
              onLime ? "text-slate-950/70" : "text-slate-400",
            )}
          >
            {description}
          </p>
        ) : null}
      </div>
    ) : null

  return (
    <>
      <div
        aria-hidden
        className={cn(
          "h-px w-full scale-y-50 bg-slate-600/40",
          onLime ? "bg-slate-950/15" : null,
        )}
      />
      {showTrailing ? (
        <div
          className={cn(
            "flex items-end gap-3",
            showTitle || showDescription ? "justify-between" : "justify-center",
          )}
        >
          {titleContent}
          <div
            className={cn(
              "self-center",
              showTitle || showDescription ? "shrink-0" : "w-full",
            )}
          >
            {trailing}
          </div>
        </div>
      ) : (
        titleContent
      )}
    </>
  )
}
