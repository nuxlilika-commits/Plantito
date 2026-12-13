"use client"

import { isCapacitorNative, whenCapacitorNative } from "@/lib/capacitor"
import {
  NATIVE_NOTIFICATION_SMALL_ICON,
  getLocalNotifications,
} from "@/lib/native-notifications"
import type { PlantMarketPurchase } from "@/lib/supabase/data"

const CHANNEL_ID = "plantito-harvest"
const EXTRA_ROUTE = "/user/plant"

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

async function ensureReady() {
  return getLocalNotifications({
    id: CHANNEL_ID,
    name: "Harvest alerts",
    description: "Notifies you when a growth plan is ready to claim",
  })
}

/** Schedule / refresh local notifications for every still-growing purchase. */
export async function syncHarvestNotifications(
  purchases: GrowingPurchase[],
) {
  const LocalNotifications = await ensureReady()
  if (!LocalNotifications) return

  const pending = await LocalNotifications.getPending()
  const managedIds = new Set(
    pending.notifications
      .filter((item) => item.extra?.source === "harvest")
      .map((item) => item.id),
  )

  const now = Date.now()
  const upcoming = purchases.filter((purchase) => endsAtMs(purchase) > now + 5_000)
  const keepIds = new Set(
    upcoming.map((purchase) => notificationIdForPurchase(purchase.id)),
  )

  const cancelIds = [...managedIds].filter((id) => !keepIds.has(id))
  if (cancelIds.length > 0) {
    await LocalNotifications.cancel({ notifications: cancelIds.map((id) => ({ id })) })
  }

  if (upcoming.length === 0) return

  await LocalNotifications.schedule({
    notifications: upcoming.map((purchase) => {
      const at = new Date(endsAtMs(purchase))
      return {
        id: notificationIdForPurchase(purchase.id),
        title: "Harvest ready",
        body: `"${purchase.packageName}" · claim ${formatPeso(purchase.claimAmount)}`,
        smallIcon: NATIVE_NOTIFICATION_SMALL_ICON,
        schedule: {
          at,
          allowWhileIdle: true,
        },
        // Avoid Android 12+ exact-alarm settings trap; still wakes via inexact alarms.
        isExactNotification: false,
        channelId: CHANNEL_ID,
        extra: {
          source: "harvest",
          purchaseId: purchase.id,
          route: EXTRA_ROUTE,
        },
      }
    }),
  })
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
