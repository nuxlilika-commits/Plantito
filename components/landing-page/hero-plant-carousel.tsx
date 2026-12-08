"use client"

import { useEffect, useState } from "react"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel"
import type { PlantSpecies } from "@/lib/mock/plant-species"
import { cn } from "cn"

export function HeroPlantCarousel({
  plants,
  className,
}: {
  plants: PlantSpecies[]
  className?: string
}) {
  const [api, setApi] = useState<CarouselApi>()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (!api) return
    const onSelect = () => setIndex(api.selectedScrollSnap())
    onSelect()
    api.on("select", onSelect)
    api.on("reInit", onSelect)
    return () => {
      api.off("select", onSelect)
      api.off("reInit", onSelect)
    }
  }, [api])

  if (plants.length === 0) {
    return (
      <div
        aria-hidden
        className={cn(
          "relative min-h-[16rem] w-full sm:min-h-[26rem] lg:min-h-[32rem]",
          className,
        )}
      />
    )
  }

  const current = plants[index] ?? plants[0]

  return (
    <div
      className={cn(
        "relative flex min-h-[16rem] w-full flex-col items-center justify-end sm:min-h-[26rem] lg:min-h-[32rem]",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="absolute bottom-[18%] left-1/2 z-[1] h-24 w-[62%] -translate-x-1/2 rounded-[100%] bg-[radial-gradient(ellipse,rgba(28,36,24,0.18),transparent_70%)] blur-md"
      />

      <Carousel
        opts={{
          align: "center",
          loop: false,
          skipSnaps: false,
          duration: 18,
        }}
        setApi={setApi}
        className="relative z-10 w-full"
        aria-label="Available growth plans"
      >
        <CarouselContent className="-ml-0">
          {plants.map((plant, slideIndex) => {
            const active = slideIndex === index
            const nearby = Math.abs(slideIndex - index) <= 1
            return (
              <CarouselItem
                key={plant.id || plant.name}
                className="basis-full pl-0"
              >
                <div
                  className={cn(
                    "flex h-[min(46vh,20rem)] items-end justify-center px-4 pb-1 sm:h-[min(58vh,32rem)]",
                    active ? "opacity-100" : "opacity-35",
                  )}
                >
                  {nearby ? (
                    <PlantMatureImage
                      species={plant}
                      loading={slideIndex === 0 ? "eager" : "lazy"}
                      sizes="(min-width: 1024px) 40vw, 90vw"
                      className={cn(
                        "max-h-full w-auto max-w-full drop-shadow-[0_30px_45px_rgba(28,36,24,0.2)]",
                        active && "lp-float",
                      )}
                    />
                  ) : (
                    <div aria-hidden className="h-full w-full max-w-md" />
                  )}
                </div>
              </CarouselItem>
            )
          })}
        </CarouselContent>
      </Carousel>

      <div className="relative z-20 mb-7 flex w-full flex-col items-center gap-3 px-4">
        <p
          className={cn(
            "text-center text-lg font-semibold tracking-tight text-[#1c2418] sm:text-xl",
          )}
        >
          {current.name}
        </p>
        {plants.length > 1 ? (
          <div
            className="flex items-center justify-center gap-1.5"
            role="tablist"
            aria-label="Plan slides"
          >
            {plants.map((plant, dotIndex) => (
              <button
                key={plant.id || plant.name}
                type="button"
                role="tab"
                aria-selected={dotIndex === index}
                aria-label={`Show ${plant.name} plan`}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  dotIndex === index
                    ? "w-5 bg-neutral-950"
                    : "w-1.5 bg-neutral-950/25 hover:bg-neutral-950/45",
                )}
                onClick={() => api?.scrollTo(dotIndex)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
