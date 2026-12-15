"use client"

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Gauge, Search } from "lucide-react"
import { toast } from "sonner"

import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { MemberHeaderAvatar } from "@/components/user/member-header-avatar"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { useMemberStatus } from "@/components/user/member-status-context"
import { useSharedResource } from "@/hooks/use-shared-resource"
import { useWalletState } from "@/hooks/use-wallet-state"
import { cn } from "cn"
import { gardenResource, plantMarketResource } from "@/lib/member-data-warm"
import { type BoosterOffer } from "@/lib/mock/growth-offers"
import {
  getPackageOfferMetrics,
  rankPackageOffers,
} from "@/lib/mock/package-offers"
import {
  buildPlantPackageBoardsFromState,
  type PlantPackageBoard,
} from "@/lib/mock/milestone-plans"
import {
  expirePackageNotes,
  formatDuration,
  MIN_PACKAGE_PRICE,
  type WateringPackage,
} from "@/lib/mock/packages"
import { formatCountdown } from "@/lib/mock/plant"
import { type PlantSpecies } from "@/lib/mock/plant-species"
import {
  purchasePackage,
  type PlantMarketPurchase,
} from "@/lib/supabase/data"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const pesoWholeFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

function normalizePlantPackageName(name: string) {
  return name
    .trim()
    .replace(/\s+·\s+(?:mature|seed)$/i, "")
    .toLowerCase()
}

