"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { useSharedResource } from "@/hooks/use-shared-resource"
import { useWalletState } from "@/hooks/use-wallet-state"
import {
  buildMemberNotifications,
  loadReadNotificationIds,
  markNotificationIdsRead,
  MEMBER_NOTIFICATIONS_READ_EVENT,
} from "@/lib/member-notifications"
import {
  gardenResource,
  gardenStatusResource,
  referralSummaryResource,
} from "@/lib/member-data-warm"

/** Wallet + garden notification feed for the bell popup and inbox page. */
export function useMemberNotifications() {
  const { wallet, loading: walletLoading, error: walletError } = useWalletState()
  const {
    data: purchases,
    loading: gardenLoading,
    error: gardenError,
  } = useSharedResource(gardenResource)
  const {
    data: statuses,
    loading: statusLoading,
    error: statusError,
  } = useSharedResource(gardenStatusResource)
  const {
    data: referralSummary,
    loading: referralLoading,
    error: referralError,
  } = useSharedResource(referralSummaryResource)
  const [now, setNow] = useState<number | null>(null)
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = window.setInterval(tick, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const sync = () => setReadIds(loadReadNotificationIds())
    sync()
    window.addEventListener(MEMBER_NOTIFICATIONS_READ_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(MEMBER_NOTIFICATIONS_READ_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const items = useMemo(
    () =>
      buildMemberNotifications({
        transactions: wallet?.transactions ?? [],
        purchases: purchases ?? [],
        statuses: statuses ?? [],
        claimableReferralLevels: referralSummary?.commissionLevels ?? null,
        now: now ?? undefined,
      }),
    [wallet?.transactions, purchases, statuses, referralSummary, now],
  )

  const unreadIds = useMemo(() => {
    const unread = new Set<string>()
    for (const item of items) {
      if (!readIds.has(item.id)) unread.add(item.id)
    }
    return unread
  }, [items, readIds])

  const markAllAsRead = useCallback(() => {
    const ids = items.map((item) => item.id)
    // Keep the updater pure — persist + broadcast must not run inside
    // setState (other hook instances listen and would setState mid-render).
    setReadIds((current) => {
      const next = new Set(current)
      let changed = false
      for (const id of ids) {
        if (!next.has(id)) {
          next.add(id)
          changed = true
        }
      }
      return changed ? next : current
    })
    markNotificationIdsRead(loadReadNotificationIds(), ids)
  }, [items])

  return {
    items,
    unreadIds,
    unreadCount: unreadIds.size,
    markAllAsRead,
    loading:
      walletLoading || gardenLoading || statusLoading || referralLoading,
    error: walletError || gardenError || statusError || referralError,
  }
}
