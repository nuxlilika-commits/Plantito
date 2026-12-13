"use client"

import { useEffect, useRef } from "react"

import { useSharedResource } from "@/hooks/use-shared-resource"
import { whenCapacitorNative } from "@/lib/capacitor"
import {
  cancelOverdueCareNotifications,
  notifyOverdueCareOnBackground,
  syncCareNotifications,
} from "@/lib/care-notifications"
import {
  gardenResource,
  gardenStatusResource,
} from "@/lib/member-data-warm"
import { getLocalNotifications } from "@/lib/native-notifications"

/** Keeps native care reminders scheduled while the member app is open. */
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
        name: "Plant care alerts",
        description:
          "Notifies you when a plant needs water, pesticide, or pruning",
      })
    })()
  }, [enabled])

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

  useEffect(() => {
    if (!enabled) return
    let removeAppListener: (() => void) | undefined
    let cancelled = false

    const notifyIfOverdue = () => {
      const { purchases, statuses: gardenStatuses } = latestRef.current
      if (!purchases || !gardenStatuses) return
      void notifyOverdueCareOnBackground(purchases, gardenStatuses)
    }

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        notifyIfOverdue()
        return
      }
      void cancelOverdueCareNotifications()
    }

    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pagehide", notifyIfOverdue)

    void (async () => {
      if (!(await whenCapacitorNative(5_000)) || cancelled) return
      const { App } = await import("@capacitor/app")
      const handle = await App.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) {
          notifyIfOverdue()
          return
        }
        void cancelOverdueCareNotifications()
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
      window.removeEventListener("pagehide", notifyIfOverdue)
      removeAppListener?.()
    }
  }, [enabled])

  return null
}
