"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Wallet } from "lucide-react"
import { toast } from "sonner"

import { PackageToolIcon } from "@/components/admin/package-tool-icon"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"
import { Button } from "@/components/ui/button"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { useMemberStatus } from "@/components/user/member-status-context"
import { useWalletState } from "@/hooks/use-wallet-state"
import { getPackageOfferMetrics } from "@/lib/mock/package-offers"
import {
  formatDuration,
  MIN_PACKAGE_PRICE,
  type WateringPackage,
} from "@/lib/mock/packages"
import {
  APP_DATA_UPDATED_EVENT,
  loadGrowthBundleQuote,
  loadPackages,
  loadPlantMilestoneQuote,
  loadPlantSpecies,
  purchasePlantMilestone,
  purchaseGrowthBundle,
  purchasePackage as purchasePackageFromDatabase,
  type PlantMilestoneQuote,
} from "@/lib/supabase/data"
import type { PlantSpecies } from "@/lib/mock/plant-species"
import {
  isMilestonePlanId,
  parseMilestonePlanId,
} from "@/lib/mock/milestone-plans"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

type BundleKind = "half" | "mature"

type BundleCheckout = {
  kind: "half" | "mature"
  speciesId: number
  speciesName: string
  name: string
  targetProgress: number
  price: number
}

function isBundleKind(value: string | null): value is BundleKind {
  return value === "half" || value === "mature"
}

