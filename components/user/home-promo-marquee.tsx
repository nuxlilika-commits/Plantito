"use client"

import { useState } from "react"
import Link from "next/link"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import type { PlantPackageBoard } from "@/lib/mock/milestone-plans"
import { cn } from "cn"

type HomePromoMarqueeProps = {
  boards: PlantPackageBoard[]
  className?: string
}

/** Horizontally scrollable promo plans with a soft auto-marquee that pauses on touch. */
export function HomePromoMarquee({ boards, className }: HomePromoMarqueeProps) {
  const [paused, setPaused] = useState(false)

  if (boards.length === 0) return null

  const loop = boards.length === 1 ? boards : [...boards, ...boards]

  return (
    <section aria-label="Promos" className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-base font-semibold text-slate-100">Promos</h2>
        <Link
          href="/user/package"
          className="rounded-full bg-slate-950 px-3 py-1 text-xs font-medium text-slate-300 ring-1 ring-slate-800/80 transition-colors hover:bg-slate-900 hover:text-slate-100"
        >
          see all
        </Link>
      </div>

      <div
        className="home-promo-marquee relative -mx-4 overflow-hidden"
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        <style>{`
          @keyframes home-promo-marquee {
            from { transform: translate3d(0, 0, 0); }
            to { transform: translate3d(-50%, 0, 0); }
          }
          .home-promo-marquee-track {
            width: max-content;
            animation: home-promo-marquee 36s linear infinite;
          }
          .home-promo-marquee-track[data-paused="true"] {
            animation-play-state: paused;
          }
          @media (prefers-reduced-motion: reduce) {
            .home-promo-marquee-track { animation: none !important; }
          }
        `}</style>

        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-slate-900 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-slate-900 to-transparent"
        />

        <div
          className="overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={() => setPaused(true)}
        >
          <ul
            className="home-promo-marquee-track flex items-stretch gap-3 px-4 py-1"
            data-paused={paused || boards.length < 2 ? "true" : "false"}
          >
            {loop.map((board, index) => {
              const pkg = board.pkg
              if (!pkg) return null
              const promo = pkg.notes.trim()
              return (
                <li
                  key={`${pkg.id}-${index}`}
                  aria-hidden={index >= boards.length}
                  className="w-[10.5rem] shrink-0"
                >
                  <Link
                    href="/user/package"
                    aria-label={`${pkg.name}, ${promo}, +${pkg.earningsPercent}%`}
                    className="relative flex h-full flex-col overflow-hidden rounded-2xl bg-slate-800/80 transition-colors hover:bg-slate-800"
                    tabIndex={index >= boards.length ? -1 : undefined}
                  >
                    <div className="relative flex h-[7.25rem] items-end justify-center overflow-hidden px-2 pt-2 pb-1">
                      <PlantMatureImage
                        species={board.species}
                        className="relative z-0 h-full w-auto max-w-full drop-shadow-[0_10px_18px_rgba(31,44,28,0.28)]"
                        loading={index < 4 ? "eager" : "lazy"}
                        sizes="140px"
                      />
                      <div
                        aria-hidden
                        className="absolute inset-0 z-10 bg-black/55"
                      />
                      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 px-2.5 text-center">
                        <span className="max-w-full truncate text-[10px] font-semibold tracking-[0.18em] text-amber-50 uppercase">
                          {promo}
                        </span>
                        <span className="font-brand text-[1.65rem] leading-none font-bold tabular-nums tracking-[-0.04em] text-lime-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                          +{pkg.earningsPercent}%
                        </span>
                      </div>
                    </div>
                    <p className="truncate px-2.5 pt-2 pb-2.5 text-center font-brand text-[13px] font-semibold tracking-tight text-slate-50 uppercase">
                      {pkg.name}
                    </p>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
