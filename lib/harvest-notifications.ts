"use client"

import { isCapacitorNative, whenCapacitorNative } from "@/lib/capacitor"
import {
  getLocalNotifications,
  presentNativeNotifications,
} from "@/lib/native-notifications"
import type { PlantMarketPurchase } from "@/lib/supabase/data"

const CHANNEL = {
  id: "plantito-harvest",
  name: "Harvest alerts",
  description: "Notifies you when a growth plan is ready to claim",
} as const
const EXTRA_ROUTE = "/user/plant"
const SOURCE = "harvest"

type GrowingPurchase = Pick<
  PlantMarketPurchase,
  "id" | "packageName" | "claimAmount" | "durationMinutes" | "purchasedAt"
>

function notificationIdForPurchase(purchaseId: string) {
  let hash = 0
  for (let i = 0; i < purchaseId.length; i += 1) {
    hash = (Math.imul(31, hash) + purchaseId.charCodeAt(i)) | 0
  }
  const id = Math.abs(hash) % 2_147_483_647
  return id === 0 ? 1 : id
}

function endsAtMs(purchase: GrowingPurchase) {
  return (
    Date.parse(purchase.purchasedAt) + purchase.durationMinutes * 60_000
  )
}

function formatPeso(amount: number) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(amount)
}

/**
 * Schedule system-tray harvest notifications for every still-growing purchase.
 * Uses AlarmManager so they fire when the app is closed (not toast/alert).
 */
export async function syncHarvestNotifications(
  purchases: GrowingPurchase[],
) {
  const LocalNotifications = await getLocalNotifications(CHANNEL)
  if (!LocalNotifications) return

  const pending = await LocalNotifications.getPending()
  const managedIds = new Set(
    pending.notifications
      .filter((item) => item.extra?.source === SOURCE)
      .map((item) => item.id),
  )

  const now = Date.now()
  // Keep a short lead so AlarmManager has a future `at` (not immediate).
  const upcoming = purchases.filter((purchase) => {
    const ends = endsAtMs(purchase)
    return Number.isFinite(ends) && ends > now + 2_000
  })
  const keepIds = new Set(
    upcoming.map((purchase) => notificationIdForPurchase(purchase.id)),
  )

  const cancelIds = [...managedIds].filter((id) => !keepIds.has(id))
  if (cancelIds.length > 0) {
    await LocalNotifications.cancel({
      notifications: cancelIds.map((id) => ({ id })),
    })
  }

  if (upcoming.length === 0) return

  await presentNativeNotifications(
    CHANNEL,
    upcoming.map((purchase) => ({
      id: notificationIdForPurchase(purchase.id),
      title: "Harvest ready",
      body: `"${purchase.packageName}" · claim ${formatPeso(purchase.claimAmount)}`,
      channelId: CHANNEL.id,
      at: new Date(endsAtMs(purchase)),
      extra: {
        source: SOURCE,
        purchaseId: purchase.id,
        route: EXTRA_ROUTE,
      },
    })),
  )
}

export async function cancelHarvestNotification(purchaseId: string) {
  if (!isCapacitorNative()) return
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications")
    await LocalNotifications.cancel({
      notifications: [{ id: notificationIdForPurchase(purchaseId) }],
    })
  } catch {
    // Ignore cancel failures on web / missing plugin.
  }
}

/** Open Plant when the user taps a harvest notification. */
export function attachHarvestNotificationRouter(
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
        const source = action.notification.extra?.source
        if (source && source !== SOURCE) return
        const route =
          typeof action.notification.extra?.route === "string"
            ? action.notification.extra.route
            : EXTRA_ROUTE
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
