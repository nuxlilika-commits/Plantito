import { cacheLife, cacheTag } from "next/cache"

import type { PlantSpecies } from "@/lib/mock/plant-species"

type PlantSpeciesRow = {
  id: number | string
  name: string
  description: string | null
  skin: PlantSpecies["skin"]
  unlock_level: number | null
  image_url: string | null
  sort_order: number | null
}

function mapPlantRows(data: PlantSpeciesRow[] | null): PlantSpecies[] {
  return (data ?? []).map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    description: String(row.description ?? ""),
    skin: row.skin,
    unlockLevel: Number(row.unlock_level ?? 0),
    imageUrl: row.image_url ? String(row.image_url) : null,
    sortOrder: Number(row.sort_order ?? 0),
  })) as PlantSpecies[]
}

function getPublicSupabaseConfig() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim()
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) {
    throw new Error("Supabase is not configured for the landing page.")
  }
  return { url, key }
}

/** Public catalog: enabled (toggled-on) plant species only. Cached for SSR. */
export async function loadEnabledLandingPlants(): Promise<PlantSpecies[]> {
  "use cache"
  cacheLife("minutes")
  cacheTag("landing-plants")

  const { url, key } = getPublicSupabaseConfig()
  const endpoint = new URL("/rest/v1/plant_species", url)
  endpoint.searchParams.set(
    "select",
    "id,name,description,skin,unlock_level,sort_order,image_url",
  )
  endpoint.searchParams.set("enabled", "eq.true")
  endpoint.searchParams.set("order", "sort_order.asc")

  const response = await fetch(endpoint, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
    },
  })

  if (!response.ok) {
    throw new Error(`Unable to load enabled plants (${response.status}).`)
  }

  const data = (await response.json()) as PlantSpeciesRow[]
  return mapPlantRows(data)
}
