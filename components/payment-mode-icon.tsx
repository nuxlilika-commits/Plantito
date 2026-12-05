import type { ReactNode } from "react"
import Image from "next/image"

import type { PaymentKind } from "@/lib/mock/payment-modes"
import { cn } from "cn"

const sizeMap = {
  sm: { box: "size-7", img: 28, gotymeH: "h-2.5" },
  md: { box: "size-10", img: 40, gotymeH: "h-3.5" },
} as const

type PaymentModeIconProps = {
  kind: PaymentKind
  size?: keyof typeof sizeMap
  className?: string
}

/** Brand marks for admin payment modes and member fund pickers. */
export function PaymentModeIcon({
  kind,
  size = "md",
  className,
}: PaymentModeIconProps) {
  const dims = sizeMap[size]
  const common = {
    viewBox: "0 0 40 40",
    className: cn(dims.box, "shrink-0", className),
    "aria-hidden": true as const,
  }

  const icons: Record<PaymentKind, ReactNode> = {
    gcash: (
      <Image
        src="/icons/icons8-gcash-plasticine-96.png"
        alt=""
        width={dims.img}
        height={dims.img}
        className={cn(dims.box, "shrink-0", className)}
        aria-hidden
      />
    ),
    maya: (
      <Image
        src="/icons/icons8-paymaya-plasticine-96.png"
        alt=""
        width={dims.img}
        height={dims.img}
        className={cn(dims.box, "shrink-0", className)}
        aria-hidden
      />
    ),
    bank: (
      <Image
        src="/icons/icons8-bdo-unibank-bubbles-96.png"
        alt=""
        width={dims.img}
        height={dims.img}
        className={cn(dims.box, "shrink-0", className)}
        aria-hidden
      />
    ),
    bpi: (
      <Image
        src="/icons/icons8-bpi-bubbles-96.png"
        alt=""
        width={dims.img}
        height={dims.img}
        className={cn(dims.box, "shrink-0", className)}
        aria-hidden
      />
    ),
    gotyme: (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-[10px] bg-white px-1",
          dims.box,
          className
        )}
        aria-hidden
      >
        <img
          src="/icons/gotyme-bank-logo.svg"
          alt=""
          width={36}
          height={14}
          className={cn(dims.gotymeH, "w-auto max-w-full object-contain")}
        />
      </span>
    ),
    other: (
      <svg {...common}>
        <rect width="40" height="40" rx="10" fill="var(--brand-slate-800)" />
        <circle cx="20" cy="20" r="8" fill="#a78bfa" />
        <path
          d="M16 20h8M20 16v8"
          stroke="var(--brand-slate-800)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ),
  }

  return icons[kind]
}
