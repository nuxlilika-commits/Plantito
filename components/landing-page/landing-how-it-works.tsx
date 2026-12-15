"use client"

import { useState } from "react"
import {
  BanknoteArrowDown,
  ChevronDown,
  Package,
  Sprout,
  WalletCards,
} from "lucide-react"

import { cn } from "cn"

const STEPS = [
  {
    id: "deposit",
    step: "01",
    title: "Deposit funds",
    icon: BanknoteArrowDown,
    body: "Open Wallet → Deposit, enter an amount, and confirm. Approved funds sit in Deposit so you can buy plant plans. Deposit is not for withdrawals.",
  },
  {
    id: "plan",
    step: "02",
    title: "Buy a plant plan",
    icon: Package,
    body: "Open Buy Seeds, choose an unlocked plant, and pay from Deposit. Each package is a plant that grows on a real timer.",
  },
  {
    id: "claim",
    step: "03",
    title: "Claim harvests",
    icon: Sprout,
    body: "Open Plant and tap harvest bubbles when they appear. Each claim moves money into Wallet → Earnings.",
  },
  {
    id: "withdraw",
    step: "04",
    title: "Withdraw Earnings",
    icon: WalletCards,
    body: "Request a payout from Earnings only. Finish your current plant before the next plan unlocks.",
  },
] as const

export function LandingHowItWorks() {
  const [openId, setOpenId] = useState<string | null>("deposit")

  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 px-3 py-6 sm:px-6 sm:py-10"
    >
      <div className="mx-auto max-w-5xl">
        <h2 className="font-brand text-balance text-[1.5rem] font-bold tracking-tight text-slate-950 sm:text-3xl">
          How it works
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600">
          The same loop you follow inside the app.
        </p>

        <ul className="mt-4 overflow-hidden border border-[#d1d5db] bg-white sm:mt-5">
          {STEPS.map((item) => {
            const Icon = item.icon
            const open = openId === item.id
            return (
              <li
                key={item.id}
                className="border-b border-[#d1d5db] last:border-b-0"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  className="flex min-h-14 w-full items-center gap-3 px-3.5 py-3.5 text-left hover:bg-[#f4f7f0] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-lime-400 sm:min-h-0 sm:gap-3 sm:px-4 sm:py-4"
                  onClick={() =>
                    setOpenId((current) =>
                      current === item.id ? null : item.id,
                    )
                  }
                >
                  <span className="inline-flex size-10 shrink-0 items-center justify-center bg-lime-400/15 text-lime-700">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-[10px] tracking-[0.16em] text-lime-700">
                      {item.step}
                    </span>
                    <span className="block text-[15px] font-semibold tracking-tight text-slate-950 sm:text-base">
                      {item.title}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "size-5 shrink-0 text-slate-500 sm:size-4",
                      open && "rotate-180",
                    )}
                  />
                </button>
                {open ? (
                  <p className="bg-[#f4f7f0] px-3.5 pb-4 text-sm leading-6 text-slate-700 sm:px-4 sm:pl-[4.25rem]">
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
