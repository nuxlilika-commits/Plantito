"use client"

import { useEffect } from "react"

import { useMemberNotifications } from "@/hooks/use-member-notifications"
import { syncWalletInboxNotifications } from "@/lib/wallet-inbox-notifications"

/**
 * Posts system notifications for new/unread wallet inbox items (deposit /
 * withdrawal results) as live data arrives — Capacitor tray on native, browser
 * Notification API on web when permission is granted.
 */
export function WalletNotificationSync({ enabled }: { enabled: boolean }) {
  const { items, loading } = useMemberNotifications()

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
  }, [enabled, loading, items])

  return null
}
