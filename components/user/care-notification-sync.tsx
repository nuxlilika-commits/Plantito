"use client"

import { useEffect } from "react"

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

  useEffect(() => {
    if (!enabled) return
    void (async () => {
      if (!(await whenCapacitorNative())) return
      // Ask early so schedule calls are not dropped on first launch.
      await getLocalNotifications({
        id: "plantito-care",
        name: "Plant care alerts",
        description: "Notifies you when a plant needs water, pesticide, or pruning",
      })
    })()
  }, [enabled])

  useEffect(() => {
    if (!enabled || !garden.data || !statuses.data) return
    const purchases = garden.data
    const gardenStatuses = statuses.data
    let cancelled = false
    void (async () => {
      if (!(await whenCapacitorNative()) || cancelled) return
      await syncCareNotifications(purchases, gardenStatuses)
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, garden.data, statuses.data])

  useEffect(() => {
    if (!enabled || !garden.data || !statuses.data) return
    const purchases = garden.data
    const gardenStatuses = statuses.data

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void notifyOverdueCareOnBackground(purchases, gardenStatuses)
        return
      }
      void cancelOverdueCareNotifications()
    }

    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pagehide", onVisibility)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pagehide", onVisibility)
    }
  }, [enabled, garden.data, statuses.data])

  return null
}
