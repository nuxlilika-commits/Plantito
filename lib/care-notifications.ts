"use client"

import { whenCapacitorNative } from "@/lib/capacitor"
import {
  NATIVE_NOTIFICATION_SMALL_ICON,
  getLocalNotifications,
} from "@/lib/native-notifications"
import {
  careStageCopy,
  getOverlayDueAtMs,
  resolveOverlayKind,
  type PlantCareStage,
} from "@/lib/plant-care"
import type { GardenStatus } from "@/lib/supabase/data"

const CHANNEL_ID = "plantito-care"
const EXTRA_ROUTE = "/user/plant"
const SOURCE_SCHEDULED = "care"
const SOURCE_OVERDUE = "care-overdue"

export type CareNotifyPurchase = {
  id: string
  name: string
  purchasedAt: string
  completed: boolean
}

function notificationIdForKey(key: string) {
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = (Math.imul(31, hash) + key.charCodeAt(i)) | 0
  }
  const id = Math.abs(hash) % 2_147_483_647
  return id === 0 ? 1 : id
}

function scheduledId(purchaseId: string) {
  return notificationIdForKey(`care:${purchaseId}`)
}

function overdueId(purchaseId: string) {
  return notificationIdForKey(`care-overdue:${purchaseId}`)
}

async function ensureReady() {
  return getLocalNotifications({
    id: CHANNEL_ID,
    name: "Plant care alerts",
    description: "Notifies you when a plant needs water, pesticide, or pruning",
  })
}

function activePurchases(purchases: CareNotifyPurchase[]) {
  return purchases.filter((purchase) => !purchase.completed)
}

function notificationCopy(
  purchase: CareNotifyPurchase,
  stage: Exclude<PlantCareStage, null>,
) {
  const copy = careStageCopy(stage)
  return {
    title: copy.title,
    body: `"${purchase.name}" · ${copy.body}`,
  }
}

/** Schedule / refresh local notifications for upcoming plant-care overlays. */
export async function syncCareNotifications(
  purchases: CareNotifyPurchase[],
  statuses: GardenStatus[],
) {
  const LocalNotifications = await ensureReady()
  if (!LocalNotifications) return

  const statusByPurchase = new Map(
    statuses.map((status) => [status.purchaseId, status]),
  )
  const pending = await LocalNotifications.getPending()
  const managedIds = new Set(
    pending.notifications
      .filter((item) => item.extra?.source === SOURCE_SCHEDULED)
      .map((item) => item.id),
  )

  const now = Date.now()
  const upcoming = activePurchases(purchases).flatMap((purchase) => {
    const status = statusByPurchase.get(purchase.id)
    const dueAt = getOverlayDueAtMs(purchase.id, purchase.purchasedAt, status)
    if (dueAt === null || dueAt <= now + 5_000) return []
    return [
      {
        purchase,
        dueAt,
        stage: resolveOverlayKind(purchase.id, status),
      },
    ]
  })
  const keepIds = new Set(
    upcoming.map((item) => scheduledId(item.purchase.id)),
  )

  const cancelIds = [...managedIds].filter((id) => !keepIds.has(id))
  if (cancelIds.length > 0) {
    await LocalNotifications.cancel({
      notifications: cancelIds.map((id) => ({ id })),
    })
  }

  if (upcoming.length === 0) return

  await LocalNotifications.schedule({
    notifications: upcoming.map(({ purchase, dueAt, stage }) => {
      const copy = notificationCopy(purchase, stage)
      return {
        id: scheduledId(purchase.id),
        title: copy.title,
        body: copy.body,
        smallIcon: NATIVE_NOTIFICATION_SMALL_ICON,
        schedule: {
          at: new Date(dueAt),
          allowWhileIdle: true,
        },
        // Exact alarms so care reminders fire near the due time on Android 12+.
        isExactNotification: true,
        channelId: CHANNEL_ID,
        extra: {
          source: SOURCE_SCHEDULED,
          purchaseId: purchase.id,
          route: EXTRA_ROUTE,
          stage,
        },
      }
    }),
  })
}

/**
 * When the app is backgrounded with care already due, post a native alert
 * immediately (no AlarmManager delay) so the nudge is not dropped by Doze /
 * inexact-alarm batching.
 */
export async function notifyOverdueCareOnBackground(
  purchases: CareNotifyPurchase[],
  statuses: GardenStatus[],
) {
  const LocalNotifications = await ensureReady()
  if (!LocalNotifications) return

  const statusByPurchase = new Map(
    statuses.map((status) => [status.purchaseId, status]),
  )
  const now = Date.now()
  const overdue = activePurchases(purchases).flatMap((purchase) => {
    const status = statusByPurchase.get(purchase.id)
    const dueAt = getOverlayDueAtMs(purchase.id, purchase.purchasedAt, status)
    if (dueAt === null || dueAt > now) return []
    return [
      {
        purchase,
        stage: resolveOverlayKind(purchase.id, status),
      },
    ]
  })

  const pending = await LocalNotifications.getPending()
  const managedOverdueIds = new Set(
    pending.notifications
      .filter((item) => item.extra?.source === SOURCE_OVERDUE)
      .map((item) => item.id),
  )
  const keepIds = new Set(overdue.map((item) => overdueId(item.purchase.id)))
  const cancelIds = [...managedOverdueIds].filter((id) => !keepIds.has(id))
  if (cancelIds.length > 0) {
    await LocalNotifications.cancel({
      notifications: cancelIds.map((id) => ({ id })),
    })
  }

  if (overdue.length === 0) return

  // No `schedule` → plugin posts immediately (avoids inexact 1.5s alarms that
  // Android 12+ can delay for minutes or drop while backgrounding).
  await LocalNotifications.schedule({
    notifications: overdue.map(({ purchase, stage }) => {
      const copy = notificationCopy(purchase, stage)
      return {
        id: overdueId(purchase.id),
        title: copy.title,
        body: copy.body,
        smallIcon: NATIVE_NOTIFICATION_SMALL_ICON,
        channelId: CHANNEL_ID,
        foreground: true,
        extra: {
          source: SOURCE_OVERDUE,
          purchaseId: purchase.id,
          route: EXTRA_ROUTE,
          stage,
        },
      }
    }),
  })
}

/** Cancel pending overdue nudges when the user returns to the app. */
export async function cancelOverdueCareNotifications() {
  if (!(await whenCapacitorNative())) return
  try {
    const LocalNotifications = await getLocalNotifications()
    if (!LocalNotifications) return
    const pending = await LocalNotifications.getPending()
    const cancelIds = pending.notifications
      .filter((item) => item.extra?.source === SOURCE_OVERDUE)
      .map((item) => item.id)
    if (cancelIds.length === 0) return
    await LocalNotifications.cancel({
      notifications: cancelIds.map((id) => ({ id })),
    })
  } catch {
    // Ignore cancel failures on web / missing plugin.
  }
}
