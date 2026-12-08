"use client"

import type { Ref } from "react"
import Image from "next/image"
import Link from "next/link"

import { useMemberPlant } from "@/components/user/member-plant-context"
import { cn } from "cn"

const sizeMap = {
  /** Mobile nav FAB */
  lg: {
    button: "size-14 shadow-[0_10px_28px_rgba(163,230,53,0.35)]",
    image: "size-9",
    px: 36,
  },
  /** Page headers / wallet strip */
  md: {
    button: "size-10 shadow-[0_8px_20px_rgba(163,230,53,0.32)]",
    image: "size-6",
    px: 24,
  },
  sm: {
    button: "size-9 shadow-[0_6px_16px_rgba(163,230,53,0.28)]",
    image: "size-5",
    px: 20,
  },
} as const

type UserPlantButtonProps = {
  size?: keyof typeof sizeMap
  /** Highlight like the active nav FAB */
  active?: boolean
  className?: string
  /** Optional ref target for the lime disc (nav cradle measurement). */
  discRef?: Ref<HTMLSpanElement>
  countdown?: string
  /** Ready-to-claim harvest bubbles waiting on the plant page. */
  claimableCount?: number
}

/** Lime leaf disc matching the Plant FAB in the mobile nav. */
export function UserPlantButton({
  size = "md",
  active = false,
  className,
  discRef,
  countdown,
  claimableCount,
}: UserPlantButtonProps) {
  const { plant } = useMemberPlant()
  const dims = sizeMap[size]
  const resolvedClaimable =
    claimableCount ?? plant?.harvestClaimableCount ?? 0
  const hasClaim = resolvedClaimable > 0
  const claimLabel = resolvedClaimable > 99 ? "99+" : String(resolvedClaimable)
  const ariaLabel = hasClaim
    ? `Open your plant, ${resolvedClaimable} harvest${resolvedClaimable === 1 ? "" : "s"} ready to claim`
    : countdown
      ? `Open your plant, ${countdown} remaining`
      : "Open your plant"

  return (
    <Link
      href="/user/plant"
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
      className={cn("group relative inline-flex items-center justify-center", className)}
    >
      <span
        ref={discRef}
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full bg-lime-400 text-slate-950 transition-transform duration-200 group-hover:scale-[1.04] group-active:scale-95",
          dims.button,
          active && "ring-2 ring-lime-300/50",
          hasClaim && "ring-2 ring-amber-300/70",
        )}
      >
        {countdown && !hasClaim ? (
          <span className="font-mono text-[10px] font-semibold tabular-nums text-slate-950" aria-live="polite">
            {countdown}
          </span>
        ) : (
          <Image
            src="/icons/leaf.png"
            alt=""
            width={dims.px}
            height={dims.px}
            className={cn("object-contain", dims.image)}
            aria-hidden
          />
        )}
      </span>
      {hasClaim ? (
        <span
          className={cn(
            "absolute -top-0.5 -right-0.5 z-10 flex min-w-5 items-center justify-center rounded-full bg-amber-300 px-1 font-bold text-slate-950 ring-2 ring-slate-950",
            size === "lg" ? "h-5 text-[10px]" : "h-4 min-w-4 text-[9px]",
          )}
          aria-hidden
        >
          {claimLabel}
        </span>
      ) : null}
    </Link>
  )
}
