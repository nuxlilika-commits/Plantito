"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { useMemberQuery } from "@/hooks/use-member-query"
import { getMemberPlantView } from "@/lib/plant-state"
import { loadMemberPlant } from "@/lib/supabase/data"

type PlantContextValue = { plant: ReturnType<typeof getMemberPlantView> | null; error: string | null }
const PlantContext = createContext<PlantContextValue>({ plant: null, error: null })

export function MemberPlantProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const { data, error } = useMemberQuery(loadMemberPlant, enabled)
  const [tick, setTick] = useState(0)
  const plant = useMemo(() => {
    if (!data) return null
    const elapsed = Math.max(0, tick - data.receivedAt)
    return getMemberPlantView(data.snapshot, data.species, Date.parse(data.snapshot.serverTime) + elapsed)
  }, [data, tick])
  const running = Boolean(plant?.activeSessions.length)
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setTick(performance.now()), 500)
    return () => window.clearInterval(timer)
  }, [running])
  return <PlantContext.Provider value={{ plant, error }}>{children}</PlantContext.Provider>
}

export function useMemberPlant() {
  return useContext(PlantContext)
}
