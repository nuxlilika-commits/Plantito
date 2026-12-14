"use client"

import { whenCapacitorNative } from "@/lib/capacitor"
import type { MemberNotification } from "@/lib/member-notifications"
import {
  getLocalNotifications,
  presentNativeNotifications,
} from "@/lib/native-notifications"

const CHANNEL = {
  id: "plantito-wallet",
  name: "Wallet alerts",
  description: "Deposit and withdrawal updates for your wallet",
} as const

const SOURCE = "wallet-inbox"
const DEFAULT_ROUTE = "/user/notifications"
/** Bumped so the old silent baseline no longer suppresses existing alerts. */
const POSTED_IDS_KEY = "plantito.wallet-inbox.posted-ids.v2"
const BOOTSTRAPPED_KEY = "plantito.wallet-inbox.tray-bootstrapped.v2"
/** Catch up unread wallet alerts from the last week (capped). */
const CATCHUP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
const MAX_CATCHUP = 5

function notificationIdForKey(key: string) {
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = (Math.imul(31, hash) + key.charCodeAt(i)) | 0
  }
  const id = Math.abs(hash) % 2_147_483_647
  return id === 0 ? 1 : id
}

function loadPostedIds(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.localStorage.getItem(POSTED_IDS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((id): id is string => typeof id === "string"))
  } catch {
    return new Set()
  }
}

function savePostedIds(ids: Set<string>) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(
      POSTED_IDS_KEY,
      JSON.stringify([...ids].slice(-400)),
    )
  } catch {
    // Ignore quota / private-mode failures.
  }
}

function isBootstrapped() {
  if (typeof window === "undefined") return true
  try {
    return window.localStorage.getItem(BOOTSTRAPPED_KEY) === "1"
  } catch {
    return true
  }
}

function markBootstrapped() {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(BOOTSTRAPPED_KEY, "1")
  } catch {
    // Ignore.
  }
}

function walletTrayItems(items: MemberNotification[]) {
  return items.filter((item) => item.category === "wallet")
}

function isRecent(item: MemberNotification, now: number) {
  const at = Date.parse(item.at)
  return Number.isFinite(at) && now - at <= CATCHUP_WINDOW_MS
}

/**
 * Post system notifications for wallet inbox items (deposit / withdrawal
 * approved or rejected). Tray delivery is independent of in-app read state.
 *
 * - Capacitor: Android/iOS system tray
 * - Web: browser Notification API when permission is granted
 *
 * First sync silences only older history, then posts up to a few recent
 * alerts so existing "Deposit approved" rows actually surface once.
 */
export async function syncWalletInboxNotifications(
  items: MemberNotification[],
) {
  const walletItems = walletTrayItems(items)
  if (walletItems.length === 0 && isBootstrapped()) return

  // Warm the Capacitor channel when native; web path skips this.
  await getLocalNotifications(CHANNEL)

  const posted = loadPostedIds()
  const now = Date.now()

  if (!isBootstrapped()) {
    // Silence history outside the catch-up window.
    for (const item of walletItems) {
      if (!isRecent(item, now)) posted.add(item.id)
    }
    savePostedIds(posted)
    markBootstrapped()
  }

  const fresh = walletItems
    .filter((item) => !posted.has(item.id) && isRecent(item, now))
    .slice(0, MAX_CATCHUP)

  if (fresh.length === 0) return

  const ok = await presentNativeNotifications(
    CHANNEL,
    fresh.map((item) => ({
      id: notificationIdForKey(item.id),
      title: item.title,
      body: item.body,
      channelId: CHANNEL.id,
      extra: {
        source: SOURCE,
        notificationId: item.id,
        route: item.href || DEFAULT_ROUTE,
      },
    })),
  )

  if (!ok) return

  for (const item of fresh) posted.add(item.id)
  savePostedIds(posted)
}

/** Open wallet / notifications when the user taps a wallet tray item. */
export function attachWalletNotificationRouter(
  navigate: (href: string) => void,
) {
  let remove: (() => void) | undefined
  let cancelled = false

  void (async () => {
    if (!(await whenCapacitorNative()) || cancelled) return
    const { LocalNotifications } = await import("@capacitor/local-notifications")
    if (cancelled) return
    const handle = LocalNotifications.addListener(
      "localNotificationActionPerformed",
      (action) => {
        if (action.notification.extra?.source !== SOURCE) return
        const route =
          typeof action.notification.extra?.route === "string"
            ? action.notification.extra.route
            : DEFAULT_ROUTE
        navigate(route)
      },
    )
    const listener = await handle
    if (cancelled) {
      void listener.remove()
      return
    }
    remove = () => {
      void listener.remove()
    }
  })()

  return () => {
    cancelled = true
    remove?.()
  }
}
