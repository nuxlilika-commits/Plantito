"use client"

import { isCapacitorNative } from "@/lib/capacitor"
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
  if (!isCapacitorNative()) return null
  const { LocalNotifications } = await import("@capacitor/local-notifications")

  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Plant care alerts",
      description: "Notifies you when a plant needs water, pesticide, or pruning",
      importance: 5,
      visibility: 1,
      vibration: true,
    })
  } catch {
    // Channel may already exist.
  }

  const current = await LocalNotifications.checkPermissions()
  if (current.display !== "granted") {
    const requested = await LocalNotifications.requestPermissions()
    if (requested.display !== "granted") return null
  }

  return LocalNotifications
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
        schedule: {
          at: new Date(dueAt),
          allowWhileIdle: true,
        },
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
 * When the app is backgrounded with care already due, fire a near-term native
 * alert so the user is nudged even if they left without resolving the overlay.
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

  const fireAt = new Date(now + 1_500)
  await LocalNotifications.schedule({
    notifications: overdue.map(({ purchase, stage }) => {
      const copy = notificationCopy(purchase, stage)
      return {
        id: overdueId(purchase.id),
        title: copy.title,
        body: copy.body,
        channelId: CHANNEL_ID,
        schedule: {
          at: fireAt,
          allowWhileIdle: true,
        },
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
  if (!isCapacitorNative()) return
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications")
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
