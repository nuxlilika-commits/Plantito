"use client"

import { useEffect, useState } from "react"

import { useMemberNotifications } from "@/hooks/use-member-notifications"
import { NOTIFICATION_PERMISSION_EVENT } from "@/lib/native-notifications"
import { syncWalletInboxNotifications } from "@/lib/wallet-inbox-notifications"

/**
 * Posts system notifications for new/unread wallet inbox items (deposit /
 * withdrawal results) as live data arrives — Capacitor tray on native, browser
 * Notification API on web when permission is granted.
 */
export function WalletNotificationSync({ enabled }: { enabled: boolean }) {
  const { items, loading } = useMemberNotifications()
  const [permissionTick, setPermissionTick] = useState(0)

  useEffect(() => {
    const onPermission = (event: Event) => {
      const granted =
        event instanceof CustomEvent &&
        Boolean((event as CustomEvent<{ granted?: boolean }>).detail?.granted)
      if (granted) setPermissionTick((value) => value + 1)
    }
    window.addEventListener(NOTIFICATION_PERMISSION_EVENT, onPermission)
    return () => {
      window.removeEventListener(NOTIFICATION_PERMISSION_EVENT, onPermission)
    }
  }, [])

  useEffect(() => {
    if (!enabled || loading) return
    let cancelled = false
    void (async () => {
      if (cancelled) return
      await syncWalletInboxNotifications(items)
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, loading, items, permissionTick])

  return null
}
