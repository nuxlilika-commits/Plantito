"use client"

import {
  loadBoosterOffers,
  loadGardenPurchases,
  loadGardenStatuses,
  loadMemberPlant,
  loadReferralSummary,
  loadUserPlantMarketState,
  loadWalletState,
} from "@/lib/supabase/data"
import { createMemberResource } from "@/lib/member-resource-cache"

export const MEMBER_TAB_HREFS = [
  "/user/package",
  "/user/wallet",
  "/user/plant",
  "/user/transaction",
  "/user/home",
] as const

export const walletResource = createMemberResource(
  "wallet",
  loadWalletState,
)

export const plantResource = createMemberResource(
  "member-plant",
  loadMemberPlant,
)

export const gardenResource = createMemberResource(
  "member-garden",
  loadGardenPurchases,
)

export const gardenStatusResource = createMemberResource(
  "member-garden-status",
  loadGardenStatuses,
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

export const referralSummaryResource = createMemberResource(
  "referral-summary",
  loadReferralSummary,
)

/** Prefetch the hot member queries into the shared cache. */
export function warmMemberDataCaches() {
  return Promise.allSettled([
    walletResource.refresh(),
    plantResource.refresh(),
    plantMarketResource.refresh(),
    gardenResource.refresh(),
    gardenStatusResource.refresh(),
    referralSummaryResource.refresh(),
  ])
}
