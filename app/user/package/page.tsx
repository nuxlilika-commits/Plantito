"use client"

import { Fragment, useCallback, useEffect, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Gauge, LockKeyhole } from "lucide-react"
import { toast } from "sonner"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberStatus } from "@/components/user/member-status-context"
import { useWalletState } from "@/hooks/use-wallet-state"
import { cn } from "cn"
import {
  canPurchaseBundle,
  priceForBundleFromPackages,
  type BoosterOffer,
  type BundleKind,
} from "@/lib/mock/growth-offers"
import {
  buildPlantPackageBoardsFromState,
  type PlantPackageBoard,
  type StageInvestment,
} from "@/lib/mock/milestone-plans"
import {
  formatDuration,
  formatEarningsPercent,
  type WateringPackage,
} from "@/lib/mock/packages"
import {
  claimAmountFromPackage,
  formatCountdown,
  growthPercentFromPackage,
} from "@/lib/mock/plant"
import { type PlantSpecies } from "@/lib/mock/plant-species"
import {
  APP_DATA_UPDATED_EVENT,
  loadBoosterOffers,
  loadGrowthBundles,
  loadUserPlantMarketState,
  type GrowthBundleOffer,
  type PlantMarketPurchase,
} from "@/lib/supabase/data"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function StageInvestmentRow({
  stage,
  canStart,
  onStart,
}: {
  stage: StageInvestment
  canStart: boolean
  onStart: (pkg: WateringPackage) => void
}) {
  const active = stage.status === "active"
  const pkg = stage.pkg

  return (
    <div className="flex items-center gap-3 rounded-xl bg-slate-900/55 px-3 py-2.5 ring-1 ring-slate-700/60">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-50">
          {stage.shortLabel}
        </p>
        {active && pkg ? (
          <p className="mt-0.5 truncate text-[11px] tabular-nums text-slate-500">
            {formatDuration(pkg.durationMinutes)} · Earn {pesoFormatter.format(claimAmountFromPackage(pkg))}
          </p>
        ) : null}
      </div>
      {active && pkg ? (
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!canStart}
            className="h-8 min-w-[4.5rem] bg-lime-400 px-3 font-medium text-slate-950 hover:bg-lime-300 disabled:!cursor-not-allowed disabled:!bg-slate-700 disabled:!text-slate-400 disabled:opacity-100"
            onClick={() => onStart(pkg)}
          >
            Invest {pesoFormatter.format(pkg.price)}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function PlantPackageCard({
  board,
  canStart,
  canPerformActions,
  investmentRunning,
  imageLoading,
  bundles,
  allowNextPlantBundle,
  onStart,
  onBuyBundle,
}: {
  board: PlantPackageBoard
  canStart: boolean
  canPerformActions: boolean
  investmentRunning: boolean
  imageLoading: "eager" | "lazy"
  bundles: GrowthBundleOffer[]
  allowNextPlantBundle: boolean
  onStart: (pkg: WateringPackage) => void
  onBuyBundle: (kind: BundleKind, speciesId: number) => void
}) {
  const activeStages = board.stages.filter(
    (s) => s.status === "active" && s.pkg !== null,
  )

  return (
    <div
      className={cn(
        "overflow-hidden bg-slate-800/70 ring-1 ring-slate-700/60",
        board.finished && !board.isCurrent && "opacity-80",
      )}
    >
      <div className="grid grid-cols-[38%_62%]">
        <div className="relative min-h-[9rem] self-stretch bg-slate-950/40 ring-1 ring-inset ring-slate-700/40">
          <div className="absolute inset-0 flex items-center justify-center p-3">
            <PlantMatureImage
              species={board.species}
              className="size-full max-w-[8rem]"
              loading={imageLoading}
            />
          </div>
          {!board.finished && !board.isCurrent ? (
            <span className="absolute top-2 left-2 z-10 rounded-full bg-amber-300/95 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-950 uppercase shadow-sm">
              Next
            </span>
          ) : null}
        </div>

        <div className="flex min-h-[9rem] min-w-0 flex-col justify-between gap-3 px-3.5 py-3.5">
          <div className="space-y-1">
            <p className="text-[11px] font-medium tracking-[0.14em] text-cyan-300 uppercase">
              Plant package
            </p>
            <p className="truncate text-lg font-semibold tracking-tight text-slate-50">
              {board.species.name}
            </p>
            <p className="text-xs text-slate-400">
              {board.finished
                ? `Finished plant · Lv ${board.species.unlockLevel}`
                : `Lv ${board.level} · ${board.stageLabel}`}
            </p>
            <p className="text-[11px] leading-relaxed text-slate-500">
              {board.species.description}
            </p>
          </div>

          <div className="space-y-2">
            {!board.finished ? (
              <div
                className="h-1.5 overflow-hidden rounded-full bg-slate-950/70"
                role="progressbar"
                aria-valuenow={Math.round(board.progress)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${board.species.name} growth ${Math.round(board.progress)}%`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-lime-400"
                  style={{ width: `${board.progress}%` }}
                />
              </div>
            ) : null}

          </div>
        </div>
      </div>

      {!board.finished && !investmentRunning ? (
        <div className="space-y-3 border-t border-slate-700/50 bg-slate-950/25 px-3 py-3">
          {activeStages.length > 0 ? (
            <ul className="space-y-2">
              {activeStages.map((stage) => (
                <li key={`${board.species.id}-${stage.stageKey}`}>
                  <StageInvestmentRow
                    stage={stage}
                    canStart={canStart}
                    onStart={onStart}
                  />
                </li>
              ))}
            </ul>
          ) : board.stages.some((stage) => stage.status === "active") ? (
            <p className="text-xs text-slate-500">
              Growth plans are not configured right now.
            </p>
          ) : null}

          {bundles.length > 0 ? (
            <div className="space-y-2">
              <p className="px-0.5 text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
                Instant bundles
              </p>
              <ul className="space-y-2">
                {bundles.map((bundle) => {
                  const price = bundle.price
                  const stageOk = canPurchaseBundle(
                    bundle.kind,
                    board.progress,
                  )
                  const plantEligible = board.isCurrent || allowNextPlantBundle
                  const enabled = canPerformActions && plantEligible && stageOk
                  const disabledHint = !plantEligible
                    ? "Finish your current plant at 100% first"
                    : !canPerformActions
                      ? "Account actions are unavailable"
                      : "Only while still on Seed stage"
                  return (
                    <li key={bundle.kind}>
                      <button
                        type="button"
                        disabled={!enabled}
                        onClick={() =>
                          onBuyBundle(bundle.kind, board.species.id)
                        }
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ring-1 transition-colors",
                          enabled
                            ? "bg-slate-900/70 ring-slate-700/70 hover:bg-slate-900 hover:ring-violet-400/30"
                            : "cursor-not-allowed bg-slate-950/40 opacity-55 ring-slate-800/60",
                        )}
                      >
                        <Image
                          src={
                            bundle.kind === "half"
                              ? "/icons/Half-Growth.png"
                              : "/icons/Instant-Growth.png"
                          }
                          alt=""
                          width={32}
                          height={32}
                          className="size-8 shrink-0 object-contain"
                          style={{
                            filter:
                              bundle.kind === "half"
                                ? "brightness(0) invert(1) sepia(1) saturate(8) hue-rotate(145deg)"
                                : "brightness(0) invert(1) sepia(1) saturate(8) hue-rotate(45deg)",
                          }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-slate-100">
                            {bundle.name}
                          </span>
                          <span className="block text-[11px] text-slate-500">
                            {enabled ? bundle.description : disabledHint}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-lime-300">
                          {pesoFormatter.format(price)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}

        </div>
      ) : null}
    </div>
  )
}

function ActivePlanCard({
  plan,
  session,
  species,
  boosters,
  onBoost,
  onViewPlant,
}: {
  plan: PlantMarketPurchase
  session: { remainingMs: number; progress: number } | null
  species: PlantSpecies
  boosters: BoosterOffer[]
  onBoost: (boosterId: string, speciesId: number) => void
  onViewPlant: () => void
}) {
  const progressPercent = session ? Math.round(session.progress * 100) : 0

  return (
    <div className="space-y-4 rounded-2xl bg-slate-800/60 p-4 ring-1 ring-slate-700/60">
      <div className="flex items-start gap-3">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-slate-950/60 ring-1 ring-slate-700/70">
          <PlantMatureImage species={species} className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-[0.14em] text-cyan-300 uppercase">
            Plan active
          </p>
          <p className="truncate text-base font-semibold text-slate-50">
            {plan.packageName}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {session ? "Growing in the background" : "Ready to harvest"}
          </p>
        </div>
      </div>

      {session ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <p className="text-slate-400">Growing</p>
            <p
              className="font-mono tabular-nums text-slate-300"
              aria-live="polite"
              aria-atomic="true"
            >
              {formatCountdown(session.remainingMs)}
            </p>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-slate-950/70"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${plan.packageName} progress`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-lime-400 transition-[width] duration-300 ease-linear"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Harvest {pesoFormatter.format(plan.claimAmount)} when chips appear
          </p>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          Harvest {pesoFormatter.format(plan.claimAmount)} on your plant.
        </p>
      )}

      {session && boosters.length > 0 ? (
        <div className="space-y-2 border-t border-slate-700/50 pt-3">
          <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
            Speed boosters
          </p>
          <ul className="space-y-2">
            {boosters.map((booster) => (
              <li key={booster.id}>
                <button
                  type="button"
                  onClick={() => onBoost(booster.id, species.id)}
                  className="flex w-full items-center gap-3 rounded-xl bg-slate-950/55 px-3 py-2.5 text-left ring-1 ring-slate-700/70 transition-colors hover:bg-slate-900 hover:ring-slate-600"
                >
                  <Gauge className="size-4 shrink-0 text-amber-300" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-100">
                      {booster.name}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Skip {Math.round(booster.speedUpFraction * 100)}% of
                      remaining time
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-lime-300">
                    {pesoFormatter.format(booster.price)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Button
        type="button"
        className="w-full bg-lime-400 text-slate-950 hover:bg-lime-300"
        onClick={onViewPlant}
      >
        Go to plant
      </Button>
    </div>
  )
}

function LockedPlantCard({ species }: { species: PlantSpecies }) {
  return (
    <div className="flex items-center gap-3 border border-dashed border-slate-700/70 bg-slate-950/35 p-4">
      <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-slate-950/60 ring-1 ring-slate-800">
        <PlantMatureImage
          species={species}
          className="size-full opacity-35 blur-[0.5px]"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70">
          <LockKeyhole
            className="size-3 text-slate-200"
            strokeWidth={2.25}
            aria-hidden
          />
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] text-slate-400 uppercase">
          <LockKeyhole className="size-3" aria-hidden />
          Next plant · Lv {species.unlockLevel} · locked
        </p>
        <p className="truncate text-base font-semibold text-slate-300">
          {species.name}
        </p>
      </div>
    </div>
  )
}

export default function PackagePage() {
  const router = useRouter()
  const { canPerformActions } = useMemberStatus()
  const { wallet, loading: walletLoading, error: walletError } = useWalletState()
  const balance = wallet?.deposit ?? 0
  const [boards, setBoards] = useState<PlantPackageBoard[]>([])
  const [bundlesByPlant, setBundlesByPlant] = useState<
    Record<number, GrowthBundleOffer[]>
  >({})
  const [boosters, setBoosters] = useState<Awaited<ReturnType<typeof loadBoosterOffers>>>([])
  const [nextPlant, setNextPlant] = useState<PlantSpecies | null>(null)
  const [ready, setReady] = useState(false)
  const [marketError, setMarketError] = useState<string | null>(null)
  const [activePlan, setActivePlan] = useState<PlantMarketPurchase | null>(null)
  const [activeSession, setActiveSession] = useState<{
    remainingMs: number
    progress: number
  } | null>(null)
  const [pendingPackage, setPendingPackage] = useState<WateringPackage | null>(
    null,
  )
  const [confirmOpen, setConfirmOpen] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const [state, growthBundles, boosterOffers] = await Promise.all([
        loadUserPlantMarketState(),
        loadGrowthBundles(),
        loadBoosterOffers(),
      ])
      const board = buildPlantPackageBoardsFromState({
        species: state.species,
        templates: state.packages,
        level: state.level,
        progress: state.progress,
        currentSpeciesId: state.currentSpeciesId,
      })
      setBoosters(boosterOffers)
      setBoards(board.boards)
      setNextPlant(board.nextPlant)
      setActivePlan(state.activePurchase)
      const nextBundles: Record<number, GrowthBundleOffer[]> = {}
      for (const bundle of growthBundles) {
        const price = priceForBundleFromPackages(
          bundle.kind,
          bundle.speciesId,
          state.packages,
        )
        if (price <= 0) continue
        nextBundles[bundle.speciesId] = [
          ...(nextBundles[bundle.speciesId] ?? []),
          { ...bundle, price },
        ]
      }
      setBundlesByPlant(nextBundles)
      setActiveSession(null)
      setMarketError(null)
    } catch (error) {
      setBoards([])
      setNextPlant(null)
      setBundlesByPlant({})
      setActivePlan(null)
      setActiveSession(null)
      setMarketError(
        error instanceof Error ? error.message : "Unable to load plant plans.",
      )
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refresh)
    const onDataUpdated = () => void refresh()
    window.addEventListener(APP_DATA_UPDATED_EVENT, onDataUpdated)
    return () => {
      window.removeEventListener(APP_DATA_UPDATED_EVENT, onDataUpdated)
    }
  }, [refresh])

  useEffect(() => {
    if (!activePlan) return

    let finished = false
    const updateSession = () => {
      if (finished) return
      const startedAt = Date.parse(activePlan.purchasedAt)
      const totalMs = activePlan.durationMinutes * 60_000
      const remainingMs = Math.max(0, startedAt + totalMs - Date.now())
      if (!Number.isFinite(startedAt) || remainingMs === 0) {
        finished = true
        setActiveSession(null)
        void refresh()
        return
      }
      setActiveSession({
        remainingMs,
        progress: Math.max(0, Math.min(1, 1 - remainingMs / totalMs)),
      })
    }
    const initialTimer = window.setTimeout(updateSession, 0)
    const id = window.setInterval(updateSession, 1000)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(id)
    }
  }, [activePlan, refresh])

  function openConfirm(pkg: WateringPackage) {
    if (!canPerformActions) return
    if (activePlan) {
      toast.error("Plan already running", {
        description: `"${activePlan.packageName}" is still growing. Wait for it to finish before starting another.`,
      })
      return
    }
    setPendingPackage(pkg)
    setConfirmOpen(true)
  }

  function onConfirmStart() {
    if (!canPerformActions) return
    if (!pendingPackage) return
    const id = pendingPackage.id
    setConfirmOpen(false)
    setPendingPackage(null)
    router.push(`/user/payment?packageId=${encodeURIComponent(id)}`)
  }

  function onBuyBundle(kind: BundleKind, speciesId: number) {
    if (!canPerformActions) return
    const params = new URLSearchParams({
      bundleKind: kind,
      speciesId: String(speciesId),
    })
    router.push(`/user/payment?${params.toString()}`)
  }

  function onBoost(boosterId: string, speciesId: number) {
    void boosterId
    void speciesId
    toast.error("Booster purchases are unavailable", {
      description:
        "This action will be enabled after database-backed booster operations are configured.",
    })
  }

  const locked =
    activePlan !== null ||
    walletLoading ||
    Boolean(walletError) ||
    Boolean(marketError)
  const investmentRunning = activePlan !== null || activeSession !== null
  const currentBoard = boards.find((board) => board.isCurrent)
  const currentSpecies = currentBoard?.species ?? boards[0]?.species
  const activePlanBoards = nextPlant
    ? boards.filter((board) => board.species.id !== nextPlant.id)
    : boards
  const showLockedNextPlant =
    nextPlant !== null &&
    !boards.some((board) => board.species.id === nextPlant.id)

  return (
    <UserPageFrame
      header={
        <UserPageHeader
          hideAvatar
          flush
          showBottomRule
          trailing={
            <div className="text-center">
              <p className="text-xs font-medium tracking-[0.14em] text-emerald-400/80 uppercase">
                Balance
              </p>
              <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-emerald-400 tabular-nums">
                {ready ? pesoFormatter.format(balance) : "—"}
              </p>
            </div>
          }
        />
      }
    >
      {!ready ? (
        <p className="text-sm text-slate-500">Loading plans…</p>
      ) : marketError ? (
        <p className="text-sm text-rose-300" role="alert">
          Plant plans could not be loaded: {marketError}
        </p>
      ) : locked && activePlan && currentSpecies ? (
        <div className="space-y-5">
          <ActivePlanCard
            plan={activePlan}
            session={activeSession}
            species={currentSpecies}
            boosters={boosters.filter(offer => offer.speciesId === null || offer.speciesId === currentSpecies.id)}
            onBoost={onBoost}
            onViewPlant={() => router.push("/user/plant")}
          />
          <ul>
            {activePlanBoards.map((board, index) => (
              <Fragment key={board.species.id}>
                <li
                  className="login-enter"
                  style={{ animationDelay: `${index * 40}ms` }}
                >
                  <PlantPackageCard
                    board={board}
                    canStart={false}
                    canPerformActions={canPerformActions}
                    investmentRunning={investmentRunning}
                    imageLoading={index < 3 ? "eager" : "lazy"}
                    bundles={bundlesByPlant[board.species.id] ?? []}
                    allowNextPlantBundle={
                      board.species.id === nextPlant?.id &&
                      (currentBoard?.progress ?? 0) >= 100
                    }
                    onStart={openConfirm}
                    onBuyBundle={onBuyBundle}
                  />
                </li>
                {board.isCurrent && showLockedNextPlant && nextPlant ? (
                  <li>
                    <LockedPlantCard species={nextPlant} />
                  </li>
                ) : null}
              </Fragment>
            ))}
          </ul>
        </div>
      ) : (
        <div className="space-y-5">
          {boards.length === 0 ? (
            <div className="rounded-2xl bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
              <p className="text-sm font-medium text-slate-200">
                No plants are available yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                The plant catalog is empty. Ask an administrator to configure
                the starter plants.
              </p>
            </div>
          ) : (
            <ul>
              {boards.map((board, index) => (
                <Fragment key={board.species.id}>
                  <li
                    className="login-enter"
                    style={{ animationDelay: `${index * 40}ms` }}
                  >
                    <PlantPackageCard
                      board={board}
                      canStart={canPerformActions && !board.finished}
                      canPerformActions={canPerformActions}
                      investmentRunning={investmentRunning}
                      imageLoading={index < 3 ? "eager" : "lazy"}
                      bundles={bundlesByPlant[board.species.id] ?? []}
                      allowNextPlantBundle={
                        board.species.id === nextPlant?.id &&
                        (currentBoard?.progress ?? 0) >= 100
                      }
                      onStart={openConfirm}
                      onBuyBundle={onBuyBundle}
                    />
                  </li>
                  {board.isCurrent && showLockedNextPlant && nextPlant ? (
                    <li>
                      <LockedPlantCard species={nextPlant} />
                    </li>
                  ) : null}
                </Fragment>
              ))}
            </ul>
          )}
        </div>
      )}

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open)
          if (!open) setPendingPackage(null)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-slate-50">
              Start plan?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              {pendingPackage ? (
                <>
                  Invest{" "}
                  <span className="font-mono text-lime-300">
                    {pesoFormatter.format(pendingPackage.price)}
                  </span>{" "}
                  in{" "}
                  <span className="font-medium text-slate-200">
                    {pendingPackage.name}
                  </span>
                  . Grows for {formatDuration(pendingPackage.durationMinutes)} ·
                  +{growthPercentFromPackage(pendingPackage)} exp · harvest{" "}
                  {pesoFormatter.format(claimAmountFromPackage(pendingPackage))}{" "}
                  ({formatEarningsPercent(pendingPackage.earningsPercent)}).
                </>
              ) : (
                "Continue to payment for this plan."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-950/50">
            <AlertDialogCancel className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!pendingPackage || !canPerformActions}
              className="bg-lime-400 text-slate-950 hover:bg-lime-300"
              onClick={(event) => {
                event.preventDefault()
                onConfirmStart()
              }}
            >
              Continue to payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </UserPageFrame>
  )
}
