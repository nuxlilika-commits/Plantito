"use client"

import { isCapacitorNative, whenCapacitorNative } from "@/lib/capacitor"

export const NATIVE_NOTIFICATION_SMALL_ICON = "ic_stat_plantito"
export const NOTIFICATION_PERMISSION_EVENT = "plantito-notification-permission"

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

export type PresentNativeNotificationResult = {
  ok: boolean
  native: boolean
  permissionGranted: boolean
  scheduledIds: number[]
  deliveredIds: number[]
  error?: string
}

const channelsReady = new Set<string>()

/**
 * Capacitor defaults isExactNotification to true, which opens Android's
 * "Alarms & reminders" settings and can block the whole schedule. We never
 * request exact alarms — AlarmManager + allowWhileIdle still delivers tray
 * notifications when the app is backgrounded or force-closed.
 */
const NEVER_EXACT = false

function emitPermissionEvent(granted: boolean) {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(NOTIFICATION_PERMISSION_EVENT, { detail: { granted } }),
  )
}

async function ensureChannel(
  LocalNotifications: LocalNotificationsPlugin,
  channel: { id: string; name: string; description: string },
) {
  if (channelsReady.has(channel.id)) return
  try {
    // Re-create so a previously silent/low channel can become visible again.
    try {
      await LocalNotifications.deleteChannel({ id: channel.id })
    } catch {
      // Channel may not exist yet.
    }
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
  } catch (error) {
    console.warn("[native-notifications] createChannel failed", error)
  }
}

/**
 * Ask for notification permission (native tray + browser). Prefer calling from
 * a user gesture on Android 13+.
 */
export async function ensureNotificationPermission(channel?: {
  id: string
  name: string
  description: string
}): Promise<boolean> {
  if (await whenCapacitorNative(5_000)) {
    const plugin = await getLocalNotifications(channel)
    const granted = plugin != null
    emitPermissionEvent(granted)
    return granted
  }

  if (typeof window === "undefined" || !("Notification" in window)) return false
  if (!window.isSecureContext) return false

  let permission = Notification.permission
  if (permission === "default") {
    try {
      permission = await Notification.requestPermission()
    } catch {
      emitPermissionEvent(false)
      return false
    }
  }
  const granted = permission === "granted"
  emitPermissionEvent(granted)
  return granted
}

export async function getLocalNotifications(
  channel?: {
    id: string
    name: string
    description: string
  },
): Promise<LocalNotificationsPlugin | null> {
  if (!(await whenCapacitorNative(5_000)) || !isCapacitorNative()) return null

  try {
    const { Capacitor } = await import("@capacitor/core")
    // Soft check only — some remote-WebView builds report false incorrectly.
    if (
      Capacitor.isPluginAvailable &&
      !Capacitor.isPluginAvailable("LocalNotifications")
    ) {
      console.warn(
        "[native-notifications] LocalNotifications plugin not reported available",
      )
    }

    const { LocalNotifications } = await import("@capacitor/local-notifications")

    if (channel) {
      await ensureChannel(LocalNotifications, channel)
    }

    const current = await LocalNotifications.checkPermissions()
    if (current.display !== "granted") {
      const requested = await LocalNotifications.requestPermissions()
      if (requested.display !== "granted") return null
    }

    return LocalNotifications
  } catch (error) {
    console.warn("[native-notifications] plugin init failed", error)
    return null
  }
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
  // Android Capacitor WebView does not put web Notifications in the system shade.
  if (isCapacitorNative()) return false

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
      console.warn("[native-notifications] web notify failed", error)
      return false
    }
  }
  return true
}

async function readDeliveredIds(
  LocalNotifications: LocalNotificationsPlugin,
): Promise<number[]> {
  try {
    const delivered = await LocalNotifications.getDeliveredNotifications()
    return (delivered.notifications ?? [])
      .map((item) => item.id)
      .filter((id): id is number => typeof id === "number")
  } catch {
    return []
  }
}

