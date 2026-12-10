"use client"

import { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ArrowRight, ChartNoAxesCombined, LoaderCircle } from "lucide-react"

import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { useAppRole } from "@/lib/supabase/use-app-role"

/** Mobile welcome — always first on APK; CTA routes by session. */
export function UserLandingPage() {
  const router = useRouter()
  const authState = useAppRole()
  const [isContinuing, setIsContinuing] = useState(false)

  const authReady = authState.status !== "checking"
  const isMember =
    authState.status === "signed-in" && authState.role === "member"
  const isAdmin =
    authState.status === "signed-in" && authState.role === "admin"

  function handleContinue() {
    if (!authReady || isContinuing) return
    setIsContinuing(true)

    if (isMember) {
      router.push("/user/home")
      return
    }
    if (isAdmin) {
      router.push("/admin/overview")
      return
    }
    router.push("/user/auth/login")
  }

  return (
    <main className="relative flex min-h-full flex-col overflow-hidden bg-[#f5f4ec] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] text-[#183729]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 -top-24 size-72 rounded-full bg-[#dce7cf]/70 blur-3xl"
      />

      <header className="relative flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Image
            src="/icon.svg"
            alt=""
            width={36}
            height={36}
            className="shrink-0"
          />
          <PlantitoBrand
            size="md"
            tone="on-light"
            className="tracking-[0.14em]"
          />
        </div>
        <span className="rounded-full border border-[#d8dfd1] px-2.5 py-1.5 text-[8px] font-semibold tracking-[0.1em] text-[#58705c] uppercase">
          Plant plans
        </span>
      </header>

      <section
        aria-labelledby="welcome-heading"
        className="relative mt-6 flex min-h-[29rem] flex-1 flex-col overflow-hidden rounded-[2rem] bg-[#193b2d] px-6 pt-7 pb-5 text-white shadow-[0_24px_60px_rgba(28,57,42,0.18)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_72%,rgba(154,190,115,0.28),transparent_48%),linear-gradient(155deg,rgba(255,255,255,0.07),transparent_48%)]"
        />
        <div className="relative z-10 max-w-[17rem]">
          <div className="flex items-center gap-2">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-[#c8daa9] uppercase">
              Plantito growth
            </p>
            <ChartNoAxesCombined
              aria-hidden="true"
              className="size-4 shrink-0 text-[#c8daa9]/80"
              strokeWidth={1.7}
            />
          </div>
          <h1
            id="welcome-heading"
            className="mt-4 text-[2.55rem] font-semibold leading-[1.04] tracking-[-0.045em]"
          >
            Grow your garden with a plan.
          </h1>
          <p className="mt-3 max-w-[16rem] text-sm leading-6 text-[#d3dfd3]">
            Pick a plant plan, track growth, and claim completed harvests to
            Earnings.
          </p>
        </div>

        <div className="relative z-10 mt-3 min-h-[13rem] flex-1">
          <Image
            src="/user-auth/welcome-money-tree.png"
            alt=""
            fill
            loading="eager"
            unoptimized
            sizes="380px"
            className="object-contain object-bottom drop-shadow-[0_18px_28px_rgba(0,0,0,0.28)]"
          />
        </div>

        <div className="relative z-20 mt-3">
          <button
            type="button"
            aria-label={
              isMember
                ? "Open my garden"
                : isAdmin
                  ? "Open admin portal"
                  : "Log in to Plantito"
            }
            disabled={!authReady || isContinuing}
            onClick={handleContinue}
            className="group flex h-14 w-full items-center justify-between rounded-full border border-white/20 bg-white/[0.06] py-1.5 pl-5 pr-2 text-[15px] font-semibold text-white transition-colors hover:border-[#c8daa9]/60 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8daa9] focus-visible:ring-offset-2 focus-visible:ring-offset-[#193b2d] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-70"
          >
            <span>
              {!authReady
                ? "Checking your account…"
                : isMember
                  ? "Open my garden"
                  : isAdmin
                    ? "Open admin portal"
                    : "Log in to Plantito"}
            </span>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#c8daa9] text-[#183729] transition-transform group-hover:translate-x-0.5">
              {authReady && !isContinuing ? (
                <ArrowRight aria-hidden="true" className="size-5" />
              ) : (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-5 animate-spin"
                />
              )}
            </span>
          </button>
          <p className="mt-3 text-center text-xs text-[#d3dfd3]">
            Plants, plans, and Earnings in one place.
          </p>
        </div>
      </section>
    </main>
  )
}
