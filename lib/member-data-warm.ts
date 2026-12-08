"use client"

import {
  loadBoosterOffers,
  loadMemberPlant,
  loadUserPlantMarketState,
  loadWalletState,
} from "@/lib/supabase/data"
import { createMemberResource } from "@/lib/member-resource-cache"

export const MEMBER_TAB_HREFS = [
  "/user/package",
  "/user/wallet",
  "/user/plant",
  "/user/transaction",
  "/user/profile",
] as const

export const walletResource = createMemberResource(
  "wallet",
  loadWalletState,
)

export const plantResource = createMemberResource(
  "member-plant",
  loadMemberPlant,
)

export const plantMarketResource = createMemberResource(
  "plant-market",
  async () => {
    const [state, boosters] = await Promise.all([
      loadUserPlantMarketState(),
      loadBoosterOffers(),
    ])
    return { state, boosters }
  },
)

/** Prefetch the hot member queries into the shared cache. */
export function warmMemberDataCaches() {
  return Promise.allSettled([
    walletResource.refresh(),
    plantResource.refresh(),
    plantMarketResource.refresh(),
  ])
}
