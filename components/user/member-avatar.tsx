"use client"

import { UserRound } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "cn"

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

type MemberAvatarProps = {
  name: string
  src?: string | null
  className?: string
  fallbackClassName?: string
  /** Prefer icon silhouette when no photo (header style). */
  fallback?: "initials" | "icon"
  iconClassName?: string
}

export function MemberAvatar({
  name,
  src,
  className,
  fallbackClassName,
  fallback = "initials",
  iconClassName,
}: MemberAvatarProps) {
  return (
    <Avatar className={cn("overflow-hidden bg-slate-800", className)}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback
        className={cn(
          "bg-gradient-to-br from-slate-700 to-slate-900 font-semibold tracking-tight text-lime-300",
          fallbackClassName,
        )}
      >
        {fallback === "icon" ? (
          <UserRound
            className={cn("size-5 text-lime-400", iconClassName)}
            aria-hidden
            strokeWidth={1.75}
          />
        ) : (
          initials(name) || "?"
        )}
      </AvatarFallback>
    </Avatar>
  )
}
