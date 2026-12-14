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
}

const channelsReady = new Set<string>()

/**
 * Capacitor defaults isExactNotification to true, which opens Android's
 * "Alarms & reminders" settings and can block the whole schedule. We never
 * request exact alarms — AlarmManager + allowWhileIdle still delivers tray
 * notifications when the app is backgrounded or force-closed.
 */
const NEVER_EXACT = false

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

/**
 * Browser Notification API fallback when not running inside Capacitor.
 * Requires a secure context (https / localhost) and granted permission.
 */
async function presentWebNotifications(
  notifications: NativeNotificationInput[],
): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false
  if (!window.isSecureContext) return false

  let permission = Notification.permission
  if (permission === "default") {
    try {
      permission = await Notification.requestPermission()
    } catch {
      return false
    }
  }
  if (permission !== "granted") return false

  for (const item of notifications) {
    try {
      const note = new Notification(item.title, {
        body: item.body,
        tag: `plantito-${item.channelId}-${item.id}`,
      })
      note.onclick = () => {
        window.focus()
        note.close()
        const route = item.extra?.route
        if (typeof route === "string" && route.startsWith("/")) {
          window.location.assign(route)
        }
      }
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[native-notifications] web notify failed", error)
      }
      return false
    }
  }
  return true
}

/**
 * Post or schedule a real Android/iOS system tray notification.
 * Falls back to the browser Notification API on web.
 * Never toast/sonner/window.alert. Never opens Alarms & reminders.
 */
export async function presentNativeNotifications(
  channel: { id: string; name: string; description: string },
  notifications: NativeNotificationInput[],
): Promise<boolean> {
  if (notifications.length === 0) return false
  const LocalNotifications = await getLocalNotifications(channel)
  if (!LocalNotifications) {
    return presentWebNotifications(
      notifications.map((item) => ({ ...item, channelId: channel.id })),
    )
  }

  const now = Date.now()
  try {
    await LocalNotifications.schedule({
      notifications: notifications.map((item) => {
        const immediate = !item.at || item.at.getTime() <= now
        // Always pass schedule.at — iOS needs it; a near-future `at` also
        // fires immediately on Android when the timestamp is essentially now.
        const at = immediate ? new Date(now + 750) : item.at
        return {
          id: item.id,
          title: item.title,
          body: item.body,
          smallIcon: NATIVE_NOTIFICATION_SMALL_ICON,
          channelId: item.channelId,
          foreground: true,
          isExactNotification: NEVER_EXACT,
          schedule: {
            at,
            allowWhileIdle: true,
          },
          extra: item.extra,
        }
      }),
    })
    return true
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[native-notifications] schedule failed", error)
    }
    return presentWebNotifications(
      notifications.map((item) => ({ ...item, channelId: channel.id })),
    )
  }
}
