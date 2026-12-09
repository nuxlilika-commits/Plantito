"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

import { MemberAvatar } from "@/components/user/member-avatar"
import { useWalletState } from "@/hooks/use-wallet-state"
import { cn } from "cn"

function timeGreeting(now: Date) {
  const hour = now.getHours()
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

/** Greeting + avatar + display name for page headers. */
export function UserHeaderIdentity({
  className,
  onLime = false,
  compact = false,
}: {
  className?: string
  /** Dark text for lime chrome headers (matches ProfileChromeHeader). */
  onLime?: boolean
  compact?: boolean
}) {
  const { wallet, loading } = useWalletState()
  const name = wallet?.memberName?.trim() || "Member"
  const [greeting, setGreeting] = useState("Hello")

  useEffect(() => {
    setGreeting(timeGreeting(new Date()))
  }, [])

  const label = loading && !wallet ? "Loading profile" : `${greeting}, ${name}`

  return (
    <Link
      href="/user/profile"
      aria-label={`${label}, open profile`}
      className={cn(
        "group inline-flex min-w-0 max-w-full items-center transition-opacity hover:opacity-90",
        compact || onLime ? "gap-2.5" : "gap-3",
        className,
      )}
    >
      <MemberAvatar
        name={name}
        src={wallet?.avatarUrl}
        fallback="icon"
        className={cn(
          "shrink-0",
          compact || onLime ? "size-9" : "size-11",
          onLime
            ? "bg-white/85 ring-1 ring-slate-950/10"
            : "ring-1 ring-slate-600/70",
        )}
        fallbackClassName={onLime ? "bg-white text-lime-400" : "bg-slate-800"}
        iconClassName={onLime ? "size-4 text-lime-400" : undefined}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate font-medium leading-none tracking-[0.01em]",
            compact ? "text-[11px]" : "text-[12px]",
            onLime ? "text-slate-950/70" : "text-lime-400",
          )}
        >
          {greeting}
        </span>
        {loading && !wallet ? (
          <span
            className={cn(
              "mt-1 block h-3.5 w-24 animate-pulse rounded",
              onLime ? "bg-slate-950/15" : "bg-slate-700/80",
            )}
          />
        ) : (
          <span
            className={cn(
              "mt-0.5 block truncate font-semibold leading-none tracking-[-0.02em]",
              onLime
                ? "text-[15px] text-slate-950 group-hover:text-slate-900"
                : compact
                  ? "text-[15px] text-slate-100 group-hover:text-slate-50"
                  : "text-[1.125rem] text-slate-100 group-hover:text-slate-50",
            )}
          >
            {name}
          </span>
        )}
      </span>
    </Link>
  )
}
