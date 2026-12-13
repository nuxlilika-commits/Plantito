"use client"

import { useEffect, useRef } from "react"

import { useSharedResource } from "@/hooks/use-shared-resource"
import { whenCapacitorNative } from "@/lib/capacitor"
import {
  notifyDueCareNow,
  syncCareNotifications,
} from "@/lib/care-notifications"
import {
  gardenResource,
  gardenStatusResource,
} from "@/lib/member-data-warm"
import { getLocalNotifications } from "@/lib/native-notifications"

/** Keeps native system care notifications scheduled / posted for members. */
export function CareNotificationSync({ enabled }: { enabled: boolean }) {
  const garden = useSharedResource(gardenResource, enabled)
  const statuses = useSharedResource(gardenStatusResource, enabled)
  const latestRef = useRef({
    purchases: garden.data,
    statuses: statuses.data,
  })
  latestRef.current = {
    purchases: garden.data,
    statuses: statuses.data,
  }

  useEffect(() => {
    if (!enabled) return
    void (async () => {
      if (!(await whenCapacitorNative(5_000))) return
      await getLocalNotifications({
        id: "plantito-care",
        name: "Plant care",
        description:
          "System notifications when a plant needs water, pesticide, or pruning",
      })
    })()
  }, [enabled])

  // Schedule future care + immediately post tray for anything already due.
  useEffect(() => {
    if (!enabled || !garden.data || !statuses.data) return
    const purchases = garden.data
    const gardenStatuses = statuses.data
    let cancelled = false
    void (async () => {
      if (!(await whenCapacitorNative(5_000)) || cancelled) return
      await syncCareNotifications(purchases, gardenStatuses)
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, garden.data, statuses.data])

  // While the app is open, poll so the moment care becomes due we post a
  // native tray notification (not an in-app alert).
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const tick = () => {
      const { purchases, statuses: gardenStatuses } = latestRef.current
      if (!purchases || !gardenStatuses) return
      void notifyDueCareNow(purchases, gardenStatuses)
    }
    const timer = window.setInterval(tick, 15_000)
    void (async () => {
      if (!(await whenCapacitorNative(5_000)) || cancelled) return
      tick()
    })()
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [enabled])

  // Leaving the app: force a tray post if care is due (covers background).
  useEffect(() => {
    if (!enabled) return
    let removeAppListener: (() => void) | undefined
    let cancelled = false

    const notifyIfDue = () => {
      const { purchases, statuses: gardenStatuses } = latestRef.current
      if (!purchases || !gardenStatuses) return
      void notifyDueCareNow(purchases, gardenStatuses, { force: true })
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") notifyIfDue()
    }

    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pagehide", notifyIfDue)

    void (async () => {
      if (!(await whenCapacitorNative(5_000)) || cancelled) return
      const { App } = await import("@capacitor/app")
      const handle = await App.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) notifyIfDue()
      })
      if (cancelled) {
        void handle.remove()
        return
      }
      removeAppListener = () => {
        void handle.remove()
      }
    })()

    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pagehide", notifyIfDue)
      removeAppListener?.()
    }
  }, [enabled])

  return null
}
