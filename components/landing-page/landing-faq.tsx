"use client"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

const FAQS = [
  {
    id: "what-is-plantito",
    question: "What is Plantito?",
    answer:
      "A member app where you deposit funds, buy a plant plan (Buy Seeds), grow it on Plant, claim harvests into Earnings, then withdraw.",
  },
  {
    id: "start-plan",
    question: "How do I start my first plan?",
    answer:
      "Deposit money first. Open Buy Seeds, pick an unlocked plant, review price and growth time, then pay from Deposit. Track progress on Plant.",
  },
  {
    id: "deposit",
    question: "What is Deposit vs Earnings?",
    answer:
      "Deposit buys plant plans. Earnings is where claimed harvests go. You can only withdraw from Earnings—not from Deposit.",
  },
  {
    id: "earnings",
    question: "How do I claim harvests?",
    answer:
      "Open Plant and tap a harvest bubble when it appears. The claimed amount goes to Wallet → Earnings and shows in Transactions.",
  },
  {
    id: "withdraw",
    question: "How do withdrawals work?",
    answer:
      "Open Wallet → Withdraw. Enter an amount from available Earnings, choose a payout account, and request withdrawal.",
  },
  {
    id: "locked",
    question: "Why is the next plant locked?",
    answer:
      "An active plan must finish first. The next plant unlocks when your current plant reaches 100% growth.",
  },
] as const

export function LandingFaq() {
  return (
    <Accordion
      type="single"
      collapsible
      className="border border-[#d1d5db] bg-white px-3.5 sm:px-5"
    >
      {FAQS.map((faq) => (
        <AccordionItem
          key={faq.id}
          value={faq.id}
          className="border-[#d1d5db]"
        >
          <AccordionTrigger className="min-h-14 py-3.5 text-left text-[15px] font-semibold text-slate-950 hover:no-underline sm:min-h-0 sm:py-4 sm:text-base">
            {faq.question}
          </AccordionTrigger>
          <AccordionContent className="pb-4 text-sm leading-6 text-slate-600">
            {faq.answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
