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

    const onHidden = () => {
      void notifyOverdueCareOnBackground(purchases, gardenStatuses)
    }
    const onVisible = () => {
      void cancelOverdueCareNotifications()
    }
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        onHidden()
        return
      }
      onVisible()
    }

    // pagehide must always treat leave as hidden — on some Android WebViews it
    // fires while visibilityState is still "visible", which would cancel the
    // overdue nudge instead of posting it.
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pagehide", onHidden)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pagehide", onHidden)
    }
  }, [enabled, garden.data, statuses.data])

  return null
}
