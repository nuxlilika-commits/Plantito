"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { History } from "lucide-react"
import { toast } from "sonner"

import {
  ClaimBubblesLayer,
  type ClaimBubbleResult,
} from "@/components/plants/ClaimBubblesLayer"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { claimPlantEarnings } from "@/lib/supabase/data"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { formatCountdown } from "@/lib/mock/plant"
import type { PlantSpecies } from "@/lib/mock/plant-species"
import { cn } from "cn"

/** Backdrop plant name — sized to the container so long names stay centered and fully visible. */
function PlantNameWatermark({
  name,
  className,
}: {
  name: string
  className?: string
}) {
  const chars = Math.max(name.trim().length, 4)
  return (
    <p
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 top-[12%] z-0 flex justify-center px-4",
        className,
      )}
    >
      <span
        className="max-w-full text-center leading-none font-black tracking-[-0.04em] text-slate-100/[0.08] uppercase select-none whitespace-nowrap"
        style={{
          fontSize: `min(5rem, calc((100cqw - 2.5rem) / ${chars} / 0.75))`,
        }}
      >
        {name}
      </span>
    </p>
  )
}

/** Browse mature forms while idle — only nearby slides load eagerly. */
function PlantIdleAlbum({
  species,
  initialId,
}: {
  species: PlantSpecies[]
  initialId?: number | null
}) {
  const [api, setApi] = useState<CarouselApi>()
  const [index, setIndex] = useState(0)
  const selected = species[index] ?? species[0]

  useEffect(() => {
    if (!api) return
    const sync = () => setIndex(api.selectedScrollSnap())
    sync()
    api.on("select", sync)
    api.on("reInit", sync)
    return () => {
      api.off("select", sync)
      api.off("reInit", sync)
    }
  }, [api])

  useEffect(() => {
    if (!api || initialId == null) return
    const start = species.findIndex((plant) => plant.id === initialId)
    if (start >= 0) api.scrollTo(start, true)
  }, [api, initialId, species])

  if (!selected) return null

  return (
    <div className="@container relative z-0 flex min-h-0 flex-1 flex-col overflow-hidden">
      <PlantNameWatermark
        name={selected.name}
        className="transition-opacity duration-300"
      />
      <span className="sr-only">
        Browsing plants. {selected.name} selected.
      </span>

      <div className="relative z-[1] min-h-0 flex-1">
        <Carousel
          opts={{
            align: "center",
            loop: species.length > 1,
            skipSnaps: false,
          }}
          setApi={setApi}
          className="absolute inset-0 [&_[data-slot=carousel-content]]:h-full"
        >
          <CarouselContent className="-ml-0 h-full items-stretch">
            {species.map((plant, slideIndex) => {
              const active = slideIndex === index
              const nearby = Math.abs(slideIndex - index) <= 1
              return (
                <CarouselItem
                  key={plant.id}
                  className="h-full basis-[92%] pl-0 sm:basis-[86%]"
                >
                  <div
                    className={cn(
                      "flex h-full w-full items-end justify-center px-1 pb-0 pt-0 transition-[transform,opacity] duration-300 ease-out",
                      active
                        ? "scale-100 opacity-100"
                        : "scale-[0.9] opacity-40",
                    )}
                  >
                    {nearby || active ? (
                      <PlantMatureImage
                        species={plant}
                        className="h-full max-h-full w-auto max-w-[min(100%,28rem)] drop-shadow-[0_18px_32px_rgba(31,44,28,0.28)]"
                        loading={slideIndex === index ? "eager" : "lazy"}
                        sizes="(max-width: 430px) 92vw, 420px"
                      />
                    ) : (
                      <div
                        aria-hidden
                        className="h-full max-h-full w-[min(100%,28rem)]"
                      />
                    )}
                  </div>
                </CarouselItem>
              )
            })}
          </CarouselContent>
        </Carousel>
      </div>

      {species.length > 1 ? (
        <div
          className="relative z-10 flex shrink-0 items-center justify-center gap-1.5 px-4 pb-1 pt-2"
          role="tablist"
          aria-label="Plant album"
        >
          {species.map((plant, dotIndex) => (
            <button
              key={plant.id}
              type="button"
              role="tab"
              aria-selected={dotIndex === index}
              aria-label={`Show ${plant.name}`}
              className={cn(
                "size-2 rounded-full transition-[width,background-color] duration-200",
                dotIndex === index
                  ? "w-5 bg-lime-300"
                  : "bg-slate-500/70 hover:bg-slate-400",
              )}
              onClick={() => api?.scrollTo(dotIndex)}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default function PlantPage() {
  const router = useRouter()
  const { plant: growth, error } = useMemberPlant()

  const handleClaimBubble = useCallback(
    async (purchaseId: string): Promise<ClaimBubbleResult> => {
      try {
        const amount = await claimPlantEarnings(purchaseId)
        const formatted = new Intl.NumberFormat("en-PH", {
          style: "currency",
          currency: "PHP",
          maximumFractionDigits: 0,
        }).format(amount)
        toast.success("Harvest claimed", {
          description: `${formatted} added to your earnings balance.`,
          action: {
            label: "Reinvest",
            onClick: () => router.push("/user/package"),
          },
        })
        return { ok: true as const, amount }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unable to claim harvest."
        toast.error(message)
        return { ok: false as const, message: "Unavailable" }
      }
    },
    [router],
  )

  const albumSpecies = useMemo(() => {
    if (!growth) return []
    return [...growth.species].sort(
      (left, right) =>
        (left.sortOrder ?? left.unlockLevel) -
          (right.sortOrder ?? right.unlockLevel) || left.id - right.id,
    )
  }, [growth])

  if (error) return <p role="alert" className="p-4 text-rose-300">{error}</p>
  if (!growth) {
    return (
      <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
        Loading plant…
      </div>
    )
  }

  const primarySession = growth.activeSessions[0] ?? null
  const otherSessions = growth.activeSessions.slice(1)
  const harvestReady = growth.bubbles.length > 0
  const current = growth.currentSpecies
  const showIdleAlbum = !primarySession && !harvestReady && albumSpecies.length > 0

  if (!current && !showIdleAlbum) {
    return <p className="p-4 text-slate-400">No plant is available for your account.</p>
  }

  return (
    <UserPageFrame
      gap="md"
      bodyClassName="min-h-0 overflow-hidden"
      header={
        <UserPageHeader
          hideAvatar
          flush
          showBottomRule
          rightAction={
            <Link
              href="/user/transaction/earnings"
              aria-label="Claimed earnings"
              title="Claimed earnings"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900/70 text-slate-300 ring-1 ring-slate-700/70 transition-colors hover:bg-slate-700 hover:text-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50"
            >
              <History className="size-4" aria-hidden />
            </Link>
          }
        />
      }
    >
      {otherSessions.length > 0 ? (
        <div className="shrink-0 space-y-2">
          <p className="text-xs font-medium tracking-[0.14em] text-slate-500 uppercase">
            Also growing
          </p>
          <ul className="space-y-2">
            {otherSessions.map((session) => {
              return (
                <li
                  key={session.purchase.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-800 px-3 py-2.5 ring-1 ring-slate-700"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">
                      {session.purchase.packageName}
                    </p>
                    <p className="text-xs text-slate-400">Growing</p>
                  </div>
                  <p className="shrink-0 font-mono text-sm tabular-nums text-cyan-400">
                    {formatCountdown(session.remainingMs)}
                  </p>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      <section
        aria-label="Your plant"
        className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] bg-slate-800"
      >
        <span className="sr-only">
          {showIdleAlbum ? "Plant album" : current?.name}
        </span>

        {showIdleAlbum ? (
          <PlantIdleAlbum
            species={albumSpecies}
            initialId={current?.id ?? null}
          />
        ) : current ? (
          <div className="@container relative z-0 flex min-h-0 flex-1 items-end justify-center overflow-hidden px-2 pb-0 pt-1">
            <PlantNameWatermark name={current.name} />
            <div className="plant-growth relative z-[1] h-full max-h-full w-full max-w-[min(100%,28rem)]">
              <div className="relative flex h-full w-full items-end justify-center">
                <PlantMatureImage
                  species={current}
                  className="h-full w-auto max-w-full drop-shadow-[0_18px_32px_rgba(31,44,28,0.28)]"
                  loading="eager"
                  sizes="(max-width: 430px) 96vw, 420px"
                />
                <ClaimBubblesLayer
                  bubbles={growth.bubbles}
                  onClaim={handleClaimBubble}
                />
              </div>
            </div>
          </div>
        ) : null}

        <div className="relative z-20 mt-auto shrink-0 space-y-3 px-4 pt-2 pb-5">
          {harvestReady ? (
            <p
              className="rounded-xl bg-lime-400 px-3 py-3 text-center text-[15px] font-semibold text-slate-950"
              role="status"
            >
              Tap a bubble to claim your harvest
            </p>
          ) : primarySession ? (
            <div className="space-y-2 rounded-xl bg-slate-950/70 px-3 py-3 ring-1 ring-slate-700">
              <div className="flex items-center justify-between gap-2 text-sm">
                <p className="text-slate-400">Plan progress</p>
                <p className="font-mono tabular-nums text-slate-200">
                  {Math.round(primarySession.progress * 100)}%
                </p>
              </div>
              <div
                className="relative h-3 overflow-hidden rounded-full bg-slate-900"
                role="progressbar"
                aria-valuenow={Math.round(primarySession.progress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Plan progress"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-[width] duration-700 ease-out"
                  style={{ width: `${primarySession.progress * 100}%` }}
                />
              </div>
              <p className="truncate text-xs text-slate-500">
                {primarySession.purchase.packageName} ·{" "}
                {formatCountdown(primarySession.remainingMs)}
              </p>
            </div>
          ) : (
            <Link
              href="/user/package"
              className="flex h-12 items-center justify-center rounded-xl bg-lime-400 text-[15px] font-semibold text-slate-950 transition-colors hover:bg-lime-300"
            >
              Choose a plant to grow
            </Link>
          )}
        </div>
      </section>
    </UserPageFrame>
  )
}
