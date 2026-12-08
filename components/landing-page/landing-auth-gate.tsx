"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"

import { isCapacitorNative } from "@/lib/capacitor"
import {
  armCapacitorSplashSafetyHide,
  hideCapacitorSplash,
} from "@/lib/capacitor-splash"
import { getCurrentAppRole } from "@/lib/supabase/role"

function BootLoadingShell() {
  return (
    <div className="grid min-h-svh place-items-center bg-[#1c2418] text-[#f4f1ea]">
      <p className="text-sm">Loading Plantito…</p>
    </div>
  )
}

/**
 * App cold-start route:
 * - native (member or guest) → `/user` welcome
 * - signed-in admins → Overview
 * - web signed-in members → Plans
 * - web guests → public landing page
 */
export function LandingAuthGate({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [blockLanding, setBlockLanding] = useState(false)

  useEffect(() => {
    let active = true

    async function routeAppEntry() {
      const native = isCapacitorNative()
      if (native) {
        armCapacitorSplashSafetyHide()
        setBlockLanding(true)
      }

      try {
        const role = await getCurrentAppRole()
        if (!active) return

        if (role === "admin") {
          router.replace("/admin/overview")
          return
        }

        // APK / native always opens the user welcome first.
        if (native) {
          router.replace("/user")
          return
        }

        if (role === "member") {
          router.replace("/user/package")
          return
        }
      } catch {
        // Treat failed checks like guests.
      }

      if (!active) return

      if (native) {
        router.replace("/user")
        return
      }

      setBlockLanding(false)
      void hideCapacitorSplash()
    }

    void routeAppEntry()
    return () => {
      active = false
    }
  }, [router])

  if (blockLanding) return <BootLoadingShell />
  return children
}
