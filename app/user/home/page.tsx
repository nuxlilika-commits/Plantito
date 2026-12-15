"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronRight, Sprout } from "lucide-react"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import { DailyCheckInCard } from "@/components/user/daily-checkin-card"
import { HomePromoCarousel } from "@/components/user/home-promo-carousel"
import { HomeReferralCard } from "@/components/user/home-referral-card"
import { MemberHeaderAvatar } from "@/components/user/member-header-avatar"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { useSharedResource } from "@/hooks/use-shared-resource"
import { useWalletState } from "@/hooks/use-wallet-state"
import {
  gardenResource,
  gardenStatusResource,
  plantMarketResource,
} from "@/lib/member-data-warm"
import { buildPlantPackageBoardsFromState } from "@/lib/mock/milestone-plans"
import { expirePackageNotes } from "@/lib/mock/packages"
import { formatCountdown } from "@/lib/mock/plant"
import type { PlantSkin } from "@/lib/mock/plant-species"
import {
  careStageCopy,
  getPlantCareStage,
  isPlantDeadFromNeglect,
} from "@/lib/plant-care"
import { syncDeadPlantsFromServer } from "@/lib/plant-death-sync"

const pesoCompactFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  notation: "compact",
  maximumFractionDigits: 1,
})

const pesoWholeFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

