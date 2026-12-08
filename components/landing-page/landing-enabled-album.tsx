import { Fraunces } from "next/font/google"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import type { PlantSpecies } from "@/lib/mock/plant-species"

const display = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
})

export function LandingEnabledAlbum({ plants }: { plants: PlantSpecies[] }) {
  if (plants.length === 0) return null

  return (
    <section
      id="plans"
      className="scroll-mt-24 px-4 py-14 sm:px-8 sm:py-20"
      aria-label="Available plans"
    >
      <div className="mx-auto max-w-6xl">
        <h2
          className={`text-center text-balance text-[1.85rem] font-semibold tracking-tight text-[#1c2418] sm:text-4xl ${display.className}`}
        >
          Plans
        </h2>

        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plants.map((plant, index) => (
            <li
              key={plant.id}
              className="group relative overflow-hidden rounded-[1.5rem] bg-[linear-gradient(165deg,#e7efdf_0%,#ebe3d2_100%)] p-5 shadow-[0_18px_40px_rgba(28,36,24,0.06)] ring-1 ring-neutral-950/6 transition-transform duration-300 hover:-translate-y-1"
            >
              <div
                aria-hidden
                className="absolute -top-8 -right-6 size-28 rounded-full bg-[radial-gradient(circle,rgba(95,122,79,0.2),transparent_70%)] transition-transform duration-500 group-hover:scale-125"
              />
              <div className="relative flex h-40 items-end justify-center sm:h-48">
                <PlantMatureImage
                  species={plant}
                  sizes="(min-width: 1024px) 20vw, 40vw"
                  className="max-h-full w-auto drop-shadow-[0_18px_28px_rgba(28,36,24,0.16)] transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="relative mt-4 flex items-center justify-between gap-3">
                <p className="text-lg font-semibold tracking-tight text-[#1c2418]">
                  {plant.name}
                </p>
                <span className="font-mono text-[11px] tracking-[0.16em] text-[#5f7a4f]">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
