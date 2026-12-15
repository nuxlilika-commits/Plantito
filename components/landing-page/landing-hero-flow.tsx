"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  BanknoteArrowDown,
  BanknoteArrowUp,
  EyeOff,
  Home,
  ReceiptText,
  Sprout,
  Wallet,
} from "lucide-react"
import { AnimatePresence, motion } from "motion/react"

import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import type { PlantSpecies } from "@/lib/mock/plant-species"
import { cn } from "cn"

type FlowStep = "deposit" | "seeds" | "plant" | "earnings"

const FLOW: {
  id: FlowStep
  label: string
  nav: "home" | "seeds" | "plant" | "wallet" | "history"
}[] = [
  { id: "deposit", label: "Deposit", nav: "wallet" },
  { id: "seeds", label: "Buy Seeds", nav: "seeds" },
  { id: "plant", label: "Grow & claim", nav: "plant" },
  { id: "earnings", label: "Earnings", nav: "wallet" },
]

const MOCK_PERCENTS = [28, 32, 24, 36, 30, 22, 40, 26, 34]

function MockHeader({ title }: { title?: string }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-1.5 pt-0.5">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-950/80">
          <span className="size-3 rounded-full bg-gradient-to-br from-cyan-300 to-lime-400" />
        </span>
        {title ? (
          <p className="truncate text-[11px] font-semibold text-slate-800">
            {title}
          </p>
        ) : (
          <PlantitoBrand size="sm" tone="on-light" />
        )}
      </div>
    </div>
  )
}