function PlantPackageCard({
  board,
  canStart,
  investmentRunning,
  balance,
  imageLoading,
  onStart,
}: {
  board: PlantPackageBoard
  canStart: boolean
  investmentRunning: boolean
  balance: number
  imageLoading: "eager" | "lazy"
  onStart: (pkg: WateringPackage) => void
}) {
  const pkg = board.pkg ? expirePackageNotes(board.pkg) : null
  const metrics = pkg
    ? getPackageOfferMetrics(pkg, MIN_PACKAGE_PRICE)
    : null
  const affordable = balance >= MIN_PACKAGE_PRICE
  const promo = pkg?.notes?.trim() || ""
  const plantName = board.species.name
  const shortfall = Math.max(0, MIN_PACKAGE_PRICE - balance)

  return (
    <article className="overflow-hidden bg-white shadow-[0_8px_24px_rgba(31,44,28,0.1)]">
      <div className="relative min-h-[12.5rem] overflow-hidden bg-[#dce8d0]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-[58%] bg-[radial-gradient(ellipse_at_70%_55%,rgba(255,255,255,0.55),transparent_70%)]"
        />
        <PlantMatureImage
          species={board.species}
          className="absolute right-1 bottom-0 z-0 h-[98%] w-auto max-w-[52%] drop-shadow-[0_14px_28px_rgba(15,23,42,0.35)]"
          loading={imageLoading}
          sizes="(max-width: 430px) 50vw, 220px"
        />
        <div
          aria-hidden
          className="absolute inset-y-0 left-0 z-10 w-[58%] bg-gradient-to-r from-[#f4f7f0] from-40% via-[#f4f7f0]/92 to-transparent"
        />
        <div className="relative z-20 flex min-h-[12.5rem] w-full flex-col items-start justify-center p-4">
          <div className="max-w-[55%] bg-white/95 px-3 py-2.5 shadow-sm">
            {promo ? (
              <p className="text-[11px] font-semibold tracking-[0.16em] text-lime-700 uppercase">
                {promo}
              </p>
            ) : null}
            <h3 className="mt-1 line-clamp-2 text-xl font-bold leading-tight text-slate-50">
              {plantName}
            </h3>
            {pkg ? (
              <p className="mt-1.5 text-sm font-medium text-slate-600">
                Ready in {formatDuration(pkg.durationMinutes)}
              </p>
            ) : null}
            {pkg && metrics ? (
              <>
                <p className="mt-3 font-mono text-4xl leading-none font-bold tabular-nums tracking-tight text-lime-700">
                  +{pkg.earningsPercent}%
                </p>
                <p className="mt-1.5 text-sm font-medium text-slate-600">
                  You earn back · from{" "}
                  {pesoWholeFormatter.format(metrics.price)}
                </p>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="space-y-2 bg-white px-3.5 py-3">
        {board.owned ? (
          <p className="text-center text-sm font-medium text-lime-800">
            You already have this plant
          </p>
        ) : !investmentRunning && pkg && metrics ? (
          <>
            <p className="text-sm text-slate-600">
              {affordable
                ? `Tap below to choose how much to invest (min ${pesoWholeFormatter.format(MIN_PACKAGE_PRICE)}).`
                : `You need ${pesoWholeFormatter.format(shortfall)} more in your wallet to start.`}
            </p>
            <Button
              type="button"
              size="sm"
              disabled={!canStart || !affordable}
              className={cn(
                "h-12 w-full rounded-none text-base font-semibold tracking-wide disabled:!cursor-not-allowed disabled:opacity-100",
                affordable
                  ? "bg-lime-400 text-slate-950 hover:bg-lime-300 disabled:!bg-slate-200 disabled:!text-slate-500"
                  : "bg-slate-100 text-slate-600",
              )}
              onClick={() => onStart(pkg)}
            >
              {affordable ? "Start growing" : "Not enough balance"}
            </Button>
          </>
        ) : null}

        {!board.owned && investmentRunning ? (
          <p className="text-sm text-slate-500">
            Finish your current plant first, then you can start a new one.
          </p>
        ) : null}
      </div>
    </article>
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
    <div className="space-y-4 bg-white p-4">
      <div className="flex items-start gap-3">
        <div className="relative size-14 shrink-0 overflow-hidden bg-lime-50">
          <PlantMatureImage species={species} className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-[0.14em] text-lime-700 uppercase">
            Plan active
          </p>
          <p className="truncate text-base font-semibold text-slate-900">
            {plan.packageName}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Growing in the background
          </p>
        </div>
      </div>

      {session ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <p className="text-slate-500">Growing</p>
            <p
              className="font-mono tabular-nums text-slate-700"
              aria-live="polite"
              aria-atomic="true"
            >
              {formatCountdown(session.remainingMs)}
            </p>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${plan.packageName} progress`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-lime-500 to-lime-400 transition-[width] duration-300 ease-linear"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            Harvest {pesoFormatter.format(plan.claimAmount)} when ready
          </p>
        </div>
      ) : null}

      {session && boosters.length > 0 ? (
        <div className="space-y-2 pt-3">
          <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
            Speed boosters
          </p>
          <ul className="space-y-2">
            {boosters.map((booster) => (
              <li key={booster.id}>
                <button
                  type="button"
                  onClick={() => onBoost(booster.id, species.id)}
                  className="flex w-full items-center gap-3 bg-slate-50 px-3 py-2.5 text-left transition-colors hover:bg-lime-50"
                >
                  <Gauge className="size-4 shrink-0 text-amber-600" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-900">
                      {booster.name}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Skip {Math.round(booster.speedUpFraction * 100)}% of
                      remaining time
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-lime-700">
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

function PackagePageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const reviveHandledRef = useRef<string | null>(null)
  const { canPerformActions } = useMemberStatus()
  const { refresh: refreshPlant } = useMemberPlant()
  const { wallet, loading: walletLoading, error: walletError } = useWalletState()
  const {
    data: market,
    error: marketResourceError,
    loading: marketLoading,
    refresh: refreshMarket,
  } = useSharedResource(plantMarketResource)
  const {
    data: gardenPurchases,
    error: gardenError,
    loading: gardenLoading,
    refresh: refreshGarden,
  } = useSharedResource(gardenResource)
  const balance = wallet?.deposit ?? 0
  const ownedSpeciesIds = useMemo(() => {
    // Dead plants are buyable again — only living / completed block repurchase.
    const ownedNames = new Set(
      (gardenPurchases ?? [])
        .filter((purchase) => !purchase.dead)
        .map(({ name }) => normalizePlantPackageName(name)),
    )
    return new Set(
      (market?.state.species ?? [])
        .filter((species) =>
          ownedNames.has(normalizePlantPackageName(species.name)),
        )
        .map(({ id }) => id),
    )
  }, [gardenPurchases, market])
  const boards = useMemo<PlantPackageBoard[]>(() => {
    if (!market) return []
    return buildPlantPackageBoardsFromState({
      species: market.state.species,
      templates: market.state.packages,
      level: market.state.level,
      progress: market.state.progress,
      currentSpeciesId: market.state.currentSpeciesId,
      ownedSpeciesIds,
    }).boards
  }, [market, ownedSpeciesIds])
  const boosters = market?.boosters ?? []
  const ready =
    Boolean(market && gardenPurchases) ||
    (!marketLoading && marketResourceError !== null) ||
    (!gardenLoading && gardenError !== null)
  const marketError = marketResourceError ?? gardenError
  const [activePlanOverride, setActivePlanOverride] = useState<
    PlantMarketPurchase | null | undefined
  >(undefined)
  const activePlan =
    activePlanOverride === undefined
      ? (market?.state.activePurchase ?? null)
      : activePlanOverride
  const [activeSession, setActiveSession] = useState<{
    remainingMs: number
    progress: number
  } | null>(null)
  const [pendingPackage, setPendingPackage] = useState<WateringPackage | null>(
    null,
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [investAmount, setInvestAmount] = useState(MIN_PACKAGE_PRICE)
  const [investDraft, setInvestDraft] = useState(String(MIN_PACKAGE_PRICE))
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [investing, setInvesting] = useState(false)
  const harvestToastFor = useRef<string | null>(null)

  const refresh = useCallback(async () => {
    setActivePlanOverride(undefined)
    await Promise.all([
      refreshGarden({ force: true }),
      refreshMarket({ force: true }),
    ])
  }, [refreshGarden, refreshMarket])

  const investStep = 50
  const investHardMax = Math.max(MIN_PACKAGE_PRICE, Math.floor(balance))
  const investSliderMax = Math.max(
    MIN_PACKAGE_PRICE,
    Math.floor(investHardMax / investStep) * investStep,
  )

  function clampExactInvestAmount(value: number, max = investHardMax) {
    const cappedMax = Math.max(MIN_PACKAGE_PRICE, max)
    const rounded = Math.round(value * 100) / 100
    return Math.min(cappedMax, Math.max(MIN_PACKAGE_PRICE, rounded))
  }

  function clampSliderInvestAmount(value: number, max = investSliderMax) {
    const cappedMax = Math.max(MIN_PACKAGE_PRICE, max)
    const stepped = Math.round(value / investStep) * investStep
    return Math.min(cappedMax, Math.max(MIN_PACKAGE_PRICE, stepped))
  }

  function setInvestSelection(value: number, source: "exact" | "slider") {
    const next =
      source === "slider"
        ? clampSliderInvestAmount(value)
        : clampExactInvestAmount(value)
    setInvestAmount(next)
    setInvestDraft(String(next))
  }

  // Cache Components keeps this route mounted via Activity after
  // router.replace("/user/plant"). Reset transient invest UI on hide so the
  // active-plan card can show when the user navigates back.
  useLayoutEffect(() => {
    return () => {
      setInvesting(false)
      setConfirmOpen(false)
      setPendingPackage(null)
      setActivePlanOverride(undefined)
    }
  }, [])

  useEffect(() => {
    if (!activePlan) {
      setActiveSession(null)
      return
    }

    let finished = false
    const updateSession = () => {
      if (finished) return
      const startedAt = Date.parse(activePlan.purchasedAt)
      const totalMs = activePlan.durationMinutes * 60_000
      const remainingMs = Math.max(0, startedAt + totalMs - Date.now())
      if (!Number.isFinite(startedAt) || remainingMs === 0) {
        finished = true
        setActivePlanOverride(null)
        setActiveSession(null)
        if (harvestToastFor.current !== activePlan.id) {
          harvestToastFor.current = activePlan.id
          toast.success("Harvest ready", {
            description: `${pesoFormatter.format(activePlan.claimAmount)} from "${activePlan.packageName}" is ready to claim.`,
            action: {
              label: "Claim",
              onClick: () => router.push("/user/plant"),
            },
          })
        }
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
  }, [activePlan, refresh, router])

  const ranked = useMemo(() => rankPackageOffers(boards), [boards])

  function openConfirm(pkg: WateringPackage) {
    if (!canPerformActions) return
    if (activePlan) {
      toast.error("Plan already running", {
        description: `"${activePlan.packageName}" is still growing. Wait for it to finish before starting another.`,
      })
      return
    }
    if (balance < MIN_PACKAGE_PRICE) {
      toast.error("Not enough deposit balance", {
        description: `Minimum investment is ${pesoFormatter.format(MIN_PACKAGE_PRICE)}. Balance ${pesoFormatter.format(balance)}.`,
        action: {
          label: "Deposit",
          onClick: () => router.push("/user/wallet/deposit"),
        },
      })
      return
    }
    const max = Math.max(MIN_PACKAGE_PRICE, Math.floor(balance))
    const suggested = clampExactInvestAmount(
      Number.isFinite(pkg.price) ? pkg.price : MIN_PACKAGE_PRICE,
      max,
    )
    setPendingPackage(pkg)
    setInvestAmount(suggested)
    setInvestDraft(String(suggested))
    setConfirmOpen(true)
  }

  useEffect(() => {
    if (!ready || marketError || walletLoading || !gardenPurchases) return
    const reviveName = searchParams.get("revive")?.trim()
    if (!reviveName) return
    const reviveKey = normalizePlantPackageName(reviveName)
    if (!reviveKey || reviveHandledRef.current === reviveKey) return

    const board = boards.find((item) => {
      if (!item.pkg) return false
      return (
        normalizePlantPackageName(item.species.name) === reviveKey ||
        normalizePlantPackageName(item.pkg.name) === reviveKey
      )
    })
    if (!board?.pkg) {
      reviveHandledRef.current = reviveKey
      toast.error("Could not revive this plant", {
        description: "No matching package is listed right now.",
      })
      router.replace("/user/package")
      return
    }

    const hasLivingCopy = gardenPurchases.some(
      (purchase) =>
        !purchase.dead &&
        normalizePlantPackageName(purchase.name) === reviveKey,
    )
    if (hasLivingCopy) {
      reviveHandledRef.current = reviveKey
      toast.error("Could not revive this plant", {
        description: "You already have a living copy in My Plant.",
      })
      router.replace("/user/package")
      return
    }

    reviveHandledRef.current = reviveKey
    setSearchQuery(board.species.name)
    openConfirm(board.pkg)
    router.replace("/user/package")
    // openConfirm closes over latest balance/activePlan; run once per revive key.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional revive bootstrap
  }, [
    boards,
    gardenPurchases,
    marketError,
    ready,
    router,
    searchParams,
    walletLoading,
  ])

  async function onConfirmStart() {
    if (!canPerformActions || investing) return
    if (!pendingPackage) return
    const parsed = Number(investDraft)
    const amount = Number.isFinite(parsed)
      ? clampExactInvestAmount(parsed)
      : investAmount
    if (amount < MIN_PACKAGE_PRICE || amount > balance) {
      toast.error("Invalid investment amount", {
        description: `Choose an amount between ${pesoFormatter.format(MIN_PACKAGE_PRICE)} and ${pesoFormatter.format(balance)}.`,
      })
      return
    }
    setInvestSelection(amount, "exact")
    const pkg = pendingPackage
    const metrics = getPackageOfferMetrics(pkg, amount)
    setInvesting(true)
    try {
      await purchasePackage(pkg.id, amount)
      setConfirmOpen(false)
      setPendingPackage(null)
      // Keep `investing` true through navigation so the active-plan card does
      // not flash here. Activity hide cleanup clears it for the return visit.
      // Sync plant context before replace so Plant paints the new session.
      await Promise.all([
        refreshPlant({ sync: true }),
        refreshMarket({ force: true }),
        refreshGarden({ force: true }),
      ])
      toast.success("Plan started", {
        description: `${pesoFormatter.format(metrics.price)} will become ${pesoFormatter.format(metrics.harvest)} in ${formatDuration(pkg.durationMinutes)}`,
      })
      router.replace("/user/plant")
    } catch (error) {
      setInvesting(false)
      toast.error("Could not start plan", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    }
  }

  function onBoost(boosterId: string, speciesId: number) {
    void boosterId
    void speciesId
    toast.error("Booster purchases are unavailable", {
      description:
        "This action will be enabled after database-backed booster operations are configured.",
    })
  }

  const investmentRunning =
    investing || activePlan !== null || activeSession !== null
  const currentBoard = boards.find((board) => board.isCurrent)
  const activeBoard =
    boards.find((board) => board.species.name === activePlan?.packageName) ??
    null
  const activeSpecies =
    activeBoard?.species ?? currentBoard?.species ?? boards[0]?.species
  const pendingMetrics = pendingPackage
    ? getPackageOfferMetrics(pendingPackage, investAmount)
    : null
  const showActivePlan = Boolean(activePlan && activeSpecies && !investing)
  const listedBoards = ranked.items
  const normalizedSearchQuery = searchQuery.trim().toLowerCase()
  const filteredBoards = normalizedSearchQuery
    ? listedBoards.filter(
        (board) =>
          board.species.name.toLowerCase().includes(normalizedSearchQuery) ||
          board.pkg?.name.toLowerCase().includes(normalizedSearchQuery),
      )
    : listedBoards

  return (
    <UserPageFrame
      bodyClassName="overflow-hidden bg-[#f4f7f0] text-slate-900"
      header={
        <UserPageHeader
          hideAvatar
          flush
          transparent={false}
          showBottomRule={false}
          className="!py-0"
          brand={<MemberHeaderAvatar srOnlyLabel="Buy Seeds" />}
        />
      }
    >
      {!ready ? (
        <p className="text-sm text-slate-500">Loading plans…</p>
      ) : marketError ? (
        <p className="text-sm text-rose-700" role="alert">
          Plant plans or garden ownership could not be loaded: {marketError}
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          {showActivePlan && activePlan && activeSpecies ? (
            <div className="shrink-0">
              <ActivePlanCard
                plan={activePlan}
                session={activeSession}
                species={activeSpecies}
                boosters={boosters.filter(
                  (offer) =>
                    offer.speciesId === null ||
                    offer.speciesId === activeSpecies.id,
                )}
                onBoost={onBoost}
                onViewPlant={() => router.push("/user/plant")}
              />
            </div>
          ) : null}

          {boards.length === 0 ? (
            <div className="bg-white px-4 py-8 text-center">
              <p className="text-base font-medium text-slate-800">
                No plants are available
              </p>
              <p className="mt-1.5 text-sm text-slate-500">
                There are no live plant packages right now. Check back later.
              </p>
            </div>
          ) : listedBoards.length === 0 ? null : (
            <>
              <section
                aria-label="Buy Seeds"
                className="shrink-0 space-y-2.5"
              >
                <h1 className="font-brand text-[1.75rem] font-bold leading-[1.1] tracking-tight text-slate-50">
                  Buy <span className="text-lime-700">Seeds</span>
                </h1>
                <p className="max-w-[20rem] text-[15px] leading-snug text-slate-500">
                  Choose a plant to grow. You invest once, then claim your
                  earnings when it is ready.
                </p>
              </section>
              <div className="relative shrink-0">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search plants"
                  aria-label="Search plants"
                  className="h-12 rounded-none border-0 bg-white py-3 pr-3 pl-9 text-base text-slate-50 shadow-[0_6px_18px_rgba(31,44,28,0.08)] placeholder:text-slate-600 focus-visible:ring-0"
                />
              </div>

              {filteredBoards.length === 0 ? (
                <p
                  className="bg-white px-4 py-8 text-center text-base text-slate-500"
                  role="status"
                >
                  No plants match “{searchQuery.trim()}”.
                </p>
              ) : (
                <ul className="member-page-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
                  {filteredBoards.map((board, index) => (
                    <li
                      key={board.species.id}
                      className="min-w-0 border-b border-[#c5d4bc] py-5 last:border-b-0 first:pt-0"
                    >
                      <PlantPackageCard
                        board={board}
                        canStart={
                          canPerformActions &&
                          !investmentRunning &&
                          !walletLoading &&
                          !walletError &&
                          !gardenLoading &&
                          !gardenError
                        }
                        investmentRunning={investmentRunning}
                        balance={balance}
                        imageLoading={index < 3 ? "eager" : "lazy"}
                        onStart={openConfirm}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      <Drawer
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open)
          if (!open) setPendingPackage(null)
        }}
      >
        <DrawerContent
          phoneFrame
          className="border-slate-700/80 bg-slate-950 text-slate-100 data-[vaul-drawer-direction=bottom]:max-h-[92vh]"
        >
          <DrawerHeader className="gap-0.5 px-5 pb-1 pt-1 text-left">
            <DrawerTitle className="text-lg font-semibold tracking-tight text-slate-50">
              {pendingPackage ? pendingPackage.name : "Grow"}
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              Choose investment amount and confirm.
            </DrawerDescription>
          </DrawerHeader>

          <div className="flex flex-col gap-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {pendingPackage && pendingMetrics ? (
              <div className="space-y-3">
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-base text-slate-500">₱</span>
                  <Input
                    id="invest-amount"
                    aria-label="Investment amount"
                    inputMode="decimal"
                    type="number"
                    min={MIN_PACKAGE_PRICE}
                    max={investHardMax}
                    step="0.01"
                    value={investDraft}
                    onChange={(event) => {
                      const raw = event.target.value
                      setInvestDraft(raw)
                      const parsed = Number(raw)
                      if (
                        raw.trim() !== "" &&
                        Number.isFinite(parsed) &&
                        parsed >= MIN_PACKAGE_PRICE &&
                        parsed <= investHardMax
                      ) {
                        setInvestAmount(Math.round(parsed * 100) / 100)
                      }
                    }}
                    onBlur={() => {
                      const parsed = Number(investDraft)
                      if (!Number.isFinite(parsed)) {
                        setInvestDraft(String(investAmount))
                        return
                      }
                      setInvestSelection(parsed, "exact")
                    }}
                    className="h-10 w-[8.5rem] border-0 bg-transparent px-0 text-center text-3xl font-bold tabular-nums text-slate-50 shadow-none placeholder:text-slate-600 [appearance:textfield] focus-visible:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                </div>

                <Slider
                  min={MIN_PACKAGE_PRICE}
                  max={investSliderMax}
                  step={investStep}
                  value={[
                    Math.min(
                      clampSliderInvestAmount(investAmount),
                      investSliderMax,
                    ),
                  ]}
                  onValueChange={(values) => {
                    const next = values[0]
                    if (typeof next === "number") {
                      setInvestSelection(next, "slider")
                    }
                  }}
                  disabled={investSliderMax <= MIN_PACKAGE_PRICE}
                  className="**:data-[slot=slider-track]:h-1.5 **:data-[slot=slider-thumb]:size-4"
                  aria-label="Investment amount"
                />

                {Number.isFinite(Number(investDraft)) &&
                Number(investDraft) > 0 &&
                Number(investDraft) < MIN_PACKAGE_PRICE ? (
                  <p className="text-center text-xs text-amber-300" role="status">
                    Min {pesoFormatter.format(MIN_PACKAGE_PRICE)}
                  </p>
                ) : null}
                {Number.isFinite(Number(investDraft)) &&
                Number(investDraft) > investHardMax ? (
                  <p className="text-center text-xs text-amber-300" role="status">
                    Max {pesoFormatter.format(investHardMax)}
                  </p>
                ) : null}

                <p className="text-center text-sm text-slate-300">
                  <span className="font-semibold tabular-nums text-lime-300">
                    +{pesoFormatter.format(pendingMetrics.profit)}
                  </span>
                  <span className="text-slate-500"> · </span>
                  <span className="tabular-nums text-slate-200">
                    {formatDuration(pendingMetrics.durationMinutes)}
                  </span>
                  <span className="text-slate-500"> · left </span>
                  <span className="tabular-nums text-slate-400">
                    {pesoFormatter.format(balance - pendingMetrics.price)}
                  </span>
                </p>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                disabled={investing}
                className="h-11 border-slate-700 bg-transparent text-base text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                onClick={() => {
                  setConfirmOpen(false)
                  setPendingPackage(null)
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={
                  !pendingPackage ||
                  !canPerformActions ||
                  investing ||
                  !Number.isFinite(Number(investDraft)) ||
                  Number(investDraft) < MIN_PACKAGE_PRICE ||
                  Number(investDraft) > investHardMax
                }
                className="h-11 bg-lime-400 text-base font-semibold text-slate-950 hover:bg-lime-300"
                onClick={() => void onConfirmStart()}
              >
                {investing ? "Starting…" : "Grow"}
              </Button>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </UserPageFrame>
  )
}

export default function PackagePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
          Loading packages…
        </div>
      }
    >
      <PackagePageContent />
    </Suspense>
  )
}
