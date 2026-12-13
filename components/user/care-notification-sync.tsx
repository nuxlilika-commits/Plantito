"use client"

import { useEffect } from "react"

import { useSharedResource } from "@/hooks/use-shared-resource"
import {
  cancelOverdueCareNotifications,
  notifyOverdueCareOnBackground,
  syncCareNotifications,
} from "@/lib/care-notifications"
import {
  gardenResource,
  gardenStatusResource,
} from "@/lib/member-data-warm"

/** Keeps native care reminders scheduled while the member app is open. */
export function CareNotificationSync({ enabled }: { enabled: boolean }) {
  const garden = useSharedResource(gardenResource, enabled)
  const statuses = useSharedResource(gardenStatusResource, enabled)

  useEffect(() => {
    if (!enabled || !garden.data || !statuses.data) return
    void syncCareNotifications(garden.data, statuses.data)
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
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [enabled, garden.data, statuses.data])

  return null
}