export default function UserHomePage() {
  const { wallet, loading: walletLoading, error: walletError } = useWalletState()
  const { plant, error: plantError } = useMemberPlant()
  const { data: market } = useSharedResource(plantMarketResource)
  const { data: ownedPlants, error: gardenError } =
    useSharedResource(gardenResource)
  const { data: gardenStatuses, error: gardenStatusError } =
    useSharedResource(gardenStatusResource)
  const [overlayNow, setOverlayNow] = useState<number | null>(null)

  useEffect(() => {
    const tick = () => setOverlayNow(Date.now())
    tick()
    const timer = window.setInterval(tick, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const firstName = wallet?.memberName?.trim().split(/\s+/)[0] || "Member"
  const sessions = plant?.activeSessions ?? []
  const primarySession = sessions[0] ?? null
  const claimableCount = plant?.harvestClaimableCount ?? 0
  const claimableAmount = plant?.harvestClaimableAmount ?? 0
  const planProgress = Math.round((primarySession?.progress ?? 0) * 100)
  const ownedPlantRows = useMemo(() => {
    const statusesByPurchase = new Map(
      (gardenStatuses ?? []).map((status) => [status.purchaseId, status]),
    )
    const species = plant?.species ?? []
    const byName = new Map<
      string,
      {
        id: string
        name: string
        purchasedAt: string
        imageUrl: string | undefined
        skin: PlantSkin
        statusLabel: string
        needsCare: boolean
        isGrowing: boolean
        growthProgressPercent: number
        remainingMs: number
      }
    >()

    // Dead/sealed plants stay in garden API for My Plant, but home shows
    // living owned plants only — same rule as Packages.
    for (const purchase of ownedPlants ?? []) {
      if (purchase.dead) continue
      const status = statusesByPurchase.get(purchase.id)
      if (
        overlayNow !== null &&
        isPlantDeadFromNeglect(
          purchase.id,
          purchase.purchasedAt,
          status,
          overlayNow,
        )
      ) {
        continue
      }

      const key = purchase.name.trim().toLowerCase()
      if (byName.has(key)) continue

      const matched = species.find(({ name }) => name === purchase.name)
      const stage =
        overlayNow === null
          ? null
          : getPlantCareStage(
              purchase.id,
              purchase.purchasedAt,
              status,
              overlayNow,
            )
      const care = stage ? careStageCopy(stage) : null
      const startedAt = Date.parse(purchase.purchasedAt)
      const durationMs = Math.max(0, purchase.durationMinutes) * 60_000
      const endsAt = startedAt + durationMs
      // Wait for client clock (`overlayNow`) before marking growth timers.
      const isGrowing =
        overlayNow !== null &&
        !purchase.completed &&
        Number.isFinite(startedAt) &&
        durationMs > 0 &&
        overlayNow < endsAt
      const remainingMs =
        isGrowing && overlayNow !== null
          ? Math.max(0, endsAt - overlayNow)
          : 0
      const growthProgressPercent =
        isGrowing && overlayNow !== null
          ? Math.max(
              0,
              Math.min(100, ((overlayNow - startedAt) / durationMs) * 100),
            )
          : purchase.completed
            ? 100
            : 0

      byName.set(key, {
        id: purchase.id,
        name: purchase.name,
        purchasedAt: purchase.purchasedAt,
        imageUrl: purchase.imageUrl || matched?.imageUrl || undefined,
        skin: matched?.skin ?? "Sprout",
        statusLabel: care?.title ?? (purchase.completed ? "Mature" : "Growing"),
        needsCare: Boolean(care),
        isGrowing,
        growthProgressPercent,
        remainingMs,
      })
    }

    return [...byName.values()].sort((a, b) => {
      const aGrowing = a.isGrowing ? 0 : 1
      const bGrowing = b.isGrowing ? 0 : 1
      if (aGrowing !== bGrowing) return aGrowing - bGrowing
      return (
        a.purchasedAt.localeCompare(b.purchasedAt) || a.id.localeCompare(b.id)
      )
    })
  }, [gardenStatuses, ownedPlants, overlayNow, plant?.species])

  // Same death sync as My Plant so sealed plants flip to `dead` and drop off.
  useEffect(() => {
    if (overlayNow === null || !ownedPlants?.length) return
    const statusById = new Map(
      (gardenStatuses ?? []).map((status) => [status.purchaseId, status]),
    )
    const neglected = ownedPlants.some(
      (purchase) =>
        !purchase.dead &&
        isPlantDeadFromNeglect(
          purchase.id,
          purchase.purchasedAt,
          statusById.get(purchase.id),
          overlayNow,
        ),
    )
    if (neglected) void syncDeadPlantsFromServer()
  }, [gardenStatuses, ownedPlants, overlayNow])
  const homeSubtitle = plantError
    ? "Garden updates are temporarily unavailable."
    : !plant
      ? "Checking on your garden..."
      : claimableCount > 0
        ? `${claimableCount} plant${claimableCount === 1 ? "" : "s"} ready to harvest.`
        : primarySession
          ? `${primarySession.purchase.packageName} is growing — keep caring for it.`
          : "Plant a seed, care for it daily, and claim what it earns."
  const promoBoards = useMemo(() => {
    if (!market) return []
    return buildPlantPackageBoardsFromState({
      species: market.state.species,
      templates: market.state.packages,
      level: market.state.level,
      progress: market.state.progress,
      currentSpeciesId: market.state.currentSpeciesId,
    }).boards
      .map((board) => {
        if (!board.pkg) return null
        const pkg = expirePackageNotes(board.pkg)
        if (!pkg.notes.trim()) return null
        return { ...board, pkg }
      })
      .filter((board): board is NonNullable<typeof board> => board != null)
  }, [market])

  return (
    <UserPageFrame
      gap="sm"
      bodyClassName="!pt-3 bg-[#f4f7f0] text-slate-900"
      header={
        <UserPageHeader
          hideAvatar
          flush
          transparent={false}
          showBottomRule={false}
          className="!py-0"
          brand={<MemberHeaderAvatar />}
        />
      }
    >
      <section aria-label="Welcome" className="space-y-2.5">
        <h1 className="font-brand text-[1.75rem] font-bold leading-[1.1] tracking-tight text-slate-50">
          Welcome back, <span className="text-lime-700">{firstName}</span>
        </h1>
        <p className="max-w-[20rem] text-[15px] leading-snug text-slate-500">
          {homeSubtitle}
        </p>
      </section>

      <section
        aria-label="Portfolio and referral"
        className="min-w-0 shrink-0 overflow-hidden border border-[#d1d5db] bg-white p-2 shadow-[0_4px_14px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-2 items-stretch">
          {walletLoading ? (
            <p
              className="col-span-2 px-3.5 py-3.5 text-sm text-slate-500"
              role="status"
            >
              Loading…
            </p>
          ) : walletError || !wallet ? (
            <p
              className="col-span-2 px-3.5 py-3.5 text-sm text-rose-600"
              role="alert"
            >
              Could not load.
            </p>
          ) : (
            <>
              <div className="flex min-h-[4.25rem] min-w-0 flex-col justify-center px-3.5 py-3.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Credits
                </p>
                <p
                  className="mt-1.5 truncate text-xl font-semibold leading-none tabular-nums text-slate-50"
                  title={pesoWholeFormatter.format(wallet.deposit)}
                >
                  {pesoCompactFormatter.format(wallet.deposit)}
                </p>
              </div>
              <div className="flex min-h-[4.25rem] min-w-0 flex-col justify-center border-l border-[#d1d5db] px-3.5 py-3.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Withdrawable
                </p>
                <p
                  className="mt-1.5 truncate text-xl font-semibold leading-none tabular-nums text-lime-700"
                  title={pesoWholeFormatter.format(wallet.earnings)}
                >
                  {pesoCompactFormatter.format(wallet.earnings)}
                </p>
              </div>
            </>
          )}
        </div>
        <div className="border-t border-[#d1d5db]">
          <HomeReferralCard />
        </div>
      </section>

      <HomePromoCarousel boards={promoBoards} />

      <DailyCheckInCard variant="simple" />

      {!plantError && (claimableCount > 0 || primarySession) ? (
        <section aria-label="Active plan">
          {claimableCount > 0 ? (
            <Link
              href="/user/plant"
              className="flex min-h-16 items-center gap-3 bg-lime-400 px-4 py-4 text-slate-950 transition-colors hover:bg-lime-300"
            >
              <span className="flex size-12 shrink-0 items-center justify-center bg-slate-950/10">
                <Sprout className="size-6" aria-hidden strokeWidth={2.25} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-950/70">
                  Harvest ready — tap to claim
                </span>
                <span className="mt-0.5 block truncate text-base font-semibold">
                  {claimableCount} plan{claimableCount === 1 ? "" : "s"} ·{" "}
                  {pesoWholeFormatter.format(claimableAmount)}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          ) : primarySession ? (
            <Link
              href="/user/plant"
              className="block bg-slate-800/80 px-4 py-4 transition-colors hover:bg-slate-800"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-300">
                    Growing now — open My Plant
                  </p>
                  <p className="mt-0.5 truncate text-base font-semibold text-slate-50">
                    {primarySession.purchase.packageName}
                  </p>
                </div>
                <p className="shrink-0 font-mono text-base tabular-nums text-cyan-300">
                  {formatCountdown(primarySession.remainingMs)}
                </p>
              </div>
              <div
                className="mt-3 h-2.5 overflow-hidden bg-slate-950"
                role="progressbar"
                aria-valuenow={planProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Active plan progress"
              >
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-[width] duration-700 ease-out"
                  style={{ width: `${planProgress}%` }}
                />
              </div>
              <p className="mt-2.5 text-sm text-slate-400">
                Claim{" "}
                {pesoWholeFormatter.format(
                  primarySession.purchase.claimAmount,
                )}{" "}
                when ready
                {sessions.length > 1
                  ? ` · +${sessions.length - 1} more`
                  : null}
              </p>
            </Link>
          ) : null}
        </section>
      ) : null}

      <section aria-label="My plants" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100">
            My plants
          </h2>
          <Link
            href="/user/plant"
            className="inline-flex min-h-10 items-center rounded-full bg-slate-950 px-3.5 py-1.5 text-sm font-medium text-slate-200 ring-1 ring-slate-800/80 transition-colors hover:bg-slate-900 hover:text-slate-50"
          >
            Open garden
          </Link>
        </div>

        {gardenError || gardenStatusError ? (
          <p className="text-base text-rose-300" role="alert">
            Could not load your plants.
          </p>
        ) : ownedPlants == null ? (
          <p className="text-base text-slate-400">Loading your plants…</p>
        ) : ownedPlantRows.length === 0 ? (
          <div className="bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
            <p className="text-base font-medium text-slate-200">
              No plants in your garden yet
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              Buy a seed and your plants will show up here.
            </p>
            <Link
              href="/user/package"
              className="mt-4 inline-flex min-h-11 items-center bg-lime-400 px-4 text-base font-semibold text-slate-950 transition-colors hover:bg-lime-300"
            >
              Buy Seeds
            </Link>
          </div>
        ) : (
          <ul className="overflow-hidden bg-slate-800/55">
            {ownedPlantRows.map((item) => (
              <li
                key={item.id}
                className="border-b border-slate-700/50 last:border-b-0"
              >
                <Link
                  href="/user/plant"
                  className="block px-3.5 py-3.5 transition-colors hover:bg-slate-800/70"
                >
                  <div className="flex min-h-10 items-center gap-3">
                    <span className="relative flex size-12 shrink-0 items-end justify-center overflow-hidden bg-slate-950/40">
                      <PlantMatureImage
                        species={{
                          name: item.name,
                          skin: item.skin,
                          imageUrl: item.imageUrl,
                        }}
                        sizes="48px"
                        className="h-11 w-auto max-w-full"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold text-slate-100">
                        {item.name}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-sm text-slate-400">
                        <span>{item.statusLabel}</span>
                        {item.isGrowing ? (
                          <span className="font-mono tabular-nums text-cyan-300">
                            {formatCountdown(item.remainingMs)}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    {item.needsCare ? (
                      <span className="shrink-0 text-sm font-semibold text-lime-300">
                        Needs care
                      </span>
                    ) : null}
                    <ChevronRight
                      className="size-5 shrink-0 text-slate-500"
                      aria-hidden
                    />
                  </div>
                  {item.isGrowing ? (
                    <div
                      className="relative mt-2.5 ml-[3.75rem] h-1.5 overflow-hidden bg-white ring-1 ring-lime-200/40"
                      role="progressbar"
                      aria-valuenow={Math.round(item.growthProgressPercent)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${item.name} growth progress`}
                    >
                      <div
                        aria-hidden
                        className="grow-progress-empty pointer-events-none absolute inset-0"
                      />
                      <div
                        className="relative h-full bg-lime-500 transition-[width] duration-700 ease-out"
                        style={{
                          width: `${item.growthProgressPercent}%`,
                        }}
                      />
                    </div>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </UserPageFrame>
  )
}