/**
 * Post or schedule a real Android/iOS system tray notification.
 * Falls back to the browser Notification API on web only.
 * Never toast/sonner/window.alert. Never opens Alarms & reminders.
 */
export async function presentNativeNotifications(
  channel: { id: string; name: string; description: string },
  notifications: NativeNotificationInput[],
): Promise<boolean> {
  const result = await presentNativeNotificationsDetailed(channel, notifications)
  return result.ok
}

/** Same as presentNativeNotifications, with diagnostics for Settings test. */
export async function presentNativeNotificationsDetailed(
  channel: { id: string; name: string; description: string },
  notifications: NativeNotificationInput[],
): Promise<PresentNativeNotificationResult> {
  if (notifications.length === 0) {
    return {
      ok: false,
      native: isCapacitorNative(),
      permissionGranted: false,
      scheduledIds: [],
      deliveredIds: [],
      error: "No notifications to post",
    }
  }

  const native = await whenCapacitorNative(5_000)
  const LocalNotifications = native ? await getLocalNotifications(channel) : null

  if (!LocalNotifications) {
    if (native || isCapacitorNative()) {
      return {
        ok: false,
        native: true,
        permissionGranted: false,
        scheduledIds: [],
        deliveredIds: [],
        error:
          "Native LocalNotifications unavailable or permission denied. Enable notifications for Plantito in system settings.",
      }
    }

    const webOk = await presentWebNotifications(
      notifications.map((item) => ({ ...item, channelId: channel.id })),
    )
    return {
      ok: webOk,
      native: false,
      permissionGranted: webOk,
      scheduledIds: [],
      deliveredIds: [],
      error: webOk ? undefined : "Browser notification permission missing or blocked",
    }
  }

  const now = Date.now()
  try {
    const scheduled = await LocalNotifications.schedule({
      notifications: notifications.map((item) => {
        const immediate = !item.at || item.at.getTime() <= now
        // Immediate: omit `schedule` so Android calls NotificationManager.notify
        // now. A near-future `at` + inexact AlarmManager can be delayed for
        // minutes/hours under Doze and looks like "no notification".
        return {
          id: item.id,
          title: item.title,
          body: item.body,
          smallIcon: NATIVE_NOTIFICATION_SMALL_ICON,
          channelId: item.channelId || channel.id,
          foreground: true,
          isExactNotification: NEVER_EXACT,
          ...(immediate
            ? {}
            : {
                schedule: {
                  at: item.at,
                  allowWhileIdle: true,
                },
              }),
          extra: item.extra,
        }
      }),
    })

    const scheduledIds = (scheduled.notifications ?? [])
      .map((item) => item.id)
      .filter((id): id is number => typeof id === "number")

    // Give NotificationManager a beat, then see if Android lists it as delivered.
    // Some OEMs lag; absence here is a hint, not absolute proof of failure.
    await new Promise((resolve) => window.setTimeout(resolve, 400))
    const deliveredIds = await readDeliveredIds(LocalNotifications)
    const expected = new Set(notifications.map((item) => item.id))
    const confirmed = deliveredIds.filter((id) => expected.has(id))
    const immediateCount = notifications.filter(
      (item) => !item.at || item.at.getTime() <= now,
    ).length

    const posted = scheduledIds.length > 0
    const warningText = scheduled.warning
      ? `${scheduled.warning.code}: ${scheduled.warning.message}`
      : undefined
    let error: string | undefined = warningText
    if (immediateCount > 0 && posted && confirmed.length === 0) {
      error =
        warningText ||
        "Native schedule accepted, but Android did not list it as delivered yet. Check App info → Notifications (all channels On)."
    }

    return {
      ok: posted,
      native: true,
      permissionGranted: true,
      scheduledIds,
      deliveredIds: confirmed,
      error,
    }
  } catch (error) {
    console.warn("[native-notifications] schedule failed", error)
    return {
      ok: false,
      native: true,
      permissionGranted: true,
      scheduledIds: [],
      deliveredIds: [],
      error: error instanceof Error ? error.message : "Native schedule failed",
    }
  }
}
