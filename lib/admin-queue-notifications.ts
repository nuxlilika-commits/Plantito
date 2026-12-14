"use client"

import {
  getLocalNotifications,
  presentNativeNotifications,
} from "@/lib/native-notifications"

const CHANNEL = {
  id: "plantito-admin-queue",
  name: "Admin queue",
  description: "New deposit and withdrawal requests awaiting review",
} as const

function notificationId(kind: "deposit" | "withdrawal") {
  // Unique enough for successive alerts; stays in Android 32-bit id range.
  const stamp = Date.now() % 1_000_000_000
  return kind === "deposit" ? stamp : stamp + 1_000_000_000
}

/** Ensure notification permission / channel are ready for admin alerts. */
export async function prepareAdminQueueNotifications() {
  await getLocalNotifications(CHANNEL)
  // Warm the browser Notification permission when not on Capacitor.
  if (typeof window === "undefined" || !("Notification" in window)) return
  if (!window.isSecureContext) return
  if (Notification.permission === "default") {
    try {
      await Notification.requestPermission()
    } catch {
      // Ignore — alerts simply won't show until granted.
    }
  }
}

/** System tray / browser notification when pending deposit or withdrawal rises. */
export async function notifyAdminQueueAlert(input: {
  kind: "deposit" | "withdrawal"
  previous: number
  next: number
}) {
  const added = input.next - input.previous
  if (added <= 0) return

  const isDeposit = input.kind === "deposit"
  const title = isDeposit ? "New deposit request" : "New withdrawal request"
  const body =
    added === 1
      ? `1 pending ${input.kind} to review.`
      : `${added} new pending ${input.kind}s (${input.next.toLocaleString("en-PH")} total).`

  await presentNativeNotifications(CHANNEL, [
    {
      id: notificationId(input.kind),
      title,
      body,
      channelId: CHANNEL.id,
      extra: {
        source: "admin-queue",
        kind: input.kind,
        route: isDeposit ? "/admin/deposit" : "/admin/withdrawal",
      },
    },
  ])
}
