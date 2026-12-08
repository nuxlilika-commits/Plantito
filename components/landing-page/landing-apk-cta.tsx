"use client"

import { useEffect, useState } from "react"
import { Download } from "lucide-react"

import { getApkDownloadUrl, isCapacitorNative } from "@/lib/capacitor"
import { cn } from "cn"

const styles = {
  primary:
    "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--lp-soil)] px-7 text-sm font-medium text-[#f4f1ea] shadow-[0_18px_40px_rgba(28,36,24,0.22)] hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:w-auto",
  secondary:
    "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-medium text-[var(--lp-soil)] ring-1 ring-[var(--lp-soil)]/20 hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:w-auto",
} as const

export function LandingApkCta({
  variant = "primary",
  className,
}: {
  variant?: keyof typeof styles
  className?: string
}) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setVisible(!isCapacitorNative())
  }, [])

  if (!visible) return null

  return (
    <a
      href={getApkDownloadUrl()}
      download
      className={cn(styles[variant], className)}
    >
      <Download className="size-4" aria-hidden />
      Download APK
    </a>
  )
}
