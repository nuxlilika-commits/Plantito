import Link from "next/link"

import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { LandingFaq } from "@/components/landing-page/landing-faq"
import { LandingHeroCopy } from "@/components/landing-page/landing-hero-copy"
import { LandingHeroFlow } from "@/components/landing-page/landing-hero-flow"
import { LandingHowItWorks } from "@/components/landing-page/landing-how-it-works"
import { LandingReveal } from "@/components/landing-page/landing-reveal"
import { LandingApkCta } from "@/components/landing-page/landing-apk-cta"
import {
  LandingSocialFloat,
  LandingSocialFooter,
} from "@/components/landing-page/landing-social-float"
import { LandingTestimonials } from "@/components/landing-page/landing-testimonials"
import type { PlantSpecies } from "@/lib/mock/plant-species"

export function PublicLandingPage({ plants }: { plants: PlantSpecies[] }) {
  return (
    <div className="min-h-full overflow-x-hidden bg-[#f4f7f0] pb-[calc(4.75rem+env(safe-area-inset-bottom))] text-slate-900 sm:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:not-sr-only focus:rounded-md focus:bg-white focus:px-4 focus:py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400"
      >
        Skip to content
      </a>

      <LandingSocialFloat />

      <header className="sticky top-0 z-30 border-b border-[#d1d5db] bg-[#f4f7f0]/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6 sm:py-4">
          <Link
            href="/"
            aria-label="Plantito home"
            className="min-w-0 shrink focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime-400"
          >
            <PlantitoBrand size="md" tone="on-light" />
          </Link>
          <nav className="flex shrink-0 items-center gap-0.5 text-sm text-slate-600 sm:gap-1">
            <Link
              href="#how-it-works"
              className="hidden min-h-10 items-center px-3 py-2 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 md:inline-flex"
            >
              How it works
            </Link>
            <Link
              href="/user/auth/login"
              className="inline-flex min-h-10 items-center px-2.5 py-2 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 sm:px-3"
            >
              Sign in
            </Link>
            <Link
              href="/user/auth/register"
              className="ml-1 inline-flex min-h-10 items-center bg-lime-400 px-3 text-sm font-semibold text-slate-950 hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400 sm:px-4"
            >
              <span className="sm:hidden">Join</span>
              <span className="hidden sm:inline">Open account</span>
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className="max-md:px-0 max-md:pt-0 max-md:pb-0 px-3 pt-3 pb-6 sm:px-6 sm:pt-8 sm:pb-12">
          <div className="relative mx-auto max-w-5xl overflow-x-clip bg-slate-950 max-md:min-h-[calc(100svh-3.75rem-env(safe-area-inset-top))] max-md:overflow-hidden md:grid md:min-h-0 md:grid-cols-[1.05fr_0.95fr] md:overflow-visible">
            <LandingHeroFlow
              plants={plants}
              backdrop
              className="max-md:pt-6 max-md:pb-10 md:z-[2] md:px-5 md:pt-10 md:pb-10"
            />

            {/* Soft vignette only — keep phone mock readable on mobile */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(180deg,rgba(2,6,23,0.42)_0%,rgba(2,6,23,0.12)_38%,rgba(2,6,23,0.18)_58%,rgba(2,6,23,0.55)_100%)] md:hidden"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_50%_48%,transparent_28%,rgba(2,6,23,0.28)_100%)] md:hidden"
            />
            {/* Desktop tint only over copy column — keep phone vessel fully visible */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] hidden w-[55%] bg-[radial-gradient(ellipse_at_30%_60%,rgba(163,230,53,0.14),transparent_55%),linear-gradient(155deg,rgba(34,211,238,0.08),transparent_45%)] md:block"
            />

            <LandingHeroCopy />
          </div>
        </section>

        <LandingReveal>
          <LandingHowItWorks />
        </LandingReveal>

        <LandingReveal delay={0.05}>
          <LandingTestimonials />
        </LandingReveal>

        <LandingReveal>
          <section id="faq" className="scroll-mt-24 px-3 py-8 sm:px-6 sm:py-14">
            <div className="mx-auto max-w-5xl">
              <h2 className="font-brand text-balance text-[1.5rem] font-bold tracking-tight text-slate-950 sm:text-3xl">
                Common questions
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600">
                Short answers for new members before you join.
              </p>
              <div className="mt-5 sm:mt-6">
                <LandingFaq />
              </div>
            </div>
          </section>
        </LandingReveal>

        <LandingReveal className="hidden px-6 pb-16 sm:block">
          <div className="mx-auto flex max-w-5xl flex-col items-stretch justify-between gap-6 bg-slate-950 px-8 py-10 md:flex-row md:items-center">
            <div className="max-w-md">
              <h2 className="font-brand text-balance text-3xl font-bold tracking-tight text-slate-50">
                Ready to buy your first plant?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Create an account, deposit funds, then open Buy Seeds to start.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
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
            </div>
          </div>
        </LandingReveal>
      </main>

      <footer className="border-t border-[#d1d5db] bg-[linear-gradient(180deg,#f7faf3_0%,#eef3ea_100%)] px-4 pt-10 pb-[calc(6.5rem+env(safe-area-inset-bottom))] text-slate-700 sm:px-6 sm:pt-12 sm:pb-12">
        <div className="mx-auto grid max-w-5xl gap-10 sm:grid-cols-[1.2fr_0.8fr_1fr] sm:gap-8">
          <div>
            <Link href="/" aria-label="Plantito home" className="inline-flex">
              <PlantitoBrand size="md" tone="on-light" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-600">
              Deposit, Buy Seeds, grow on Plant, claim harvests to Earnings, then
              withdraw.
            </p>
            <LandingSocialFooter className="mt-5" />
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
              Explore
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="#how-it-works"
                  className="inline-flex min-h-10 items-center text-slate-700 hover:text-slate-950"
                >
                  How it works
                </Link>
              </li>
              <li>
                <Link
                  href="#faq"
                  className="inline-flex min-h-10 items-center text-slate-700 hover:text-slate-950"
                >
                  Common questions
                </Link>
              </li>
              <li>
                <Link
                  href="/user/auth/login"
                  className="inline-flex min-h-10 items-center text-slate-700 hover:text-slate-950"
                >
                  Sign in
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
              Get started
            </p>
            <div className="mt-3 flex flex-col gap-2.5">
              <Link
                href="/user/auth/register"
                className="inline-flex min-h-11 items-center justify-center bg-lime-400 px-4 text-sm font-semibold text-slate-950 hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400"
              >
                Open an account
              </Link>
              <Link
                href="/user/auth/login"
                className="inline-flex min-h-11 items-center justify-center px-4 text-sm font-semibold text-slate-800 ring-1 ring-[#c5d0bc] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400"
              >
                Sign in
              </Link>
              <LandingApkCta variant="secondary" className="min-h-11" />
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-5xl flex-col gap-2 border-t border-[#d1d5db] pt-5 text-xs text-slate-500 sm:mt-12 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Plantito</p>
          <p className="text-slate-400">
            Buy Seeds · grow · claim · withdraw
          </p>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d1d5db] bg-[#f4f7f0]/95 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:hidden">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-2">
          <Link
            href="/user/auth/login"
            className="inline-flex min-h-12 items-center justify-center text-sm font-semibold text-slate-900 ring-1 ring-[#d1d5db] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400"
          >
            Sign in
          </Link>
          <Link
            href="/user/auth/register"
            className="inline-flex min-h-12 items-center justify-center bg-lime-400 text-sm font-semibold text-slate-950 hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400"
          >
            Open account
          </Link>
        </div>
      </div>
    </div>
  )
}
