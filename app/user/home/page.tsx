"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ChevronRight, Sprout } from "lucide-react"

import { PayYamanLogo } from "@/components/admin/pay-yaman-logo"
import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import { DailyCheckInCard } from "@/components/user/daily-checkin-card"
import { HomePromoCarousel } from "@/components/user/home-promo-carousel"
import { HomeReferralCard } from "@/components/user/home-referral-card"
import { MemberAvatar } from "@/components/user/member-avatar"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { useSharedResource } from "@/hooks/use-shared-resource"
import { useWalletState } from "@/hooks/use-wallet-state"
import type { WalletActivity } from "@/lib/mock/wallet"
import {
  gardenResource,
  gardenStatusResource,
  plantMarketResource,
} from "@/lib/member-data-warm"
import { buildPlantPackageBoardsFromState } from "@/lib/mock/milestone-plans"
import { expirePackageNotes } from "@/lib/mock/packages"
import { formatCountdown } from "@/lib/mock/plant"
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

function getPortfolioTotals(transactions: WalletActivity[]) {
  const completed = transactions.filter(
    (item) => item.status === "completed" && Number.isFinite(item.amount),
  )

  const invested = completed.reduce((total, item) => {
    if (item.kind !== "package") return total
    const recordedAmount = item.details?.investedAmount
    const amount =
      typeof recordedAmount === "number" && Number.isFinite(recordedAmount)
        ? Math.max(0, recordedAmount)
        : Math.abs(item.amount)
    return total + amount
  }, 0)

  const earnings = completed.reduce((total, item) => {
    if (item.kind !== "earning") return total
    const investedAmount = item.details?.investedAmount
    if (typeof investedAmount !== "number" || !Number.isFinite(investedAmount)) {
      return total
    }
    return total + Math.max(0, item.amount - investedAmount)
  }, 0)

  return { invested, earnings }
}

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
  const gardenPlants = useMemo(() => {
    const byName = new Map<
      string,
      {
        id: string
        name: string
        purchasedAt: string
        imageUrl: string | null
      }
    >()
    // Dead/sealed plants stay in garden API for My Plant, but must not
    // appear in home care — same rule as Packages (living only).
    for (const purchase of ownedPlants ?? []) {
      if (purchase.dead) continue
      const key = purchase.name.trim().toLowerCase()
      if (!byName.has(key)) {
        byName.set(key, {
          id: purchase.id,
          name: purchase.name,
          purchasedAt: purchase.purchasedAt,
          imageUrl: purchase.imageUrl,
        })
      }
    }
    return [...byName.values()]
  }, [ownedPlants])

  const careQueue = useMemo(() => {
    if (overlayNow === null) return []
    const statusesByPurchase = new Map(
      (gardenStatuses ?? []).map((status) => [status.purchaseId, status]),
    )
    const species = plant?.species ?? []
    return gardenPlants
      .map((purchase) => {
        const status = statusesByPurchase.get(purchase.id)
        // Match My Plant: once death grace expires, care tools are gone
        // (sealed) — do not list as "Needs water" etc.
        if (
          isPlantDeadFromNeglect(
            purchase.id,
            purchase.purchasedAt,
            status,
            overlayNow,
          )
        ) {
          return null
        }
        const stage = getPlantCareStage(
          purchase.id,
          purchase.purchasedAt,
          status,
          overlayNow,
        )
        if (!stage) return null
        const matched = species.find(({ name }) => name === purchase.name)
        return {
          id: purchase.id,
          name: purchase.name,
          stage,
          copy: careStageCopy(stage),
          skin: matched?.skin ?? "Sprout",
          imageUrl: purchase.imageUrl || matched?.imageUrl || undefined,
        }
      })
      .filter((item): item is NonNullable<typeof item> => item != null)
  }, [gardenPlants, gardenStatuses, overlayNow, plant?.species])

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
        ? `${claimableCount} plan${claimableCount === 1 ? "" : "s"} ready to harvest.`
        : primarySession
          ? `${primarySession.purchase.packageName} is growing.`
          : "Choose a plan to start growing your garden."
  const portfolioTotals = useMemo(
    () => getPortfolioTotals(wallet?.transactions ?? []),
    [wallet],
  )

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
      bodyClassName="!pt-3"
      header={
        <UserPageHeader
          hideAvatar
          flush
          transparent
          showBottomRule
          brand={
            <span className="inline-flex min-w-0 items-center gap-2.5">
              <PayYamanLogo className="size-9 shrink-0" />
              <PlantitoBrand size="md" tone="on-dark" />
            </span>
          }
          rightAction={
            <Link
              href="/user/profile"
              aria-label="Open profile"
              className="shrink-0 transition-opacity hover:opacity-90"
            >
              <MemberAvatar
                name={wallet?.memberName?.trim() || "Member"}
                src={wallet?.avatarUrl}
                fallback="icon"
                className="size-10 ring-1 ring-slate-600/70"
              />
            </Link>
          }
        />
      }
    >
      <section aria-label="Welcome">
        <h1 className="user-page-title text-white">
          <span className="text-lime-300">Welcome back,</span>{" "}
          {firstName}!
        </h1>
        <p className="user-page-lead mt-1 !text-slate-100">
          {homeSubtitle}
        </p>
      </section>

      <section
        aria-label="Portfolio and referral"
        className="min-w-0 shrink-0 overflow-hidden bg-slate-800/80"
      >
        <div className="grid grid-cols-2 items-stretch">
          {walletLoading ? (
            <p
              className="col-span-2 px-3 py-3 text-sm text-slate-500"
              role="status"
            >
              Loading…
            </p>
          ) : walletError || !wallet ? (
            <p
              className="col-span-2 px-3 py-3 text-sm text-rose-300"
              role="alert"
            >
              Could not load.
            </p>
          ) : (
            <>
              <Link
                href="/user/transaction"
                className="flex min-h-16 min-w-0 flex-col justify-center px-3 py-3.5 transition-colors hover:bg-slate-800"
              >
                <p className="text-xs font-semibold text-slate-400">
                  Invested
                </p>
                <p
                  className="mt-1.5 truncate text-lg font-semibold leading-none tabular-nums text-slate-50"
                  title={pesoWholeFormatter.format(portfolioTotals.invested)}
                >
                  {pesoCompactFormatter.format(portfolioTotals.invested)}
                </p>
              </Link>
              <Link
                href="/user/wallet"
                className="flex min-h-16 min-w-0 flex-col justify-center border-l border-slate-700/60 px-3 py-3.5 transition-colors hover:bg-slate-800"
              >
                <p className="text-xs font-semibold text-slate-400">
                  Earnings
                </p>
                <p
                  className="mt-1.5 truncate text-lg font-semibold leading-none tabular-nums text-lime-300"
                  title={pesoWholeFormatter.format(portfolioTotals.earnings)}
                >
                  {pesoCompactFormatter.format(portfolioTotals.earnings)}
                </p>
              </Link>
            </>
          )}
        </div>
        <div className="border-t border-slate-700/60">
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

      <section aria-label="Garden care" className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-100">
            Needs care
          </h2>
          <Link
            href="/user/plant"
            className="inline-flex min-h-10 items-center rounded-full bg-slate-950 px-3.5 py-1.5 text-sm font-medium text-slate-200 ring-1 ring-slate-800/80 transition-colors hover:bg-slate-900 hover:text-slate-50"
          >
            Visit plants
          </Link>
        </div>

        {gardenError || gardenStatusError ? (
          <p className="text-base text-rose-300" role="alert">
            Could not load garden care.
          </p>
        ) : ownedPlants == null || overlayNow === null ? (
          <p className="text-base text-slate-400">Checking your plants…</p>
        ) : gardenPlants.length === 0 ? (
          <div className="bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
            <p className="text-base font-medium text-slate-200">
              No plants in your garden yet
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              Buy a plan and care reminders for your plants will show up here.
            </p>
            <Link
              href="/user/package"
              className="mt-4 inline-flex min-h-11 items-center bg-lime-400 px-4 text-base font-semibold text-slate-950 transition-colors hover:bg-lime-300"
            >
              Buy Seeds
            </Link>
          </div>
        ) : careQueue.length === 0 ? (
          <div className="bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
            <p className="text-base font-medium text-slate-200">
              All plants look healthy
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              Come back when a plant needs water, trimming, or protection.
            </p>
          </div>
        ) : (
          <ul className="overflow-hidden bg-slate-800/55">
            {careQueue.map((item) => (
              <li
                key={item.id}
                className="border-b border-slate-700/50 last:border-b-0"
              >
                <Link
                  href="/user/plant"
                  className="flex min-h-16 items-center gap-3 px-3.5 py-3.5 transition-colors hover:bg-slate-800/70"
                >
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
                    <span className="mt-0.5 block text-sm text-slate-400">
                      {item.copy.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-lime-300">
                    {item.copy.action}
                  </span>
                  <ChevronRight
                    className="size-5 shrink-0 text-slate-500"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </UserPageFrame>
  )
}
