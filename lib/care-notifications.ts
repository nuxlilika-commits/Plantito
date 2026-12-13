"use client"

import { whenCapacitorNative } from "@/lib/capacitor"
import {
  getLocalNotifications,
  presentNativeNotifications,
} from "@/lib/native-notifications"
import {
  careStageCopy,
  getOverlayDueAtMs,
  resolveOverlayKind,
  type PlantCareStage,
} from "@/lib/plant-care"
import type { GardenStatus } from "@/lib/supabase/data"

const CHANNEL = {
  id: "plantito-care",
  name: "Plant care alerts",
  description: "Notifies you when a plant needs water, pesticide, or pruning",
} as const
const EXTRA_ROUTE = "/user/plant"
const SOURCE_SCHEDULED = "care"
const SOURCE_OVERDUE = "care-overdue"
/** Keep an AlarmManager backup so overdue care still fires after a force-close. */
const OVERDUE_BACKUP_DELAY_MS = 8_000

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

/** Schedule / refresh local notifications for upcoming + already-due care. */
export async function syncCareNotifications(
  purchases: CareNotifyPurchase[],
  statuses: GardenStatus[],
) {
  const LocalNotifications = await getLocalNotifications(CHANNEL)
  if (!LocalNotifications) return

  const statusByPurchase = new Map(
    statuses.map((status) => [status.purchaseId, status]),
  )
  const pending = await LocalNotifications.getPending()
  const managedIds = new Set(
    pending.notifications
      .filter(
        (item) =>
          item.extra?.source === SOURCE_SCHEDULED ||
          item.extra?.source === SOURCE_OVERDUE,
      )
      .map((item) => item.id),
  )

  const now = Date.now()
  type UpcomingCare = {
    kind: "scheduled" | "overdue"
    purchase: CareNotifyPurchase
    dueAt: number
    stage: Exclude<PlantCareStage, null>
  }
  const upcoming: UpcomingCare[] = []
  for (const purchase of activePurchases(purchases)) {
    const status = statusByPurchase.get(purchase.id)
    const dueAt = getOverlayDueAtMs(purchase.id, purchase.purchasedAt, status)
    if (dueAt === null) continue
    const stage = resolveOverlayKind(purchase.id, status)
    if (dueAt > now + 5_000) {
      upcoming.push({ kind: "scheduled", purchase, dueAt, stage })
      continue
    }
    // Already due: keep an AlarmManager backup so force-close still notifies.
    upcoming.push({
      kind: "overdue",
      purchase,
      dueAt: now + OVERDUE_BACKUP_DELAY_MS,
      stage,
    })
  }

  const keepIds = new Set(
    upcoming.map((item) =>
      item.kind === "scheduled"
        ? scheduledId(item.purchase.id)
        : overdueId(item.purchase.id),
    ),
  )
  const cancelIds = [...managedIds].filter((id) => !keepIds.has(id))
  if (cancelIds.length > 0) {
    await LocalNotifications.cancel({
      notifications: cancelIds.map((id) => ({ id })),
    })
  }

  if (upcoming.length === 0) return

  const payloads = upcoming.map((item) => {
    const copy = notificationCopy(item.purchase, item.stage)
    const overdue = item.kind === "overdue"
    return {
      id: overdue
        ? overdueId(item.purchase.id)
        : scheduledId(item.purchase.id),
      title: copy.title,
      body: copy.body,
      channelId: CHANNEL.id,
      at: new Date(item.dueAt),
      exact: !overdue,
      extra: {
        source: overdue ? SOURCE_OVERDUE : SOURCE_SCHEDULED,
        purchaseId: item.purchase.id,
        route: EXTRA_ROUTE,
        stage: item.stage,
      },
    }
  })

  // Never mix exact future care alarms with inexact overdue backups — Android
  // treats the whole schedule() call as exact if any entry requests it.
  const overduePayloads = payloads.filter(
    (item) => item.extra?.source === SOURCE_OVERDUE,
  )
  const scheduledPayloads = payloads.filter(
    (item) => item.extra?.source === SOURCE_SCHEDULED,
  )
  if (overduePayloads.length > 0) {
    await presentNativeNotifications(CHANNEL, overduePayloads)
  }
  if (scheduledPayloads.length > 0) {
    await presentNativeNotifications(CHANNEL, scheduledPayloads)
  }
}

/**
 * When the app backgrounds with care already due, post a real system tray
 * notification immediately (and keep AlarmManager backups from sync).
 */
export async function notifyOverdueCareOnBackground(
  purchases: CareNotifyPurchase[],
  statuses: GardenStatus[],
) {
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
  if (overdue.length === 0) return

  await presentNativeNotifications(
    CHANNEL,
    overdue.map(({ purchase, stage }) => {
      const copy = notificationCopy(purchase, stage)
      return {
        id: overdueId(purchase.id),
        title: copy.title,
        body: copy.body,
        channelId: CHANNEL.id,
        // Immediate system tray post — no AlarmManager / exact-alarm detour.
        exact: false,
        extra: {
          source: SOURCE_OVERDUE,
          purchaseId: purchase.id,
          route: EXTRA_ROUTE,
          stage,
        },
      }
    }),
  )
}

/** Open Plant when the user taps a care notification. */
export function attachCareNotificationRouter(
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