function PackagePaymentContent() {
  const router = useRouter()
  const { canPerformActions } = useMemberStatus()
  const { refresh: refreshPlant } = useMemberPlant()
  const searchParams = useSearchParams()
  const packageId = searchParams.get("packageId")
  const amountParam = searchParams.get("amount")
  const bundleKind = searchParams.get("bundleKind")
  const speciesIdParam = searchParams.get("speciesId")
  const isBundleCheckout =
    searchParams.has("bundleKind") || searchParams.has("speciesId")
  const requestedAmount = Number(amountParam)

  const { wallet, loading: walletLoading, error: walletError } = useWalletState()
  const [ready, setReady] = useState(false)
  const [paying, setPaying] = useState(false)
  const [pkg, setPkg] = useState<WateringPackage | null>(null)
  const [milestone, setMilestone] = useState<PlantMilestoneQuote | null>(null)
  const [bundle, setBundle] = useState<BundleCheckout | null>(null)
  const [species, setSpecies] = useState<PlantSpecies[]>([])
  const [dataError, setDataError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function resolveCheckout() {
      setReady(false)
      setPkg(null)
      setMilestone(null)
      setBundle(null)
      setDataError(null)
      try {
        if (isBundleCheckout) {
          const speciesId = Number(speciesIdParam)
          if (
            !isBundleKind(bundleKind) ||
            !Number.isInteger(speciesId) ||
            speciesId <= 0
          ) {
            setDataError("This growth bundle link is invalid.")
          } else {
            const quote = await loadGrowthBundleQuote(speciesId, bundleKind)
            if (!active) return
            setBundle({
              kind: quote.kind,
              speciesId: quote.speciesId,
              speciesName: quote.speciesName,
              name: quote.name,
              targetProgress: quote.targetProgress,
              price: quote.price,
            })
          }
        } else if (packageId && isMilestonePlanId(packageId)) {
          const parsed = parseMilestonePlanId(packageId)
          if (!parsed) {
            setDataError("This milestone plan link is invalid.")
          } else {
            const [quote, plantCatalog] = await Promise.all([
              loadPlantMilestoneQuote(parsed.speciesId, parsed.target),
              loadPlantSpecies(),
            ])
            if (!active) return
            setPkg(quote.pkg)
            setMilestone(quote)
            setSpecies(plantCatalog)
          }
        } else {
          const [catalog, plantCatalog] = await Promise.all([
            loadPackages(),
            loadPlantSpecies(),
          ])
          if (!active) return
          setPkg(catalog.find((item) => item.id === packageId) ?? null)
          setSpecies(plantCatalog)
        }
      } catch (error) {
        if (active) {
          setDataError(
            error instanceof Error
              ? error.message
              : "Unable to load checkout data.",
          )
        }
      } finally {
        if (active) setReady(true)
      }
    }

    void Promise.resolve().then(resolveCheckout)
    window.addEventListener(APP_DATA_UPDATED_EVENT, resolveCheckout)
    return () => {
      active = false
      window.removeEventListener(APP_DATA_UPDATED_EVENT, resolveCheckout)
    }
  }, [bundleKind, isBundleCheckout, packageId, speciesIdParam])

  const walletBalance = wallet?.deposit ?? 0
  const walletBalanceLabel = "Deposit balance"
  const customInvestAmount =
    !bundle &&
    pkg &&
    Number.isFinite(requestedAmount) &&
    requestedAmount >= MIN_PACKAGE_PRICE
      ? requestedAmount
      : null
  const checkoutPrice =
    bundle?.price ?? customInvestAmount ?? pkg?.price ?? 0
  const packageMetrics = pkg
    ? getPackageOfferMetrics(pkg, customInvestAmount ?? undefined)
    : null
  const walletInsufficient = walletBalance < checkoutPrice

  const canPay = useMemo(() => {
    if (
      (!pkg && !bundle) ||
      !canPerformActions ||
      paying ||
      walletLoading ||
      Boolean(walletError)
    ) {
      return false
    }
    return walletBalance >= checkoutPrice
  }, [
    pkg,
    bundle,
    canPerformActions,
    paying,
    walletBalance,
    checkoutPrice,
    walletLoading,
    walletError,
  ])
  const checkoutName = bundle
    ? `${bundle.speciesName} · ${bundle.name}`
    : (pkg?.name ?? "")
  const checkoutSpecies = useMemo(() => {
    const speciesId = bundle?.speciesId ?? pkg?.speciesId
    return speciesId == null
      ? null
      : (species.find((plant) => plant.id === speciesId) ?? null)
  }, [bundle?.speciesId, pkg?.speciesId, species])

  async function onPay() {
    if (!canPerformActions) return
    if ((!pkg && !bundle) || paying) return

    if (walletBalance < checkoutPrice) {
      toast.error("Payment not accepted", {
        description: `You need ${pesoFormatter.format(checkoutPrice)}. ${walletBalanceLabel} ${pesoFormatter.format(walletBalance)}.`,
      })
      return
    }

    setPaying(true)
    try {
      if (bundle) {
        await purchaseGrowthBundle({
          speciesId: bundle.speciesId,
          kind: bundle.kind,
        })
        toast.success("Growth bundle applied", {
          description: `${bundle.speciesName} · ${bundle.name} · instantly grows to ${bundle.targetProgress}%.`,
        })
      } else if (milestone) {
        await purchasePlantMilestone({
          speciesId: milestone.speciesId,
          target: milestone.targetProgress,
        })
        toast.success("Plan started", {
          description: `"${milestone.pkg.name}" · grows ${formatDuration(milestone.pkg.durationMinutes)} · harvest ${pesoFormatter.format(milestone.claimAmount)}`,
        })
      } else if (pkg) {
        if (
          !Number.isFinite(checkoutPrice) ||
          checkoutPrice < MIN_PACKAGE_PRICE
        ) {
          toast.error("Invalid investment amount", {
            description: `Minimum investment is ${pesoFormatter.format(MIN_PACKAGE_PRICE)}.`,
          })
          return
        }
        await purchasePackageFromDatabase(pkg.id, checkoutPrice)
        const metrics = getPackageOfferMetrics(pkg, checkoutPrice)
        toast.success("Plan started", {
          description: `${pesoFormatter.format(metrics.price)} will become ${pesoFormatter.format(metrics.harvest)} in ${formatDuration(pkg.durationMinutes)}`,
        })
      } else {
        return
      }
      // Sync plant context before replace so Plant paints the new session.
      await refreshPlant({ sync: true })
      router.replace("/user/plant")
    } catch (error) {
      toast.error("Payment could not be completed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setPaying(false)
    }
  }

  return (
    <UserPageFrame
      withBottomNav={false}
      bodyClassName="min-h-0"
      header={
        <UserPageHeader
          title="Payment"
          backHref="/user/package"
          backLabel="Back to plans"
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      {!ready || walletLoading ? (
        <p className="text-sm text-slate-500">Loading payment…</p>
      ) : !pkg && !bundle ? (
        <div className="space-y-4 rounded-2xl bg-slate-800/50 px-4 py-8 text-center ring-1 ring-slate-700/60">
          <p className="text-sm font-medium text-slate-200">
            {isBundleCheckout ? "Bundle unavailable" : "Plan unavailable"}
          </p>
          <p className="text-xs text-slate-500">
            {dataError ??
              (isBundleCheckout
          ? "This bundle is not available. Choose a database-backed plan instead."
          : "This plan is missing or turned off. Pick another one.")}
          </p>
          <Button
            type="button"
            className="bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
            onClick={() => router.replace("/user/package")}
          >
            Back to plans
          </Button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          {walletError || dataError ? (
            <p className="shrink-0 text-sm text-rose-300" role="alert">
              Checkout data could not be loaded: {walletError ?? dataError}
            </p>
          ) : null}

          <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] bg-slate-800/70 ring-1 ring-slate-700/60">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(34,211,238,0.14),transparent_62%)]"
            />
            <div className="relative z-10 flex min-h-0 flex-1 items-end justify-center px-4 pb-2 pt-6">
              {bundle ? (
                <Image
                  src={
                    bundle.kind === "half"
                      ? "/icons/Half-Growth.png"
                      : "/icons/Instant-Growth.png"
                  }
                  alt=""
                  width={280}
                  height={280}
                  loading="eager"
                  className="h-full max-h-[22rem] w-auto max-w-[85%] object-contain drop-shadow-[0_16px_28px_rgba(0,0,0,0.4)]"
                  style={{
                    filter:
                      bundle.kind === "half"
                        ? "brightness(0) invert(1) sepia(1) saturate(8) hue-rotate(145deg)"
                        : "brightness(0) invert(1) sepia(1) saturate(8) hue-rotate(45deg)",
                  }}
                />
              ) : checkoutSpecies ? (
                <PlantMatureImage
                  species={checkoutSpecies}
                  className="h-full max-h-[22rem] w-auto max-w-[85%] drop-shadow-[0_16px_28px_rgba(0,0,0,0.4)]"
                  loading="eager"
                />
              ) : (
                <PackageToolIcon
                  imageSrc={pkg?.imageDataUrl}
                  className="h-full max-h-[18rem] w-auto max-w-[70%] rounded-none ring-0"
                />
              )}
            </div>
            <div className="relative z-10 shrink-0 space-y-1 px-4 pb-5 pt-2 text-center">
              <p className="truncate text-lg font-semibold tracking-tight text-slate-50">
                {checkoutName}
              </p>
              {bundle ? (
                <p className="text-[13px] text-slate-400">
                  Instant growth · to {bundle.targetProgress}%
                </p>
              ) : null}
            </div>
          </section>

          <div className="shrink-0 space-y-3 rounded-2xl bg-slate-800/60 p-4 ring-1 ring-slate-700/60">
            {pkg && packageMetrics ? (
              <p className="rounded-xl bg-slate-950/45 px-3 py-3 text-center text-[15px] leading-snug text-slate-200 ring-1 ring-slate-700/50">
                <span className="font-semibold tabular-nums text-slate-50">
                  {pesoFormatter.format(packageMetrics.price)}
                </span>
                {" will become "}
                <span className="font-semibold tabular-nums text-lime-300">
                  {pesoFormatter.format(packageMetrics.harvest)}
                </span>
                {" in "}
                <span className="font-semibold tabular-nums text-cyan-300">
                  {formatDuration(pkg.durationMinutes)}
                </span>
              </p>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium tracking-[0.14em] text-slate-400 uppercase">
                  Bundle amount
                </p>
                <p className="text-lg font-semibold tabular-nums text-lime-300">
                  {pesoFormatter.format(checkoutPrice)}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/45 px-3 py-2.5 ring-1 ring-slate-700/50">
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <Wallet className="size-3.5 text-emerald-400" aria-hidden />
                {walletBalanceLabel}
              </p>
              <p className="text-sm font-medium tabular-nums text-emerald-400">
                {pesoFormatter.format(walletBalance)}
              </p>
            </div>
            {!walletInsufficient && pkg ? (
              <p className="text-xs text-slate-500">
                After payment your balance will be{" "}
                <span className="tabular-nums text-slate-300">
                  {pesoFormatter.format(walletBalance - checkoutPrice)}
                </span>
                .
              </p>
            ) : null}
            {walletInsufficient ? (
              <div
                className="flex items-center justify-between gap-3 rounded-xl bg-rose-400/10 px-3 py-2.5 text-xs text-rose-200 ring-1 ring-rose-400/20"
                role="status"
              >
                <p>
                  Need {pesoFormatter.format(checkoutPrice - walletBalance)} more
                  to pay.
                </p>
                <Link
                  href="/user/wallet/deposit"
                  className="shrink-0 font-semibold text-lime-300 underline underline-offset-2 hover:text-lime-200"
                >
                  Deposit now
                </Link>
              </div>
            ) : null}
            {!walletInsufficient ? (
              <p className="text-xs text-slate-500">
                {bundle
                  ? "Paying with your deposit balance applies the bundle instantly."
                  : "Paying deducts the price now and starts your grow plan."}
              </p>
            ) : null}
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              className="h-11 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100"
              onClick={() => router.push("/user/package")}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!canPay}
              className="h-11 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300 disabled:!cursor-not-allowed disabled:!bg-slate-700 disabled:!text-slate-400 disabled:opacity-100"
              onClick={onPay}
            >
              {paying ? "Paying…" : bundle ? "Pay & apply bundle" : "Invest"}
            </Button>
          </div>
        </div>
      )}
    </UserPageFrame>
  )
}

export default function PackagePaymentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
          Loading payment…
        </div>
      }
    >
      <PackagePaymentContent />
    </Suspense>
  )
}
