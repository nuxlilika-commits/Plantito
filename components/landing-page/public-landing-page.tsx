import Link from "next/link"
import { Fraunces } from "next/font/google"
import {
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
  WalletCards,
} from "lucide-react"

import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { HeroPlantCarousel } from "@/components/landing-page/hero-plant-carousel"
import { LandingEnabledAlbum } from "@/components/landing-page/landing-enabled-album"
import { LandingFaq } from "@/components/landing-page/landing-faq"
import { LandingApkCta } from "@/components/landing-page/landing-apk-cta"
import { LandingGlobalInvestors } from "@/components/landing-page/landing-global-investors"
import { LandingHowItWorks } from "@/components/landing-page/landing-how-it-works"
import { LandingProductDemo } from "@/components/landing-page/landing-product-demo"
import { LandingTestimonials } from "@/components/landing-page/landing-testimonials"
import type { PlantSpecies } from "@/lib/mock/plant-species"

const display = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
})

const TRUST = [
  { icon: ShieldCheck, title: "Signed-in balances" },
  { icon: WalletCards, title: "Deposit ≠ Earnings" },
  { icon: ReceiptText, title: "Full activity log" },
  { icon: LockKeyhole, title: "In-app support" },
] as const

export function PublicLandingPage({ plants }: { plants: PlantSpecies[] }) {
  const featuredPlant = plants[0] ?? null

  return (
    <div className="lp-shell min-h-full overflow-x-hidden text-neutral-950">
      <style>{`
        .lp-shell {
          --lp-paper: #f4f1ea;
          --lp-leaf: #dfe8d8;
          --lp-moss: #5f7a4f;
          --lp-soil: #1c2418;
          --lp-sun: #f2e6c9;
          background:
            radial-gradient(120% 80% at 10% -10%, #e7efdf 0%, transparent 55%),
            radial-gradient(90% 60% at 100% 0%, #f0e4c8 0%, transparent 45%),
            linear-gradient(180deg, #f7f4ee 0%, #efe9df 48%, #f7f4ee 100%);
        }
        @keyframes lp-rise {
          from { opacity: 0; transform: translateY(18px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes lp-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        @keyframes lp-drift {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(12px, -18px, 0) scale(1.06); }
        }
        @keyframes lp-draw {
          from { stroke-dashoffset: 120; }
          to { stroke-dashoffset: 0; }
        }
        .lp-rise { animation: lp-rise 0.8s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .lp-d1 { animation-delay: 0.1s; }
        .lp-d2 { animation-delay: 0.2s; }
        .lp-d3 { animation-delay: 0.3s; }
        .lp-float { animation: lp-float 7.5s ease-in-out infinite; }
        .lp-drift { animation: lp-drift 14s ease-in-out infinite; }
        .lp-flow-line {
          stroke-dasharray: 120;
          animation: lp-draw 1.4s ease forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-rise, .lp-float, .lp-drift, .lp-flow-line { animation: none !important; }
        }
      `}</style>

      <a
        href="#main-content"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:not-sr-only focus:rounded-md focus:bg-white focus:px-4 focus:py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
      >
        Skip to content
      </a>

      <header className="relative z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-8 sm:py-5">
          <Link
            href="/"
            aria-label="Plantito home"
            className="min-w-0 shrink focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-900"
          >
            <PlantitoBrand size="md" tone="on-light" />
          </Link>
          <nav className="flex shrink-0 items-center gap-0.5 text-sm text-neutral-600 sm:gap-1">
            <Link
              href="#rewards"
              className="hidden px-3 py-2 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:inline-flex"
            >
              How it works
            </Link>
            <Link
              href="#plans"
              className="hidden px-3 py-2 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 lg:inline-flex"
            >
              Plans
            </Link>
            <Link
              href="#faq"
              className="hidden px-3 py-2 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:inline-flex"
            >
              FAQ
            </Link>
            <Link
              href="/user/auth/login"
              className="px-2.5 py-2 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:px-3"
            >
              Sign in
            </Link>
            <Link
              href="/user/auth/register"
              className="ml-1 inline-flex min-h-9 items-center rounded-full bg-[var(--lp-soil)] px-3 text-xs font-medium text-[#f4f1ea] hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:ml-2 sm:min-h-10 sm:px-4 sm:text-sm"
            >
              <span className="sm:hidden">Join</span>
              <span className="hidden sm:inline">Open account</span>
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className="relative px-4 pb-10 sm:px-8 sm:pb-16">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[1.5rem] sm:rounded-[2rem]">
            <div
              aria-hidden
              className="absolute inset-0 bg-[linear-gradient(135deg,#e4ecda_0%,#ebe3d2_42%,#d7e4cf_100%)]"
            />
            <div
              aria-hidden
              className="lp-drift absolute -top-24 -left-16 size-[22rem] rounded-full bg-[radial-gradient(circle,rgba(95,122,79,0.28),transparent_68%)] blur-2xl"
            />
            <div
              aria-hidden
              className="lp-drift absolute -right-10 bottom-0 size-[26rem] rounded-full bg-[radial-gradient(circle,rgba(242,230,201,0.7),transparent_70%)] blur-2xl"
              style={{ animationDelay: "-4s" }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:radial-gradient(rgba(28,36,24,0.08)_0.6px,transparent_0.6px)] [background-size:14px_14px]"
            />

            <div className="relative grid lg:grid-cols-[1.05fr_0.95fr]">
              <div className="flex flex-col justify-center px-5 py-12 sm:px-12 sm:py-16 lg:pr-4 lg:pl-14">
                <p className="lp-rise font-brand text-[11px] font-semibold tracking-[0.32em] text-[var(--lp-moss)] uppercase">
                  Growth plans
                </p>
                <h1
                  className={`lp-rise lp-d1 mt-4 text-balance text-[2.75rem] leading-[0.95] font-semibold tracking-[-0.03em] text-[var(--lp-soil)] sm:mt-5 sm:text-6xl lg:text-[4.25rem] ${display.className}`}
                >
                  Plantito
                </h1>
                <p className="lp-rise lp-d2 mt-5 max-w-sm text-[15px] leading-7 text-neutral-700 sm:text-base">
                  Fund a plan. Track growth. Claim earnings.
                </p>
                <div className="lp-rise lp-d3 mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                  <LandingApkCta variant="primary" />
                  <Link
                    href="/user/auth/register"
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 text-sm font-medium text-[var(--lp-soil)] ring-1 ring-[var(--lp-soil)]/20 hover:bg-white/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:w-auto"
                  >
                    Open an account
                  </Link>
                  <Link
                    href="#rewards"
                    className="inline-flex min-h-12 items-center justify-center px-3 text-sm font-medium text-[var(--lp-moss)] underline decoration-[var(--lp-moss)]/30 underline-offset-4 hover:text-[var(--lp-soil)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:justify-start"
                  >
                    How it works
                  </Link>
                </div>
              </div>

              <HeroPlantCarousel
                plants={plants}
                className="px-2 pt-2 pb-6 sm:px-4 sm:pt-8 sm:pb-8"
              />
            </div>
          </div>
        </section>

        <section aria-label="Trust points" className="px-4 pb-4 sm:px-8">
          <ul className="mx-auto flex max-w-6xl gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 sm:gap-0 sm:overflow-visible sm:rounded-full sm:bg-white/55 sm:p-1.5 sm:ring-1 sm:ring-neutral-950/8 sm:backdrop-blur-sm">
            {TRUST.map((item) => {
              const Icon = item.icon
              return (
                <li
                  key={item.title}
                  className="flex min-w-[11.5rem] items-center gap-2.5 rounded-full bg-white/80 px-4 py-3 ring-1 ring-neutral-950/6 sm:min-w-0 sm:justify-center sm:rounded-full sm:bg-transparent sm:px-3 sm:py-3 sm:ring-0"
                >
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#e4ecd9] text-[var(--lp-moss)]">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-medium text-neutral-800">
                    {item.title}
                  </p>
                </li>
              )
            })}
          </ul>
        </section>

        <LandingHowItWorks />

        <LandingTestimonials />

        <LandingGlobalInvestors />

        <section
          id="product"
          className="scroll-mt-24 px-4 py-14 sm:px-8 sm:py-20"
        >
          <div className="mx-auto max-w-6xl overflow-hidden rounded-[1.5rem] bg-[linear-gradient(180deg,#1c2418_0%,#2a3726_100%)] px-4 py-12 sm:rounded-[2rem] sm:px-8 sm:py-16">
            <h2
              className={`text-center text-balance text-[1.85rem] font-semibold tracking-tight text-[#f4f1ea] sm:text-4xl ${display.className}`}
            >
              Inside the app
            </h2>
            <div className="mt-8 sm:mt-12">
              <LandingProductDemo plant={featuredPlant} />
            </div>
          </div>
        </section>

        <LandingEnabledAlbum plants={plants} />

        <section id="faq" className="scroll-mt-24 px-4 py-14 sm:px-8 sm:py-20">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
            <div>
              <h2
                className={`text-balance text-[1.85rem] font-semibold tracking-tight text-[var(--lp-soil)] sm:text-4xl ${display.className}`}
              >
                FAQ
              </h2>
              <Link
                href="/user/service-center"
                className="mt-5 inline-flex text-sm font-medium text-[var(--lp-moss)] underline decoration-[var(--lp-moss)]/30 underline-offset-4 hover:text-[var(--lp-soil)]"
              >
                Service center
              </Link>
            </div>
            <LandingFaq />
          </div>
        </section>

        <section className="px-4 pb-14 sm:px-8 sm:pb-20">
          <div className="relative mx-auto flex max-w-6xl flex-col items-stretch justify-between gap-6 overflow-hidden rounded-[1.5rem] px-5 py-10 sm:rounded-[2rem] sm:px-12 sm:py-14 md:flex-row md:items-center">
            <div
              aria-hidden
              className="absolute inset-0 bg-[linear-gradient(120deg,#dfe8d8_0%,#ebe3d2_50%,#d7e4cf_100%)]"
            />
            <div
              aria-hidden
              className="lp-drift absolute -right-16 -bottom-20 size-64 rounded-full bg-[radial-gradient(circle,rgba(95,122,79,0.28),transparent_70%)] blur-xl"
            />
            <h2
              className={`relative text-balance text-[1.85rem] font-semibold tracking-tight text-[var(--lp-soil)] sm:text-4xl ${display.className}`}
            >
              Ready to start?
            </h2>
            <div className="relative flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <LandingApkCta variant="primary" />
              <Link
                href="/user/auth/register"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 text-sm font-medium text-[var(--lp-soil)] ring-1 ring-[var(--lp-soil)]/20 hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:w-auto"
              >
                Open an account
              </Link>
              <Link
                href="/user/auth/login"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-full px-5 text-sm font-medium text-[var(--lp-soil)] ring-1 ring-[var(--lp-soil)]/20 hover:bg-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:w-auto"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--lp-soil)] px-4 py-12 text-[#f4f1ea] sm:px-8 sm:py-14">
        <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-2 sm:gap-10 lg:grid-cols-[1.2fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" aria-label="Plantito home" className="inline-flex">
              <PlantitoBrand size="md" tone="on-dark" />
            </Link>
          </div>

          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-white/40 uppercase">
              Explore
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/70">
              <li>
                <Link href="#rewards" className="hover:text-white">
                  How it works
                </Link>
              </li>
              <li>
                <Link href="#plans" className="hover:text-white">
                  Plans
                </Link>
              </li>
              <li>
                <Link href="#faq" className="hover:text-white">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-white/40 uppercase">
              Account
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/70">
              <li>
                <Link href="/user/auth/login" className="hover:text-white">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/user/auth/register" className="hover:text-white">
                  Open account
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-white/40 uppercase">
              Support
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-white/70">
              <li>
                <Link href="/user/service-center" className="hover:text-white">
                  Service center
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-12 max-w-6xl border-t border-white/10 pt-6 text-xs text-white/40">
          <p>© Plantito</p>
        </div>
      </footer>
    </div>
  )
}
