"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { useSharedResource } from "@/hooks/use-shared-resource"
import { whenCapacitorNative } from "@/lib/capacitor"
import { syncHarvestNotifications } from "@/lib/harvest-notifications"
import { plantResource } from "@/lib/member-data-warm"
import { getMemberPlantView } from "@/lib/plant-state"

type PlantContextValue = {
  plant: ReturnType<typeof getMemberPlantView> | null
  error: string | null
  refresh: (options?: { sync?: boolean }) => Promise<void>
}

const PlantContext = createContext<PlantContextValue>({
  plant: null,
  error: null,
  refresh: () => Promise.resolve(),
})

export function MemberPlantProvider({
  children,
  enabled,
}: {
  children: ReactNode
  enabled: boolean
}) {
  const { data, error, refresh } = useSharedResource(plantResource, enabled)
  const [tick, setTick] = useState(0)
  const plant = useMemo(() => {
    if (!data) return null
    const elapsed = Math.max(0, tick - data.receivedAt)
    return getMemberPlantView(
      data.snapshot,
      data.species,
      Date.parse(data.snapshot.serverTime) + elapsed,
    )
  }, [data, tick])
  const running = Boolean(plant?.activeSessions.length)
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setTick(performance.now()), 500)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    if (!enabled || !data) return
    let cancelled = false
    const growing = data.snapshot.purchases.filter(
      (purchase) => purchase.status === "growing",
    )
    void (async () => {
      if (!(await whenCapacitorNative()) || cancelled) return
      await syncHarvestNotifications(growing)
    })()
    return () => {
      cancelled = true
    }
  }, [data, enabled])

  const value = useMemo(
    () => ({
      plant,
      error,
      refresh: async (options?: { sync?: boolean }) => {
        await refresh({ force: Boolean(options?.sync) })
      },
    }),
    [plant, error, refresh],
  )
  return <PlantContext.Provider value={value}>{children}</PlantContext.Provider>
}

export function useMemberPlant() {
  return useContext(PlantContext)
}
