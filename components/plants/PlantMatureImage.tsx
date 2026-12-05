import Image from "next/image"

import type { PlantSpecies } from "@/lib/mock/plant-species"
import { cn } from "cn"

export function PlantMatureImage({
  species,
  className,
  loading = "lazy",
}: {
  species: Pick<PlantSpecies, "name" | "skin">
  className?: string
  loading?: "eager" | "lazy"
}) {
  return (
    <Image
      src={`/plants/mature/${species.skin.toLowerCase()}.png`}
      alt={`${species.name} mature plant`}
      width={256}
      height={256}
      sizes="160px"
      loading={loading}
      className={cn("object-contain", className)}
    />
  )
}
