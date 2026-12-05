import type { Ref } from "react"
import Image from "next/image"
import Link from "next/link"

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
}

/** Lime leaf disc matching the Plant FAB in the mobile nav. */
export function UserPlantButton({
  size = "md",
  active = false,
  className,
  discRef,
  countdown,
}: UserPlantButtonProps) {
  const dims = sizeMap[size]

  return (
    <Link
      href="/user/plant"
      aria-label={countdown ? `Open your plant, ${countdown} remaining` : "Open your plant"}
      aria-current={active ? "page" : undefined}
      className={cn("group inline-flex items-center justify-center", className)}
    >
      <span
        ref={discRef}
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full bg-lime-400 text-slate-950 transition-transform duration-200 group-hover:scale-[1.04] group-active:scale-95",
          dims.button,
          active && "ring-2 ring-lime-300/50"
        )}
      >
        {countdown ? (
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
    </Link>
  )
}
