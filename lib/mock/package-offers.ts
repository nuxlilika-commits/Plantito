import { claimAmountFromPackage } from "@/lib/mock/plant"
import type { WateringPackage as CatalogPackage } from "@/lib/mock/packages"

export type PackageOfferMetrics = {
  price: number
  harvest: number
  profit: number
  returnRate: number
  profitPerMinute: number
  durationMinutes: number
}

export function getPackageOfferMetrics(
  pkg: Pick<CatalogPackage, "price" | "earningsPercent" | "durationMinutes">,
  amount?: number,
): PackageOfferMetrics {
  const price =
    amount != null && Number.isFinite(amount)
      ? Math.max(0, amount)
      : Math.max(0, pkg.price)
  const harvest = claimAmountFromPackage({
    price,
    earningsPercent: pkg.earningsPercent,
  })
  const profit = Number((harvest - price).toFixed(2))
  const durationMinutes = Math.max(1, pkg.durationMinutes)
  return {
    price,
    harvest,
    profit,
    returnRate: price > 0 ? harvest / price : 0,
    profitPerMinute: profit / durationMinutes,
    durationMinutes,
  }
}

export function rankPackageOffers<T extends { pkg: CatalogPackage | null }>(
  items: T[],
): {
  items: T[]
  starterId: string | null
  bestValueId: string | null
  fastestId: string | null
} {
  const withPkg = items.filter(
    (item): item is T & { pkg: CatalogPackage } => item.pkg != null,
  )
  if (withPkg.length === 0) {
    return { items, starterId: null, bestValueId: null, fastestId: null }
  }

  const scored = withPkg.map((item) => ({
    item,
    metrics: getPackageOfferMetrics(item.pkg),
  }))

  const starter = [...scored].sort((left, right) => {
    if (left.metrics.durationMinutes !== right.metrics.durationMinutes) {
      return left.metrics.durationMinutes - right.metrics.durationMinutes
    }
    return left.metrics.price - right.metrics.price
  })[0]

  const bestValue = [...scored].sort((left, right) => {
    if (right.metrics.returnRate !== left.metrics.returnRate) {
      return right.metrics.returnRate - left.metrics.returnRate
    }
    if (right.metrics.profit !== left.metrics.profit) {
      return right.metrics.profit - left.metrics.profit
    }
    return left.metrics.durationMinutes - right.metrics.durationMinutes
  })[0]

  const fastest = [...scored].sort(
    (left, right) =>
      left.metrics.durationMinutes - right.metrics.durationMinutes ||
      left.metrics.price - right.metrics.price,
  )[0]

  const starterId = starter?.item.pkg.id ?? null
  const bestValueId =
    bestValue && bestValue.item.pkg.id !== starterId
      ? bestValue.item.pkg.id
      : bestValue?.metrics.returnRate > 1
        ? bestValue.item.pkg.id
        : null
  const fastestId =
    fastest &&
    fastest.item.pkg.id !== starterId &&
    fastest.item.pkg.id !== bestValueId
      ? fastest.item.pkg.id
      : null

  // Keep admin / catalog sequence — badges are computed separately.
  return { items, starterId, bestValueId, fastestId }
}
