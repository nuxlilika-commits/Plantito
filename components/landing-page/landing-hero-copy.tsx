"use client"

import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { motion } from "motion/react"

import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { LandingApkCta } from "@/components/landing-page/landing-apk-cta"
import { LandingHeroTypewriter } from "@/components/landing-page/landing-hero-typewriter"

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
}

export function LandingHeroCopy() {
  return (
    <motion.div
      className="relative z-[2] flex min-h-[calc(100svh-3.75rem-env(safe-area-inset-top))] flex-col items-center justify-center max-md:px-0 max-md:py-0 max-md:pb-0 text-center md:order-first md:min-h-0 md:items-start md:justify-center md:px-10 md:py-14 md:pb-14 md:text-left lg:pr-4 lg:pl-10"
      initial="hidden"
      animate="show"
      transition={{ staggerChildren: 0.12, delayChildren: 0.08 }}
    >
      <div className="flex w-full max-w-md flex-col items-center max-md:h-full max-md:min-h-[calc(100svh-3.75rem-env(safe-area-inset-top))] max-md:max-w-none max-md:justify-center max-md:bg-slate-950/45 max-md:px-5 max-md:pt-10 max-md:pb-[calc(5.5rem+env(safe-area-inset-bottom))] max-md:backdrop-blur-[2px] md:items-start md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none">
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex w-full justify-center"
        >
          <PlantitoBrand size="xl" tone="on-dark" />
        </motion.div>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-5 text-[11px] font-semibold tracking-[0.2em] text-lime-300 uppercase"
        >
          Buy Seeds · grow · claim
        </motion.p>
        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full"
        >
          <LandingHeroTypewriter />
        </motion.div>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-4 max-w-md text-[15px] leading-6 text-slate-100 sm:text-base sm:leading-7 md:max-w-none md:text-slate-300"
        >
          Deposit to your wallet, buy a plant plan, tap harvests on Plant, then
          withdraw from Earnings.
        </motion.p>

        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 w-full max-w-md sm:hidden"
        >
          <LandingApkCta variant="onDark" className="w-full" />
        </motion.div>
      </div>

      <motion.div
        variants={fadeUp}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="mt-8 hidden w-full max-w-md flex-col items-center gap-3 sm:flex sm:flex-row sm:flex-wrap sm:justify-center md:mt-8 md:max-w-none md:justify-start"
      >
        <Link
          href="/user/auth/register"
          className="inline-flex min-h-12 items-center justify-center bg-lime-400 px-6 text-sm font-semibold text-slate-950 hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400"
        >
          Open an account
        </Link>
        <Link
          href="/user/auth/login"
          className="inline-flex min-h-12 items-center justify-center px-5 text-sm font-semibold text-slate-100 ring-1 ring-slate-600 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400"
        >
          Sign in
        </Link>
        <LandingApkCta variant="onDark" />
      </motion.div>

      <motion.a
        href="#how-it-works"
        aria-label="Scroll to how it works"
        className="absolute left-1/2 z-[3] inline-flex size-11 -translate-x-1/2 items-center justify-center text-lime-300 hover:text-lime-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-5"
        animate={{ y: [0, 10, 0], opacity: [0.55, 1, 0.55] }}
        transition={{
          duration: 1.6,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <ChevronDown className="size-7" strokeWidth={2.25} aria-hidden />
      </motion.a>
    </motion.div>
  )
}
