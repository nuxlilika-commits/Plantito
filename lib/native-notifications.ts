"use client"

import { isCapacitorNative, whenCapacitorNative } from "@/lib/capacitor"

export const NATIVE_NOTIFICATION_SMALL_ICON = "ic_stat_plantito"

type LocalNotificationsPlugin = typeof import("@capacitor/local-notifications").LocalNotifications

const channelsReady = new Set<string>()

export async function getLocalNotifications(
  channel?: {
    id: string
    name: string
    description: string
  },
): Promise<LocalNotificationsPlugin | null> {
  const native = await whenCapacitorNative()
  if (!native && !isCapacitorNative()) return null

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
      })
      channelsReady.add(channel.id)
    } catch {
      // Channel may already exist.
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
