"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { useMemberQuery } from "@/hooks/use-member-query"
import { getMemberPlantView } from "@/lib/plant-state"
import { loadMemberPlant } from "@/lib/supabase/data"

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
  const { data, error, refresh } = useMemberQuery(loadMemberPlant, enabled)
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
  const value = useMemo(
    () => ({ plant, error, refresh }),
    [plant, error, refresh],
  )
  return <PlantContext.Provider value={value}>{children}</PlantContext.Provider>
}

export function useMemberPlant() {
  return useContext(PlantContext)
}
