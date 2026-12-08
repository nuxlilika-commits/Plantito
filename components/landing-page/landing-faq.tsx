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
      "A plan-and-wallet app: deposit, fund a timed plan, claim harvests to Earnings, then withdraw.",
  },
  {
    id: "start-plan",
    question: "How do I start a plan?",
    answer:
      "Add funds to Deposit, open Plans, choose a plan, and confirm. Track and claim on Plant.",
  },
  {
    id: "deposit",
    question: "How do deposits work?",
    answer:
      "Wallet → Deposit, enter an amount, confirm. Once approved, funds sit in Deposit for plans.",
  },
  {
    id: "earnings",
    question: "How do I claim earnings?",
    answer:
      "When a harvest unlocks on Plant, claim it. It lands in Wallet → Earnings.",
  },
  {
    id: "withdraw",
    question: "How do withdrawals work?",
    answer:
      "Withdraw from Earnings only—not Deposit. Request a payout in Wallet → Withdraw.",
  },
  {
    id: "locked",
    question: "Why is the next plan locked?",
    answer:
      "Finish your active plan first. The next one unlocks when the current plan completes.",
  },
] as const

export function LandingFaq() {
  return (
    <Accordion
      type="single"
      collapsible
      className="rounded-2xl bg-white px-5 ring-1 ring-neutral-950/8 sm:px-6"
    >
      {FAQS.map((faq) => (
        <AccordionItem
          key={faq.id}
          value={faq.id}
          className="border-neutral-950/8"
        >
          <AccordionTrigger className="py-4 text-left text-sm font-semibold text-neutral-950 hover:no-underline sm:text-base">
            {faq.question}
          </AccordionTrigger>
          <AccordionContent className="pb-4 text-sm leading-6 text-neutral-600">
            {faq.answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
