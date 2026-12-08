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
 * - signed-in members → Plans
 * - signed-in admins → Overview
 * - native guests → user login
 * - web guests → landing page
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

        if (role === "member") {
          router.replace("/user/package")
          return
        }
        if (role === "admin") {
          router.replace("/admin/overview")
          return
        }
      } catch {
        // Treat failed checks like guests.
      }

      if (!active) return

      if (native) {
        router.replace("/user/auth/login")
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
