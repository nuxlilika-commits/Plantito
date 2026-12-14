"use client"

import { useEffect } from "react"

import { whenCapacitorNative } from "@/lib/capacitor"
import { ensureNotificationPermission } from "@/lib/native-notifications"

/**
 * On first user tap inside the member app, request Android/iOS notification
 * permission so wallet / care tray alerts can actually post.
 */
export function NotificationPermissionGate({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return

    let cancelled = false
    let armed = false

    const request = () => {
      if (cancelled || armed) return
      armed = true
      void ensureNotificationPermission({
        id: "plantito-wallet",
        name: "Wallet alerts",
        description: "Deposit and withdrawal updates for your wallet",
      })
      document.removeEventListener("pointerdown", request)
      document.removeEventListener("keydown", request)
    }

    void (async () => {
      if (!(await whenCapacitorNative(5_000)) || cancelled) return
      // Also try once on mount (works on many devices); gesture is the backup.
      await ensureNotificationPermission({
        id: "plantito-wallet",
        name: "Wallet alerts",
        description: "Deposit and withdrawal updates for your wallet",
      })
    })()

    document.addEventListener("pointerdown", request, { once: true })
    document.addEventListener("keydown", request, { once: true })

    return () => {
      cancelled = true
      document.removeEventListener("pointerdown", request)
      document.removeEventListener("keydown", request)
    }
  }, [enabled])

  return null
}
