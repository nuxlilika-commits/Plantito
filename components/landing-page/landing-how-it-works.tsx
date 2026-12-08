"use client"

import { useState } from "react"
import { Fraunces } from "next/font/google"
import {
  BanknoteArrowDown,
  ChevronDown,
  Package,
  Sprout,
  WalletCards,
} from "lucide-react"

import { cn } from "cn"

const display = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
})

const STEPS = [
  {
    id: "deposit",
    step: "01",
    title: "Deposit",
    icon: BanknoteArrowDown,
    body: "Add funds to your Deposit balance. This is the balance used to start growth plans—not for withdrawals.",
  },
  {
    id: "plan",
    step: "02",
    title: "Start a plan",
    icon: Package,
    body: "Choose an available growth plan and fund it from Deposit. Your plan then runs on a clear timer.",
  },
  {
    id: "claim",
    step: "03",
    title: "Claim harvest",
    icon: Sprout,
    body: "Track progress on Plant. When a harvest unlocks, claim it and the amount moves to Earnings.",
  },
  {
    id: "withdraw",
    step: "04",
    title: "Withdraw",
    icon: WalletCards,
    body: "Request a payout from Earnings only. Deposit stays reserved for funding plans.",
  },
] as const

export function LandingHowItWorks() {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <section
      id="rewards"
      className="scroll-mt-24 px-4 py-8 sm:px-8 sm:py-10"
    >
      <div className="mx-auto max-w-6xl">
        <h2
          className={`text-balance text-[1.5rem] font-semibold tracking-tight text-[#1c2418] sm:text-3xl ${display.className}`}
        >
          How it works
        </h2>

        <ul className="mt-4 overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-950/6">
          {STEPS.map((item) => {
            const Icon = item.icon
            const open = openId === item.id
            return (
              <li
                key={item.id}
                className="border-b border-neutral-950/8 last:border-b-0"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left sm:px-4"
                  onClick={() =>
                    setOpenId((current) =>
                      current === item.id ? null : item.id,
                    )
                  }
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#e7efdf] text-[#5f7a4f]">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-[10px] tracking-[0.16em] text-[#5f7a4f]">
                      {item.step}
                    </span>
                    <span className="block text-sm font-semibold tracking-tight text-[#1c2418] sm:text-[0.95rem]">
                      {item.title}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 text-neutral-500",
                      open && "rotate-180",
                    )}
                  />
                </button>
                {open ? (
                  <p className="px-3.5 pb-3.5 text-sm leading-6 text-neutral-600 sm:px-4 sm:pl-[3.75rem]">
                    {item.body}
                  </p>
                ) : null}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
