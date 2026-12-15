"use client"

import { useEffect, useState } from "react"
import { Download } from "lucide-react"

import { getApkDownloadUrl, isCapacitorNative } from "@/lib/capacitor"
import { cn } from "cn"

const styles = {
  primary:
    "inline-flex min-h-12 w-full items-center justify-center gap-2 bg-lime-400 px-6 text-sm font-semibold text-slate-950 hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 sm:w-auto",
  secondary:
    "inline-flex min-h-12 w-full items-center justify-center gap-2 px-5 text-sm font-semibold text-slate-900 ring-1 ring-[#d1d5db] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 sm:w-auto",
  onDark:
    "inline-flex min-h-12 w-full items-center justify-center gap-2 px-5 text-sm font-semibold text-slate-100 ring-1 ring-slate-600 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 sm:w-auto",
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
