"use client"

import { useEffect, useMemo, useState } from "react"
import Image, { type StaticImageData } from "next/image"
import { ChevronLeft, ChevronRight } from "lucide-react"

import buyPackageImage from "@/components/advertisment/buy-package.png"
import claimEarningsImage from "@/components/advertisment/claim-earnings.png"
import depositImage from "@/components/advertisment/deposit.png"
import popBubblesImage from "@/components/advertisment/pop-bubbles.png"
import welcomeImage from "@/components/advertisment/welcome.png"
import { DailyCheckInCard } from "@/components/user/daily-checkin-card"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  HOW_IT_WORKS_ACTIVE_TIME_KEY,
  markHowItWorksShown,
  shouldShowHowItWorks,
} from "@/components/advertisment/how-it-works-state"
import { useMemberQuery } from "@/hooks/use-member-query"
import { loadDailyCheckInStatus } from "@/lib/supabase/data"
import { cn } from "cn"

type AdSlide = {
  id: string
  src?: StaticImageData
  title: string
  description: string
}

const ADS: AdSlide[] = [
  {
    id: "daily-check-in",
    title: "Check in every day",
    description:
      "Claim a daily reward and build your streak with consecutive check-ins.",
  },
  {
    id: "welcome",
    src: welcomeImage,
    title: "Welcome to Plantito",
    description:
      "Deposit, start a plan, let it grow for the real timer, then harvest.",
  },
  {
    id: "deposit",
    src: depositImage,
    title: "Deposit funds",
    description: "Top up your wallet so you're ready to start a plan.",
  },
  {
    id: "buy-package",
    src: buyPackageImage,
    title: "Start a plan",
    description:
      "Each package is a plant. Finish the current stage before the next one unlocks.",
  },
  {
    id: "pop-bubbles",
    src: popBubblesImage,
    title: "Grow with the timer",
    description:
      "Your plant gains exp over the real plan duration. Harvest bubbles pop out randomly while it grows.",
  },
  {
    id: "claim-earnings",
    src: claimEarningsImage,
    title: "Harvest as they appear",
    description:
      "Tap each bubble when it pops out — together they make up the earnings % payout.",
  },
]

type HowItWorksProps = {
  /** When true (default), open automatically if login-queued or 15 min due. */
  auto?: boolean
  className?: string
}

export function HowItWorks({ auto = true, className }: HowItWorksProps) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const { data: checkInStatus, refresh: refreshCheckIn } = useMemberQuery(
    loadDailyCheckInStatus,
  )
  const showDailyCheckIn = Boolean(
    checkInStatus && !checkInStatus.claimedToday,
  )
  const slides = useMemo(
    () =>
      showDailyCheckIn
        ? ADS
        : ADS.filter((slide) => slide.id !== "daily-check-in"),
    [showDailyCheckIn],
  )

  useEffect(() => {
    if (index < slides.length) return
    setIndex(0)
  }, [index, slides.length])

  useEffect(() => {
    if (!auto || open) return

    let showOnEntry = shouldShowHowItWorks()
    let activeTime = Number(
      window.sessionStorage.getItem(HOW_IT_WORKS_ACTIVE_TIME_KEY) ?? "0",
    )
    if (!Number.isFinite(activeTime) || activeTime < 0) activeTime = 0
    let wasVisible = document.visibilityState === "visible"
    let lastUpdatedAt = Date.now()

    const showIfDue = () => {
      if (
        document.visibilityState === "visible" &&
        (showOnEntry || shouldShowHowItWorks())
      ) {
        showOnEntry = false
        setIndex(0)
        setOpen(true)
      }
    }

    const updateActiveTime = () => {
      const now = Date.now()
      if (wasVisible) activeTime += Math.max(0, now - lastUpdatedAt)
      lastUpdatedAt = now
      wasVisible = document.visibilityState === "visible"
      if (!wasVisible) return

      window.sessionStorage.setItem(
        HOW_IT_WORKS_ACTIVE_TIME_KEY,
        String(activeTime),
      )
      showIfDue()
    }

    const initialTimer = window.setTimeout(showIfDue, 350)
    const activeTimer = window.setInterval(updateActiveTime, 1000)
    document.addEventListener("visibilitychange", updateActiveTime)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(activeTimer)
      document.removeEventListener("visibilitychange", updateActiveTime)
    }
  }, [auto, open])

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) {
      markHowItWorksShown()
      setIndex(0)
    }
  }

  function goPrev() {
    setIndex((current) => (current - 1 + slides.length) % slides.length)
  }

  function goNext() {
    setIndex((current) => (current + 1) % slides.length)
  }

  const ad = slides[index] ?? slides[0]
  const canNavigate = slides.length > 1
  if (!ad) return null

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className={cn(
          "fixed top-1/2 left-1/2 z-50 w-[min(100%-0.5rem,26.875rem)] max-w-[min(100%-0.5rem,26.875rem)] -translate-x-1/2 -translate-y-1/2 gap-0 overflow-visible border-0 bg-transparent p-0 shadow-none ring-0 sm:max-w-[min(100%-0.5rem,26.875rem)]",
          "[&_[data-slot=dialog-close]]:top-2 [&_[data-slot=dialog-close]]:right-2 [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:bg-black/35 [&_[data-slot=dialog-close]]:text-white [&_[data-slot=dialog-close]]:hover:bg-black/50 [&_[data-slot=dialog-close]]:hover:text-white",
          className,
        )}
      >
        <DialogTitle className="sr-only">{ad.title}</DialogTitle>
        <DialogDescription className="sr-only">
          {ad.description}
        </DialogDescription>

        {ad.src ? (
          <div className="overflow-hidden rounded-xl ring-1 ring-white/10">
            <Image
              src={ad.src}
              alt=""
              priority={index === 0}
              sizes="(max-width: 430px) 100vw, 430px"
              className="h-auto w-full"
            />
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl">
            <DailyCheckInCard
              onClaimed={() => {
                void refreshCheckIn().then(() => {
                  setIndex((current) =>
                    Math.min(current, Math.max(0, slides.length - 2)),
                  )
                })
              }}
            />
          </div>
        )}

        <div className="mt-3 flex items-center justify-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={!canNavigate}
            aria-label="Previous ad"
            className="rounded-full bg-black/40 text-white hover:bg-black/55 hover:text-white disabled:opacity-40"
            onClick={goPrev}
          >
            <ChevronLeft className="size-5" />
          </Button>
          <p className="min-w-10 text-center font-mono text-[11px] tracking-wide text-white/55 tabular-nums">
            {index + 1}/{slides.length}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={!canNavigate}
            aria-label="Next ad"
            className="rounded-full bg-black/40 text-white hover:bg-black/55 hover:text-white disabled:opacity-40"
            onClick={goNext}
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
