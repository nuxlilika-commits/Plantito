"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  BanknoteArrowDown,
  BanknoteArrowUp,
  EyeOff,
  History,
  Package,
  ReceiptText,
  UserRound,
  Wallet,
} from "lucide-react"

import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel"
import type { PlantSpecies } from "@/lib/mock/plant-species"
import { cn } from "cn"

function MockHeader({
  rightIcon,
}: {
  rightIcon?: "headset" | "history"
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-2">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-slate-950/70 ring-1 ring-slate-700/70">
          <span className="size-3.5 rounded-full bg-gradient-to-br from-cyan-300 to-lime-400" />
        </span>
        <PlantitoBrand size="sm" tone="on-dark" />
      </div>
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-slate-950/70 text-slate-300 ring-1 ring-slate-700/70">
        {rightIcon === "history" ? (
          <History className="size-3.5" aria-hidden />
        ) : (
          <span className="text-[10px] font-semibold text-cyan-300">?</span>
        )}
      </span>
    </div>
  )
}

function MockBottomNav({ active }: { active: "plans" | "wallet" | "plant" }) {
  const items = [
    { key: "plans", label: "Plans", Icon: Package },
    { key: "wallet", label: "Wallet", Icon: Wallet },
    { key: "plant", label: "Plant", featured: true },
    { key: "tx", label: "Tx", Icon: ReceiptText },
    { key: "profile", label: "Profile", Icon: UserRound },
  ] as const

  return (
    <div className="relative mt-auto border-t border-slate-700/50 bg-slate-950/90 px-1 pt-2 pb-1">
      <div className="grid grid-cols-5 items-end gap-0.5">
        {items.map((item) => {
          const isActive = item.key === active
          if (!("Icon" in item)) {
            return (
              <div
                key={item.key}
                className="relative flex justify-center pb-0.5"
              >
                <span className="-mt-5 flex size-11 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-lime-400 text-[10px] font-bold text-slate-950 shadow-[0_8px_20px_rgba(34,211,238,0.28)] ring-4 ring-slate-950">
                  P
                </span>
              </div>
            )
          }

          const Icon = item.Icon
          return (
            <div
              key={item.key}
              className="flex flex-col items-center gap-0.5 pb-0.5"
            >
              <Icon
                className={`size-4 ${isActive ? "text-lime-300" : "text-slate-500"}`}
                aria-hidden
              />
              <span
                className={`text-[9px] font-medium ${isActive ? "text-lime-300" : "text-slate-500"}`}
              >
                {item.label}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Physical phone chassis with the app UI inset on the screen. */
function MobileMock({
  label,
  activeNav,
  active = true,
  children,
}: {
  label: string
  activeNav: "plans" | "wallet" | "plant"
  active?: boolean
  children: ReactNode
}) {
  return (
    <figure
      className={cn(
        "mx-auto w-full max-w-[18rem]",
        active ? "opacity-100" : "opacity-50",
      )}
    >
      <div className="relative mx-auto w-[min(100%,17rem)]">
        <div className="relative rounded-[2.6rem] bg-neutral-950 p-[0.62rem] shadow-xl ring-1 ring-black/40">
          <span
            aria-hidden
            className="absolute top-[7.5rem] -left-[2px] h-8 w-[3px] rounded-l-sm bg-neutral-700"
          />
          <span
            aria-hidden
            className="absolute top-[10.25rem] -left-[2px] h-14 w-[3px] rounded-l-sm bg-neutral-700"
          />
          <span
            aria-hidden
            className="absolute top-[9.5rem] -right-[2px] h-20 w-[3px] rounded-r-sm bg-neutral-700"
          />

          <div className="relative overflow-hidden rounded-[2.05rem] bg-black ring-1 ring-white/10">
            <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center pt-2.5">
              <div className="relative h-[1.45rem] w-[5.4rem] rounded-full bg-neutral-950 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
                <span className="absolute top-1/2 right-2 size-2 -translate-y-1/2 rounded-full bg-neutral-800 ring-1 ring-neutral-700" />
              </div>
            </div>

            <div
              data-theme="sage-garden"
              className="relative flex h-[33.5rem] flex-col overflow-hidden bg-slate-900 text-slate-100 contain-paint"
            >
              <div className="h-7 shrink-0" aria-hidden />
              {children}
              <MockBottomNav active={activeNav} />
              <div className="flex shrink-0 justify-center bg-slate-950/90 pt-1 pb-2">
                <span
                  aria-hidden
                  className="h-1 w-24 rounded-full bg-neutral-950/80"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm font-medium text-[#dfe8d8]/85">
        {label}
      </figcaption>
    </figure>
  )
}

function PlansScreen({ plant }: { plant: PlantSpecies }) {
  return (
    <>
      <MockHeader />
      <div className="min-h-0 flex-1 space-y-3 overflow-hidden px-3 pb-2">
        <div className="overflow-hidden rounded-[1.25rem] bg-slate-800 ring-1 ring-slate-700/80">
          <div className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900/40 to-slate-800 px-3 pt-4 pb-2">
            <p
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-[58%] text-center text-[2.4rem] leading-none font-black tracking-[-0.04em] text-slate-100/[0.08] uppercase"
            >
              {plant.name}
            </p>
            <span className="absolute top-2.5 right-2.5 z-10 inline-flex items-center rounded-full bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold text-lime-300 ring-1 ring-lime-400/30">
              +••%
            </span>
            <div className="relative z-[1] mx-auto flex h-32 items-end justify-center">
              <PlantMatureImage
                species={plant}
                className="h-full w-auto max-w-full drop-shadow-[0_14px_24px_rgba(31,44,28,0.28)]"
                sizes="150px"
              />
            </div>
          </div>
          <div className="space-y-2.5 px-3 pt-2.5 pb-3">
            <p className="text-[12px] leading-relaxed text-slate-300">
              <span className="font-semibold tabular-nums text-slate-50">
                ₱••••
              </span>
              {" will become "}
              <span className="font-semibold tabular-nums text-lime-400">
                ₱••••
              </span>
              {" in "}
              <span className="font-semibold tabular-nums text-cyan-300">
                ••h
              </span>
            </p>
            <div className="flex h-9 items-center justify-center rounded-xl bg-lime-400 text-[12px] font-semibold text-slate-950">
              Invest
            </div>
          </div>
        </div>
        <div className="overflow-hidden rounded-[1.25rem] bg-slate-800/70 opacity-70 ring-1 ring-slate-700/60">
          <div className="flex h-14 items-end justify-center bg-slate-950/50 pt-2">
            <PlantMatureImage
              species={plant}
              className="h-12 w-auto opacity-80"
              sizes="70px"
            />
          </div>
          <div className="px-3 py-2">
            <div className="h-2 w-20 rounded bg-slate-700" />
            <div className="mt-2 h-8 rounded-xl bg-slate-700/80" />
          </div>
        </div>
      </div>
    </>
  )
}

function PlantScreen({ plant }: { plant: PlantSpecies }) {
  return (
    <>
      <MockHeader rightIcon="history" />
      <div className="relative mx-3 mb-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.5rem] bg-slate-800">
        <p
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-[12%] z-0 text-center text-[2.5rem] leading-none font-black tracking-[-0.04em] text-slate-100/[0.08] uppercase"
        >
          {plant.name}
        </p>
        <div className="relative z-[1] flex min-h-0 flex-1 items-end justify-center px-2 pt-2">
          <PlantMatureImage
            species={plant}
            className="h-[82%] w-auto max-w-full drop-shadow-[0_18px_32px_rgba(31,44,28,0.28)]"
            sizes="190px"
          />
        </div>
        <div className="relative z-10 space-y-2 px-3 pt-2 pb-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-950/70">
            <div
              className="h-full w-[68%] rounded-full bg-lime-400"
              aria-hidden
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium tracking-[0.12em] text-slate-400 uppercase">
              Growing
            </p>
            <p className="font-mono text-xs tabular-nums text-cyan-300">
              ••:••:••
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

function WalletScreen() {
  return (
    <>
      <MockHeader />
      <div className="min-h-0 flex-1 space-y-3 overflow-hidden px-3 pb-2">
        <section className="relative overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-cyan-400 via-teal-400 to-lime-400 px-3 py-7 text-slate-950">
          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
            <p className="text-[11px] font-medium text-slate-950/70">Credits</p>
            <EyeOff className="size-3.5 text-slate-950/70" aria-hidden />
          </div>
          <div className="relative z-10 flex min-h-[4rem] items-center justify-center">
            <p className="text-5xl leading-none font-semibold tracking-tight text-slate-950">
              ••••••
            </p>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center justify-center gap-1.5 rounded-2xl bg-slate-800/70 px-2 py-3 text-[11px] font-medium text-slate-100 ring-1 ring-slate-700/60">
            <BanknoteArrowDown className="size-4 text-lime-300" aria-hidden />
            Deposit
          </div>
          <div className="flex items-center justify-center gap-1.5 rounded-2xl bg-slate-800/70 px-2 py-3 text-[11px] font-medium text-slate-100 ring-1 ring-slate-700/60">
            <BanknoteArrowUp className="size-4 text-lime-300" aria-hidden />
            Withdraw
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-800/55 px-3 py-3 ring-1 ring-slate-700/55">
          <div>
            <p className="text-[10px] font-medium tracking-[0.14em] text-slate-500 uppercase">
              Earnings
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Claimed from harvests
            </p>
          </div>
          <p className="text-sm font-semibold tabular-nums text-lime-300">
            ₱••••
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-100">Transactions</p>
            <span className="rounded-full bg-slate-950 px-2 py-0.5 text-[10px] text-slate-400 ring-1 ring-slate-800">
              see all
            </span>
          </div>
          <div className="rounded-2xl bg-slate-800/50 px-3 py-4 text-center ring-1 ring-slate-700/60">
            <p className="text-xs font-medium text-slate-200">
              No amounts shown here
            </p>
            <p className="mt-1 text-[10px] text-slate-500">
              Sign in to view your wallet activity.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

const SLIDE_META = [
  { id: "plans", label: "Plans", activeNav: "plans" as const },
  { id: "plant", label: "Plant", activeNav: "plant" as const },
  { id: "wallet", label: "Wallet", activeNav: "wallet" as const },
] as const

function SlideScreen({
  id,
  plant,
}: {
  id: (typeof SLIDE_META)[number]["id"]
  plant: PlantSpecies
}) {
  if (id === "plans") return <PlansScreen plant={plant} />
  if (id === "plant") return <PlantScreen plant={plant} />
  return <WalletScreen />
}

export function LandingProductDemo({ plant }: { plant: PlantSpecies | null }) {
  const featured =
    plant ??
    ({
      id: 0,
      name: "Plantito",
      description: "",
      skin: "Monstera",
      unlockLevel: 0,
      imageUrl: null,
      sortOrder: 0,
    } satisfies PlantSpecies)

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

  return (
    <div className="relative">
      <Carousel
        opts={{
          align: "center",
          loop: false,
          skipSnaps: false,
          duration: 18,
        }}
        setApi={setApi}
        className="w-full"
        aria-label="App screen album"
      >
        <CarouselContent className="-ml-0">
          {SLIDE_META.map((slide, slideIndex) => {
            const nearby = Math.abs(slideIndex - index) <= 1
            return (
              <CarouselItem
                key={slide.id}
                className="basis-[82%] pl-0 sm:basis-[48%] lg:basis-[36%]"
              >
                <div className="flex justify-center px-2 py-1 sm:px-3">
                  <MobileMock
                    label={slide.label}
                    activeNav={slide.activeNav}
                    active={slideIndex === index}
                  >
                    {nearby ? (
                      <SlideScreen id={slide.id} plant={featured} />
                    ) : (
                      <div className="min-h-0 flex-1" aria-hidden />
                    )}
                  </MobileMock>
                </div>
              </CarouselItem>
            )
          })}
        </CarouselContent>
      </Carousel>

      <div
        className="mt-6 flex items-center justify-center gap-2"
        role="tablist"
        aria-label="App screens"
      >
        {SLIDE_META.map((slide, dotIndex) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={dotIndex === index}
            aria-label={`Show ${slide.label} screen`}
            className={cn(
              "h-1.5 rounded-full",
              dotIndex === index
                ? "w-6 bg-[#f4f1ea]"
                : "w-1.5 bg-[#f4f1ea]/30 hover:bg-[#f4f1ea]/55",
            )}
            onClick={() => api?.scrollTo(dotIndex)}
          />
        ))}
      </div>
    </div>
  )
}
