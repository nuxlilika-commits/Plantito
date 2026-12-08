import { Fraunces } from "next/font/google"

import { LandingGlobalMap } from "@/components/landing-page/landing-global-map"

const display = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
})

const REGIONS = [
  "Southeast Asia",
  "East Asia",
  "Middle East",
  "Europe",
  "Americas",
  "Africa & Oceania",
] as const

export function LandingGlobalInvestors() {
  return (
    <section
      id="global"
      className="scroll-mt-24 px-4 py-12 sm:px-8 sm:py-16"
      aria-labelledby="global-investors-heading"
    >
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[1.5rem] sm:rounded-[2rem]">
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(160deg,#1c2418_0%,#2f3d2a_55%,#3d4f36_100%)]"
        />
        <div
          aria-hidden
          className="absolute -top-20 right-10 size-72 rounded-full bg-[radial-gradient(circle,rgba(223,232,216,0.18),transparent_70%)] blur-2xl"
        />

        <div className="relative grid lg:grid-cols-[0.85fr_1.15fr]">
          <div className="flex flex-col justify-center px-5 py-10 sm:px-10 sm:py-14 lg:pl-12 lg:pr-4">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-[#dfe8d8]/70 uppercase">
              Global
            </p>
            <h2
              id="global-investors-heading"
              className={`mt-3 text-balance text-[1.85rem] font-semibold tracking-tight text-[#f4f1ea] sm:text-4xl ${display.className}`}
            >
              Across the globe
            </h2>
            <ul className="mt-8 flex flex-wrap gap-2">
              {REGIONS.map((region) => (
                <li
                  key={region}
                  className="rounded-full bg-white/8 px-3 py-1.5 text-xs font-medium text-[#dfe8d8] ring-1 ring-white/10"
                >
                  {region}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative px-4 pb-6 pt-2 sm:px-6 sm:pb-8 sm:pt-8">
            <div className="overflow-hidden rounded-[1.25rem] ring-1 ring-white/10">
              <LandingGlobalMap />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
