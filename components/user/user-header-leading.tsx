"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

import { UserHeaderIdentity } from "@/components/user/user-header-identity"
import { hidesUserBottomNav } from "@/lib/user-bottom-nav"
import { cn } from "cn"

/** Greeting on tab pages; page title on stack pages (no bottom nav). */
export function UserHeaderLeading({
  title,
  brand,
  onLime = false,
}: {
  title?: string
  brand?: ReactNode
  onLime?: boolean
}) {
  const pathname = usePathname()
  const usePageTitle = Boolean(title && hidesUserBottomNav(pathname))

  if (brand) return <>{brand}</>

  if (usePageTitle && title) {
    return (
      <h1
        className={cn(
          "truncate font-semibold tracking-tight",
          onLime
            ? "text-[17px] text-slate-950"
            : "text-lg text-slate-50",
        )}
      >
        {title}
      </h1>
    )
  }

  return <UserHeaderIdentity onLime={onLime} />
}
