import { toast } from "sonner"

import { cancelHarvestNotification } from "@/lib/harvest-notifications"
import {
  gardenResource,
  gardenStatusResource,
  plantMarketResource,
  plantResource,
} from "@/lib/member-data-warm"
import {
  resolveDeadPlants,
  type DeadPlantNotice,
} from "@/lib/supabase/data"

const toastedDeathIds = new Set<string>()
let resolveDeathErrorShown = false

async function refreshMemberCachesAfterDeath() {
  await Promise.allSettled([
    gardenResource.refresh({ force: true }),
    gardenStatusResource.refresh({ force: true }),
    plantResource.refresh({ force: true }),
    plantMarketResource.refresh({ force: true }),
  ])
}

async function applyDeadPlantNotices(dead: DeadPlantNotice[]) {
  if (dead.length === 0) return

  let sawNew = false
  for (const plant of dead) {
    if (toastedDeathIds.has(plant.purchaseId)) continue
    toastedDeathIds.add(plant.purchaseId)
    sawNew = true
    void cancelHarvestNotification(plant.purchaseId)
    toast.error(`"${plant.packageName}" died`, {
      description:
        "Care was missed too long. Buy it again from Packages to restart.",
    })
  }

  if (sawNew) {
    await refreshMemberCachesAfterDeath()
  }
}

/** Server-side death resolution for neglected care; refreshes garden when plants die. */
export async function syncDeadPlantsFromServer(): Promise<void> {
  try {
    const dead = await resolveDeadPlants()
    await applyDeadPlantNotices(dead)
  } catch (error) {
    if (!resolveDeathErrorShown) {
      resolveDeathErrorShown = true
      toast.error("Could not check plant health", {
        description:
          error instanceof Error ? error.message : "Please try again soon.",
      })
    }
  }
}