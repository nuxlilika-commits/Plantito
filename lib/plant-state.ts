import { bubbleSizeFromAmount, bubbleSlotForId, type ClaimBubble } from "@/lib/mock/plant"
import type { PlantSpecies } from "@/lib/mock/plant-species"
import type { PlantMarketPurchase } from "@/lib/supabase/data"

export type MemberPlantSnapshot = {
  memberName: string
  level: number
  currentSpeciesId: string | null
  serverTime: string
  completedGrowth: Record<string, number>
  purchases: (PlantMarketPurchase & { plantLevel: number; status: "growing" | "harvestable" })[]
}

export function getMemberPlantView(snapshot: MemberPlantSnapshot, species: PlantSpecies[], now: number) {
  const level = Math.max(1, snapshot.level)
  const currentSpecies = species.find(plant => String(plant.id) === snapshot.currentSpeciesId)
    ?? species[0]
  const matureGrowth = { ...snapshot.completedGrowth }
  let progress = matureGrowth[level] ?? 0
  const activeSessions: { purchase: PlantMarketPurchase; remainingMs: number; progress: number }[] = []
  const bubbles: ClaimBubble[] = []
  const usedSlots = new Set<number>()

  for (const purchase of snapshot.purchases) {
    const duration = purchase.durationMinutes * 60_000
    const endsAt = Date.parse(purchase.purchasedAt) + duration
    const remainingMs = purchase.status === "harvestable" ? 0 : Math.max(0, endsAt - now)
    const fraction = Math.max(0, 1 - remainingMs / duration)
    if (purchase.plantLevel === level) progress += purchase.growthPercent * fraction
    if (remainingMs > 0) {
      activeSessions.push({ purchase, remainingMs, progress: fraction })
      continue
    }
    matureGrowth[purchase.plantLevel] = (matureGrowth[purchase.plantLevel] ?? 0) + purchase.growthPercent
    if (purchase.claimAmount > 0) {
      const { x, y } = bubbleSlotForId(purchase.id, usedSlots)
      bubbles.push({
        id: purchase.id, purchaseId: purchase.id, label: purchase.packageName,
        amount: purchase.claimAmount, size: bubbleSizeFromAmount(purchase.claimAmount), x, y,
      })
    }
  }

  return {
    species, currentSpecies, level: snapshot.level, progress: Math.min(100, progress),
    memberName: snapshot.memberName, activeSessions, bubbles,
    harvestClaimableCount: bubbles.length,
    harvestClaimableAmount: bubbles.reduce((sum, bubble) => sum + bubble.amount, 0),
  }
}
