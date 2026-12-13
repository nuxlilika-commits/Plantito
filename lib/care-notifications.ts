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
  name: "Plant care",
  description: "System notifications when a plant needs water, pesticide, or pruning",
} as const
const EXTRA_ROUTE = "/user/plant"
const SOURCE_SCHEDULED = "care"
const SOURCE_OVERDUE = "care-overdue"

export type CareNotifyPurchase = {
  id: string
  name: string
  purchasedAt: string
  completed: boolean
}

/** Avoid re-posting the same care-due tray item on every garden refresh. */
const postedDueKeys = new Set<string>()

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

function dueKey(
  purchaseId: string,
  stage: Exclude<PlantCareStage, null>,
) {
  return `${purchaseId}:${stage}`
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

function collectDue(
  purchases: CareNotifyPurchase[],
  statuses: GardenStatus[],
  now = Date.now(),
) {
  const statusByPurchase = new Map(
    statuses.map((status) => [status.purchaseId, status]),
  )
  return activePurchases(purchases).flatMap((purchase) => {
    const status = statusByPurchase.get(purchase.id)
    const dueAt = getOverlayDueAtMs(purchase.id, purchase.purchasedAt, status)
    if (dueAt === null || dueAt > now) return []
    return [
      {
        purchase,
        stage: resolveOverlayKind(purchase.id, status),
        dueAt,
      },
    ]
  })
}

/**
 * Post a real phone system-tray notification for every plant that already
 * needs care — whether the app is open, backgrounded, or about to close.
 * Never uses toast/sonner/window.alert.
 */
export async function notifyDueCareNow(
  purchases: CareNotifyPurchase[],
  statuses: GardenStatus[],
  options?: { force?: boolean },
) {
  const due = collectDue(purchases, statuses)
  if (due.length === 0) return

  const toPost = due.filter((item) => {
    const key = dueKey(item.purchase.id, item.stage)
    if (!options?.force && postedDueKeys.has(key)) return false
    postedDueKeys.add(key)
    return true
  })
  if (toPost.length === 0) return

  // Drop any pending scheduled alarm for these plants — due means show now.
  try {
    const LocalNotifications = await getLocalNotifications(CHANNEL)
    if (LocalNotifications) {
      await LocalNotifications.cancel({
        notifications: toPost.map((item) => ({
          id: scheduledId(item.purchase.id),
        })),
      })
    }
  } catch {
    // Continue — tray post still matters.
  }

  await presentNativeNotifications(
    CHANNEL,
    toPost.map(({ purchase, stage }) => {
      const copy = notificationCopy(purchase, stage)
      return {
        id: overdueId(purchase.id),
        title: copy.title,
        body: copy.body,
        channelId: CHANNEL.id,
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

/** @deprecated Prefer notifyDueCareNow — same native tray behavior. */
export async function notifyOverdueCareOnBackground(
  purchases: CareNotifyPurchase[],
  statuses: GardenStatus[],
) {
  await notifyDueCareNow(purchases, statuses, { force: true })
}

/**
 * Schedule future care alarms + immediately post tray for already-due care.
 * AlarmManager covers force-close for future due times.
 */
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
  const scheduled: {
    purchase: CareNotifyPurchase
    dueAt: number
    stage: Exclude<PlantCareStage, null>
  }[] = []
  const stillDueKeys = new Set<string>()
  const duePurchaseIds = new Set<string>()

  for (const purchase of activePurchases(purchases)) {
    const status = statusByPurchase.get(purchase.id)
    const dueAt = getOverlayDueAtMs(purchase.id, purchase.purchasedAt, status)
    if (dueAt === null) continue
    const stage = resolveOverlayKind(purchase.id, status)
    if (dueAt > now + 5_000) {
      scheduled.push({ purchase, dueAt, stage })
      continue
    }
    stillDueKeys.add(dueKey(purchase.id, stage))
    duePurchaseIds.add(purchase.id)
  }

  // Clear dedupe for plants that are no longer due (care completed / stage change).
  for (const key of [...postedDueKeys]) {
    if (!stillDueKeys.has(key)) postedDueKeys.delete(key)
  }

  const keepIds = new Set([
    ...scheduled.map((item) => scheduledId(item.purchase.id)),
    ...[...duePurchaseIds].map((id) => overdueId(id)),
  ])
  const cancelIds = [...managedIds].filter((id) => !keepIds.has(id))
  if (cancelIds.length > 0) {
    await LocalNotifications.cancel({
      notifications: cancelIds.map((id) => ({ id })),
    })
  }

  if (scheduled.length > 0) {
    await presentNativeNotifications(
      CHANNEL,
      scheduled.map((item) => {
        const copy = notificationCopy(item.purchase, item.stage)
        return {
          id: scheduledId(item.purchase.id),
          title: copy.title,
          body: copy.body,
          channelId: CHANNEL.id,
          at: new Date(item.dueAt),
          extra: {
            source: SOURCE_SCHEDULED,
            purchaseId: item.purchase.id,
            route: EXTRA_ROUTE,
            stage: item.stage,
          },
        }
      }),
    )
  }

  // Already due → native system tray now (in-app or not). No in-app alert.
  await notifyDueCareNow(purchases, statuses)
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
        const source = action.notification.extra?.source
        if (
          source &&
          source !== SOURCE_SCHEDULED &&
          source !== SOURCE_OVERDUE
        ) {
          return
        }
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

/** @deprecated No longer cancel tray care on foreground — keep system notifications. */
export async function cancelOverdueCareNotifications() {
  // Intentionally empty: care-due must stay as a system notification until
  // the user completes care (syncCareNotifications clears stale ids).
}
