"use client"

import { isCapacitorNative, whenCapacitorNative } from "@/lib/capacitor"

export const NATIVE_NOTIFICATION_SMALL_ICON = "ic_stat_plantito"

type LocalNotificationsPlugin =
  typeof import("@capacitor/local-notifications").LocalNotifications

export type NativeNotificationInput = {
  id: number
  title: string
  body: string
  channelId: string
  extra?: Record<string, unknown>
  /** Future fire time. Omit (or past) to post a system tray notification now. */
  at?: Date
  /**
   * Exact AlarmManager timing. Must be false for immediate posts — Capacitor
   * otherwise opens Alarms & reminders and can block the schedule entirely.
   */
  exact?: boolean
}

const channelsReady = new Set<string>()

export async function getLocalNotifications(
  channel?: {
    id: string
    name: string
    description: string
  },
): Promise<LocalNotificationsPlugin | null> {
  if (!(await whenCapacitorNative(5_000)) || !isCapacitorNative()) return null

  const { Capacitor } = await import("@capacitor/core")
  if (!Capacitor.isPluginAvailable("LocalNotifications")) return null

  const { LocalNotifications } = await import("@capacitor/local-notifications")

  if (channel && !channelsReady.has(channel.id)) {
    try {
      await LocalNotifications.createChannel({
        id: channel.id,
        name: channel.name,
        description: channel.description,
        importance: 5,
        visibility: 1,
        vibration: true,
        lights: true,
      })
      channelsReady.add(channel.id)
    } catch {
      channelsReady.add(channel.id)
    }
  }

  try {
    const current = await LocalNotifications.checkPermissions()
    if (current.display !== "granted") {
      const requested = await LocalNotifications.requestPermissions()
      if (requested.display !== "granted") return null
    }
  } catch {
    return null
  }

  return LocalNotifications
}

function toCapacitorPayload(
  item: NativeNotificationInput,
  exact: boolean,
  includeSchedule: boolean,
) {
  return {
    id: item.id,
    title: item.title,
    body: item.body,
    smallIcon: NATIVE_NOTIFICATION_SMALL_ICON,
    channelId: item.channelId,
    foreground: true,
    isExactNotification: exact,
    ...(includeSchedule && item.at
      ? {
          schedule: {
            at: item.at,
            allowWhileIdle: true,
          },
        }
      : {}),
    extra: item.extra,
  }
}

/**
 * Capacitor rejects mixed exact/inexact batches on Android 12+ (Alarms &
 * reminders prompt blocks the whole call). Schedule each kind separately.
 */
async function scheduleCapacitorBatch(
  LocalNotifications: LocalNotificationsPlugin,
  items: NativeNotificationInput[],
  mode: "immediate" | "inexact" | "exact",
): Promise<boolean> {
  if (items.length === 0) return true
  const exact = mode === "exact"
  const includeSchedule = mode !== "immediate"
  try {
    await LocalNotifications.schedule({
      notifications: items.map((item) =>
        toCapacitorPayload(item, exact, includeSchedule),
      ),
    })
    return true
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[native-notifications] schedule failed:", mode, error)
    }
    return false
  }
}

/**
 * Post or schedule a real Android/iOS system notification (status-bar tray),
 * never a web toast/sonner.
 */
export async function presentNativeNotifications(
  channel: { id: string; name: string; description: string },
  notifications: NativeNotificationInput[],
): Promise<boolean> {
  if (notifications.length === 0) return false
  const LocalNotifications = await getLocalNotifications(channel)
  if (!LocalNotifications) return false

  const now = Date.now()
  const immediate: NativeNotificationInput[] = []
  const inexactScheduled: NativeNotificationInput[] = []
  const exactScheduled: NativeNotificationInput[] = []

  for (const item of notifications) {
    const isImmediate = !item.at || item.at.getTime() <= now
    if (isImmediate) {
      immediate.push(item)
      continue
    }
    if (item.exact) {
      exactScheduled.push(item)
    } else {
      inexactScheduled.push(item)
    }
  }

  const results = await Promise.all([
    scheduleCapacitorBatch(LocalNotifications, immediate, "immediate"),
    scheduleCapacitorBatch(LocalNotifications, inexactScheduled, "inexact"),
    scheduleCapacitorBatch(LocalNotifications, exactScheduled, "exact"),
  ])
  return results.some(Boolean)
}