function MockBottomNav({
  active,
}: {
  active: "home" | "seeds" | "plant" | "wallet" | "history"
}) {
  const items = [
    { key: "home" as const, label: "Home", Icon: Home },
    { key: "seeds" as const, label: "Buy Seeds", Icon: Sprout },
    { key: "plant" as const, label: "My Plant", featured: true },
    { key: "wallet" as const, label: "Wallet", Icon: Wallet },
    { key: "history" as const, label: "History", Icon: ReceiptText },
  ]

  return (
    <div className="relative shrink-0 border-t border-[#d1d5db] bg-[#f4f7f0] px-1 pt-1.5 pb-1">
      <div className="grid grid-cols-5 items-end gap-0.5">
        {items.map((item) => {
          if ("featured" in item && item.featured) {
            const isActive = active === "plant"
            return (
              <div
                key={item.key}
                className="relative flex justify-center pb-0.5"
              >
                <span
                  className={cn(
                    "-mt-4 flex size-9 items-center justify-center rounded-full text-[9px] font-bold shadow-[0_6px_14px_rgba(163,230,53,0.35)] ring-4 ring-[#f4f7f0]",
                    isActive
                      ? "bg-lime-400 text-slate-950"
                      : "bg-slate-800 text-lime-300",
                  )}
                >
                  <Sprout className="size-4" aria-hidden strokeWidth={2.5} />
                </span>
              </div>
            )
          }

          const Icon = item.Icon!
          const isActive = active === item.key
          return (
            <div
              key={item.key}
              className="flex flex-col items-center gap-0.5 pb-0.5"
            >
              <Icon
                className={cn(
                  "size-3.5",
                  isActive ? "text-lime-700" : "text-slate-400",
                )}
                aria-hidden
              />
              <span
                className={cn(
                  "max-w-full truncate px-0.5 text-[8px] font-medium",
                  isActive ? "text-lime-700" : "text-slate-400",
                )}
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

function PhoneShell({
  activeNav,
  children,
  className,
}: {
  activeNav: "home" | "seeds" | "plant" | "wallet" | "history"
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "relative z-[2] mx-auto w-full max-w-[17rem] max-md:max-w-[19.5rem]",
        className,
      )}
    >
      <div className="relative rounded-[2.4rem] bg-neutral-950 p-[0.55rem] shadow-[0_28px_60px_rgba(0,0,0,0.55)] ring-1 ring-white/15">
        <span
          aria-hidden
          className="absolute top-[6.5rem] -left-[2px] h-7 w-[3px] rounded-l-sm bg-neutral-700"
        />
        <span
          aria-hidden
          className="absolute top-[9rem] -left-[2px] h-12 w-[3px] rounded-l-sm bg-neutral-700"
        />
        <span
          aria-hidden
          className="absolute top-[8.25rem] -right-[2px] h-16 w-[3px] rounded-r-sm bg-neutral-700"
        />

        <div className="relative overflow-hidden rounded-[1.9rem] bg-black ring-1 ring-white/10">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex justify-center pt-2">
            <div className="relative h-[1.25rem] w-[4.75rem] rounded-full bg-neutral-950 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
              <span className="absolute top-1/2 right-2 size-1.5 -translate-y-1/2 rounded-full bg-neutral-800 ring-1 ring-neutral-700" />
            </div>
          </div>

          <div className="relative flex h-[30rem] flex-col overflow-hidden bg-[#f4f7f0] text-slate-900">
            <div className="h-6 shrink-0" aria-hidden />
            {children}
            <MockBottomNav active={activeNav} />
            <div className="flex shrink-0 justify-center bg-[#f4f7f0] pt-0.5 pb-1.5">
              <span
                aria-hidden
                className="h-1 w-20 rounded-full bg-neutral-950/70"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function DepositScreen() {
  return (
    <>
      <MockHeader />
      <div className="min-h-0 flex-1 space-y-2.5 overflow-hidden px-2.5 pb-2">
        <section className="relative overflow-hidden bg-gradient-to-br from-cyan-400 via-teal-400 to-lime-400 px-3 py-6 text-slate-950">
          <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
            <p className="text-[10px] font-medium text-slate-950/70">Credits</p>
            <EyeOff className="size-3 text-slate-950/70" aria-hidden />
          </div>
          <div className="relative z-10 flex min-h-[3.25rem] items-center justify-center">
            <p className="text-4xl leading-none font-semibold tracking-tight">
              ₱3,240
            </p>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-1.5">
          <div className="flex items-center justify-center gap-1 bg-white px-2 py-2.5 text-[10px] font-semibold text-slate-800 shadow-sm">
            <BanknoteArrowDown className="size-3.5 text-lime-700" aria-hidden />
            Deposit
          </div>
          <div className="flex items-center justify-center gap-1 bg-white px-2 py-2.5 text-[10px] font-semibold text-slate-800 shadow-sm">
            <BanknoteArrowUp className="size-3.5 text-slate-500" aria-hidden />
            Withdraw
          </div>
        </div>

        <div className="space-y-1.5 bg-white px-3 py-3 shadow-sm">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-lime-700 uppercase">
            Add funds
          </p>
          <p className="text-lg font-bold tabular-nums text-slate-950">₱500</p>
          <div className="h-8 bg-lime-400 text-center text-[11px] font-semibold leading-8 text-slate-950">
            Continue to pay
          </div>
        </div>
      </div>
    </>
  )
}

function SeedsScreen({ plants }: { plants: PlantSpecies[] }) {
  const cells = plants.slice(0, 9)
  return (
    <>
      <MockHeader />
      <div className="min-h-0 flex-1 space-y-2 overflow-hidden px-2.5 pb-2">
        <div className="px-0.5">
          <p className="font-brand text-[1.05rem] font-bold leading-none tracking-tight text-slate-950">
            Buy <span className="text-lime-700">Seeds</span>
          </p>
          <p className="mt-1 text-[9px] leading-snug text-slate-500">
            Invest once · claim when ready
          </p>
        </div>
        <ul className="grid grid-cols-3 grid-rows-3 gap-1">
          {cells.map((plant, index) => (
            <li
              key={plant.id}
              className="overflow-hidden bg-white shadow-[0_3px_10px_rgba(31,44,28,0.08)]"
            >
              <div className="relative flex h-[3.6rem] items-end justify-center overflow-hidden bg-[#dce8d0] px-0.5 pt-0.5">
                <PlantMatureImage
                  species={plant}
                  sizes="64px"
                  className="h-[94%] w-auto max-w-full"
                />
                <span className="absolute top-0.5 right-0.5 rounded bg-slate-950/75 px-0.5 text-[7px] font-semibold tabular-nums text-lime-300">
                  +{MOCK_PERCENTS[index % MOCK_PERCENTS.length]}%
                </span>
              </div>
              <p className="truncate px-0.5 py-0.5 text-center text-[8px] font-semibold text-slate-900">
                {plant.name}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

function PlantScreen({ plant }: { plant: PlantSpecies | null }) {
  return (
    <>
      <MockHeader title="My Plant" />
      <div className="relative mx-2.5 mb-2 flex min-h-0 flex-1 flex-col overflow-visible bg-white shadow-sm">
        <p
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-[8%] z-0 text-center text-[1.75rem] leading-none font-black tracking-[-0.04em] text-slate-950/[0.06] uppercase"
        >
          {plant?.name ?? "Plantito"}
        </p>
        <div className="relative z-[1] flex min-h-0 flex-1 flex-col items-center justify-end px-2 pt-3 pb-1">
          {plant ? (
            <div className="relative flex h-full max-h-full w-full items-end justify-center">
              <PlantMatureImage
                species={plant}
                className="h-[92%] w-auto max-w-full translate-y-1 object-contain object-bottom drop-shadow-[0_12px_20px_rgba(31,44,28,0.22)]"
                sizes="160px"
              />
            </div>
          ) : (
            <div className="mb-6 size-24 rounded-full bg-[#dce8d0]" />
          )}
        </div>
        <div className="relative z-10 space-y-1.5 bg-white px-3 pt-1.5 pb-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full w-[72%] rounded-full bg-lime-400" aria-hidden />
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-medium tracking-[0.12em] text-slate-500 uppercase">
              Growing
            </p>
            <p className="font-mono text-[11px] tabular-nums text-cyan-700">
              02:14:36
            </p>
          </div>
          <div className="h-8 bg-lime-400 text-center text-[11px] font-semibold leading-8 text-slate-950">
            Claim ₱620 when ready
          </div>
        </div>
      </div>
    </>
  )
}

function EarningsScreen() {
  return (
    <>
      <MockHeader title="My Wallet" />
      <div className="min-h-0 flex-1 space-y-2.5 overflow-hidden px-2.5 pb-2">
        <div className="grid grid-cols-2 bg-white shadow-sm">
          <div className="px-3 py-3">
            <p className="text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
              Credits
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-950">
              ₱2,640
            </p>
          </div>
          <div className="border-l border-[#d1d5db] px-3 py-3">
            <p className="text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
              Earnings
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-lime-700">
              ₱1,220
            </p>
          </div>
        </div>

        <div className="bg-white px-3 py-3 shadow-sm">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
            Ready to withdraw
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-950">
            ₱1,220
          </p>
          <div className="mt-2.5 h-8 bg-lime-400 text-center text-[11px] font-semibold leading-8 text-slate-950">
            Withdraw earnings
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="px-0.5 text-[10px] font-semibold text-slate-700">
            Recent harvests
          </p>
          {["Peace Lily", "Monstera", "Snake Plant"].map((name, i) => (
            <div
              key={name}
              className="flex items-center justify-between bg-white px-2.5 py-2 shadow-sm"
            >
              <span className="text-[10px] font-medium text-slate-800">
                {name}
              </span>
              <span className="text-[10px] font-semibold tabular-nums text-lime-700">
                +₱{[180, 420, 220][i]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function FlowScreen({
  step,
  plants,
  featured,
}: {
  step: FlowStep
  plants: PlantSpecies[]
  featured: PlantSpecies | null
}) {
  if (step === "deposit") return <DepositScreen />
  if (step === "seeds") return <SeedsScreen plants={plants} />
  if (step === "plant") return <PlantScreen plant={featured} />
  return <EarningsScreen />
}

export function LandingHeroFlow({
  plants,
  className,
  backdrop = false,
}: {
  plants: PlantSpecies[]
  className?: string
  /** Mobile: atmospheric layer behind copy. Desktop: side panel. */
  backdrop?: boolean
}) {
  const [index, setIndex] = useState(0)
  const step = FLOW[index] ?? FLOW[0]
  const featured = plants[2] ?? plants[0] ?? null

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % FLOW.length)
    }, 3400)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center",
        backdrop
          ? "pointer-events-none absolute inset-0 z-0 flex items-center justify-center md:pointer-events-auto md:relative md:z-[2] md:min-h-[28rem] lg:min-h-[30rem]"
          : "relative",
        className,
      )}
      aria-label="Plantito app flow preview"
    >
      <div
        className={cn(
          "relative flex w-full flex-col items-center justify-center",
          backdrop && "max-md:translate-y-2 md:translate-y-0",
        )}
      >
        <PhoneShell activeNav={step.nav}>
          <AnimatePresence mode="wait">
            <motion.div
              key={step.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex min-h-0 flex-1 flex-col"
            >
              <FlowScreen
                step={step.id}
                plants={plants}
                featured={featured}
              />
            </motion.div>
          </AnimatePresence>
        </PhoneShell>

        <div
          className={cn(
            "relative z-10 mt-4 flex flex-col items-center gap-2.5",
            backdrop && "hidden md:flex",
          )}
        >
          <p className="text-center text-sm font-semibold tracking-tight text-slate-100">
            {step.label}
          </p>
          <div
            className="flex items-center justify-center gap-1"
            role="tablist"
            aria-label="App flow steps"
          >
            {FLOW.map((item, dotIndex) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={dotIndex === index}
                aria-label={`Show ${item.label}`}
                className="inline-flex size-8 items-center justify-center"
                onClick={() => setIndex(dotIndex)}
              >
                <span
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    dotIndex === index
                      ? "w-5 bg-lime-400"
                      : "w-1.5 bg-slate-500",
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
