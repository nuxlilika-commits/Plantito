"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { BookOpen } from "lucide-react"
import { toast } from "sonner"

import { PlantGrowth as PlantGrowthVisual } from "@/components/plants/PlantGrowth"
import { PlantSpeciesThumb } from "@/components/plants/PlantSpeciesThumb"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { claimPlantEarnings } from "@/lib/supabase/data"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { PLANT_GROWTH_STAGES, formatCountdown, getStageForProgress } from "@/lib/mock/plant"
import { cn } from "cn"

const ALBUM_VISIBLE = 4

export default function PlantPage() {
  const { plant: growth, error } = useMemberPlant()
  const plants = growth?.species ?? []
  const [albumOpen, setAlbumOpen] = useState(false)
  const [albumPage, setAlbumPage] = useState(0)
  const albumRef = useRef<HTMLDivElement>(null)
  const albumPageCount = Math.max(1, Math.ceil(plants.length / ALBUM_VISIBLE))

  const syncAlbumPage = useCallback(() => {
    const el = albumRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    const pageCount = Math.max(1, Math.ceil(plants.length / ALBUM_VISIBLE))
    if (maxScroll <= 0 || pageCount <= 1) {
      setAlbumPage(0)
      return
    }
    const next = Math.round((el.scrollLeft / maxScroll) * (pageCount - 1))
    setAlbumPage(Math.min(pageCount - 1, Math.max(0, next)))
  }, [plants.length])

  function scrollAlbumToPage(page: number) {
    const el = albumRef.current
    if (!el) return
    const item = el.querySelector("li")
    if (!item) return
    const styles = window.getComputedStyle(el.querySelector("ul") ?? el)
    const gap = Number.parseFloat(styles.columnGap || styles.gap || "0") || 0
    const stride = item.getBoundingClientRect().width + gap
    const startIndex = Math.min(
      page * ALBUM_VISIBLE,
      Math.max(0, plants.length - ALBUM_VISIBLE),
    )
    el.scrollTo({ left: startIndex * stride, behavior: "smooth" })
    setAlbumPage(page)
  }

  const handleClaimBubble = useCallback(async (purchaseId: string) => {
    try {
      const amount = await claimPlantEarnings(purchaseId)
      return { ok: true as const, amount }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to claim harvest."
      toast.error(message)
      return { ok: false as const, message: "Unavailable" }
    }
  }, [])

  useEffect(() => {
    if (!albumOpen) return
    // Wait for the drawer to paint before measuring album scroll width.
    const id = window.requestAnimationFrame(() => syncAlbumPage())
    window.addEventListener("resize", syncAlbumPage)
    return () => {
      window.cancelAnimationFrame(id)
      window.removeEventListener("resize", syncAlbumPage)
    }
  }, [albumOpen, syncAlbumPage])

  if (error) return <p role="alert" className="p-4 text-rose-300">{error}</p>
  if (!growth) {
    return (
      <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
        Loading plant…
      </div>
    )
  }

  const otherSessions = growth.activeSessions.slice(1)
  const shownProgress = growth.progress
  const shownStage = getStageForProgress(shownProgress)
  const unlocked = growth.currentSpecies
  if (!unlocked) return <p className="p-4 text-slate-400">No plant is available for your account.</p>

  return (
    <UserPageFrame
      gap="md"
      bodyClassName="min-h-0"
      header={
        <UserPageHeader
          hideAvatar
          flush
          showBottomRule
          showServiceCenter={false}
          rightAction={
            <Link
              href="/user/transaction/earnings"
              aria-label="Claimed earnings"
              title="Claimed earnings"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50"
            >
              <Image
                src="/icons/income.png"
                alt=""
                width={28}
                height={28}
                className="size-7 object-contain"
                aria-hidden
              />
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
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/60 px-3 py-2.5 ring-1 ring-slate-700/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">
                      {session.purchase.packageName}
                    </p>
                    <p className="text-xs text-slate-500">
                      +{Math.floor(session.progress * session.purchase.growthPercent)} /{" "}
                      {session.purchase.growthPercent} exp
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm tabular-nums text-cyan-300">
                    {formatCountdown(session.remainingMs)}
                  </p>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      <section
        aria-label="Plant growth"
        className="login-enter login-enter-form relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] bg-slate-800/60 ring-1 ring-slate-700/60"
      >
        <div className="relative z-20 flex shrink-0 items-center justify-between gap-3 bg-slate-800/95 px-4 pt-4 pb-3 backdrop-blur-sm">
          <p className="min-w-0 text-lg font-semibold tracking-tight text-lime-300">
            {unlocked.name}
          </p>
          <button
            type="button"
            onClick={() => setAlbumOpen(true)}
            aria-label="Open plant album"
            aria-expanded={albumOpen}
            aria-controls="plant-album-drawer"
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full",
              "bg-slate-950/70 text-lime-300 ring-1 ring-lime-300/30",
              "transition-[transform,background-color,color] duration-200",
              "hover:bg-slate-900 hover:text-lime-200 active:scale-95",
            )}
          >
            <BookOpen className="size-4" aria-hidden />
          </button>
        </div>

        <div className="relative z-0 flex min-h-0 flex-1 items-end justify-center overflow-hidden px-3 pb-1 pt-2">
          <div className="h-full max-h-full w-[85%] max-w-full">
            <PlantGrowthVisual
              progress={growth.progress}
              level={growth.level}
              species={unlocked}
              size="100%"
              showSpeciesName={false}
              showProgressLabel={false}
              bubbles={growth.bubbles}
              onClaim={handleClaimBubble}
            />
          </div>
        </div>

        <div className="relative z-20 mt-auto shrink-0 space-y-2.5 bg-slate-800/95 px-4 pt-2 pb-5 backdrop-blur-sm">
          <div className="space-y-1.5">
            <div
              className="relative h-2.5 overflow-hidden rounded-full bg-slate-950/70"
              role="progressbar"
              aria-valuenow={Math.round(shownProgress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Plant growth ${Math.round(shownProgress)}% · ${shownStage.label}`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-[width] duration-700 ease-out"
                style={{ width: `${shownProgress}%` }}
              />
              {PLANT_GROWTH_STAGES.map((stage) => (
                <span
                  key={stage.stage}
                  aria-hidden
                  className={cn(
                    "absolute top-0 bottom-0 w-px",
                    shownProgress >= stage.min
                      ? "bg-slate-950/35"
                      : "bg-slate-600/50",
                  )}
                  style={{ left: `${stage.min}%` }}
                />
              ))}
            </div>

            <div className="relative h-7">
              {PLANT_GROWTH_STAGES.map((stage) => {
                const reached = shownProgress >= stage.min
                const current = shownStage.stage === stage.stage
                return (
                  <div
                    key={stage.stage}
                    className="absolute top-0 -translate-x-1/2 text-center"
                    style={{ left: `${stage.min}%` }}
                  >
                    <span
                      className={cn(
                        "mx-auto mb-0.5 block size-1.5 rounded-full",
                        current
                          ? "bg-lime-300"
                          : reached
                            ? "bg-cyan-400/80"
                            : "bg-slate-600",
                      )}
                    />
                    <span
                      className={cn(
                        "block max-w-[3.25rem] truncate text-[9px] leading-tight tracking-wide",
                        current
                          ? "font-semibold text-lime-300"
                          : reached
                            ? "text-slate-400"
                            : "text-slate-600",
                      )}
                    >
                      {stage.shortLabel}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <Drawer open={albumOpen} onOpenChange={setAlbumOpen}>
        <DrawerContent
          id="plant-album-drawer"
          className="border-slate-700/80 bg-slate-950 text-slate-100"
        >
          <DrawerHeader className="gap-1 px-4 pb-2 text-left">
            <DrawerTitle className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
              Plant album
            </DrawerTitle>
            <DrawerDescription className="text-xs text-slate-500">
              Swipe to browse · mature forms unlock with level
            </DrawerDescription>
          </DrawerHeader>

          <div className="space-y-2.5 px-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1">
            <div
              ref={albumRef}
              onScroll={syncAlbumPage}
              className="overflow-x-auto overscroll-x-contain scroll-smooth px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <ul className="flex w-max snap-x snap-mandatory gap-2.5">
                {plants.map((species) => {
                  const speciesUnlocked =
                    Math.max(1, growth.level) >= species.unlockLevel
                  return (
                    <li
                      key={species.id}
                      className="w-[calc((min(100vw,430px)-2rem-1.875rem)/4)] shrink-0 snap-start"
                    >
                      <PlantSpeciesThumb
                        species={species}
                        unlocked={speciesUnlocked}
                        fill
                      />
                    </li>
                  )
                })}
              </ul>
            </div>

            {albumPageCount > 1 ? (
              <div
                className="flex items-center justify-center gap-1.5 px-4 pt-1"
                role="tablist"
                aria-label="Album page"
              >
                {Array.from({ length: albumPageCount }, (_, page) => {
                  const active = page === albumPage
                  return (
                    <button
                      key={page}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Album page ${page + 1}`}
                      onClick={() => scrollAlbumToPage(page)}
                      className={cn(
                        "rounded-full transition-[width,background-color] duration-300",
                        active
                          ? "h-1.5 w-4 bg-lime-300"
                          : "size-1.5 bg-slate-600 hover:bg-slate-500",
                      )}
                    />
                  )
                })}
              </div>
            ) : null}
          </div>
        </DrawerContent>
      </Drawer>
    </UserPageFrame>
  )
}
