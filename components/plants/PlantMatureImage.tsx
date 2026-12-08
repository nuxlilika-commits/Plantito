import Image from "next/image"

import type { PlantSpecies } from "@/lib/mock/plant-species"
import { cn } from "cn"

function isRemotePlantImage(src: string) {
  return (
    src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("data:image/")
  )
}

export function PlantMatureImage({
  species,
  className,
  loading = "lazy",
  sizes = "160px",
}: {
  species: Pick<PlantSpecies, "name" | "skin" | "imageUrl">
  className?: string
  loading?: "eager" | "lazy"
  sizes?: string
}) {
  const customSrc = species.imageUrl?.trim() || ""
  const src =
    customSrc || `/plants/mature/${species.skin.toLowerCase()}.png`
  const alt = `${species.name} mature plant`

  if (isRemotePlantImage(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- admin/member uploads are remote or data URLs
      <img
        src={src}
        alt={alt}
        loading={loading}
        className={cn("object-contain object-bottom", className)}
      />
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={320}
      height={320}
      sizes={sizes}
      loading={loading}
      className={cn("object-contain object-bottom", className)}
    />
  )
}
