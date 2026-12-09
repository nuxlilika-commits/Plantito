"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel"
import type { PlantPackageBoard } from "@/lib/mock/milestone-plans"
import { cn } from "cn"

type HomePromoCarouselProps = {
  boards: PlantPackageBoard[]
  className?: string
}

export function HomePromoCarousel({
  boards,
  className,
}: HomePromoCarouselProps) {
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

  if (boards.length === 0) return null

  const currentIndex = index % boards.length

  return (
    <section aria-label="Promotions" className={cn("space-y-3", className)}>
      <Carousel
        opts={{ align: "start", loop: boards.length > 1, duration: 20 }}
        setApi={setApi}
        aria-label="Promotional plans"
      >
        <CarouselContent className="-ml-0">
          {boards.map((board, slideIndex) => {
            const pkg = board.pkg
            if (!pkg) return null
            const promo = pkg.notes.trim()

            return (
              <CarouselItem
                key={pkg.id}
                className="basis-full pl-0"
                aria-label={`${slideIndex + 1} of ${boards.length}`}
              >
                <Link
                  href="/user/package"
                  aria-label={`${pkg.name}, ${promo}, +${pkg.earningsPercent}%`}
                  className="group relative flex min-h-[13.5rem] overflow-hidden rounded-2xl bg-gradient-to-br from-[#334b2b] via-[#172115] to-[#0d140c] transition-[filter] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400"
                >
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_45%,rgba(163,230,53,0.18),transparent_58%)]"
                  />
                  <PlantMatureImage
                    species={board.species}
                    className="absolute right-2 bottom-0 z-0 h-[92%] w-auto max-w-[57%] drop-shadow-[0_12px_22px_rgba(0,0,0,0.35)]"
                    loading={slideIndex === currentIndex ? "eager" : "lazy"}
                    sizes="(max-width: 430px) 55vw, 240px"
                  />
                  <div
                    aria-hidden
                    className="absolute inset-0 z-10 bg-gradient-to-r from-[#10170f]/95 via-[#10170f]/75 to-transparent"
                  />
                  <div className="relative z-20 flex w-full flex-col items-start justify-between gap-4 p-4">
                    <div className="max-w-[65%]">
                      <p className="text-[10px] font-semibold tracking-[0.16em] text-[#c7e4a5] uppercase">
                        {promo}
                      </p>
                      <h3 className="mt-1 line-clamp-2 text-lg font-bold leading-tight text-white">
                        {pkg.name}
                      </h3>
                    </div>
                    <div>
                      <p className="font-brand text-3xl leading-none font-bold tabular-nums tracking-tight text-[#c7e4a5]">
                        +{pkg.earningsPercent}%
                      </p>
                      <p className="mt-1 text-xs text-white/75">Earnings</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white underline decoration-white/40 underline-offset-4 group-hover:decoration-white">
                        Explore plan
                        <ChevronRight className="size-3.5" aria-hidden />
                      </span>
                    </div>
                  </div>
                </Link>
              </CarouselItem>
            )
          })}
        </CarouselContent>
      </Carousel>

      {boards.length > 1 ? (
        <div className="flex items-center justify-center gap-1.5 pt-2">
          {boards.map((board, slideIndex) => (
            <button
              key={board.pkg?.id ?? slideIndex}
              type="button"
              aria-label={`Show promotion ${slideIndex + 1}`}
              aria-pressed={slideIndex === currentIndex}
              onClick={() => api?.scrollTo(slideIndex)}
              className={cn(
                "h-1.5 rounded-full transition-[width,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400",
                slideIndex === currentIndex
                  ? "w-5 bg-lime-300"
                  : "w-1.5 bg-slate-500 hover:bg-slate-300",
              )}
            />
          ))}
          <span className="sr-only">
            Promotion {currentIndex + 1} of {boards.length}
          </span>
        </div>
      ) : null}
    </section>
  )
}
