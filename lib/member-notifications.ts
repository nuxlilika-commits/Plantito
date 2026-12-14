import type { WalletActivity } from "@/lib/mock/wallet"
import {
  careStageCopy,
  getPlantCareStage,
  isPlantDeadFromNeglect,
  type PlantCareStage,
} from "@/lib/plant-care"
import type { GardenStatus } from "@/lib/supabase/data"

export type MemberNotificationCategory = "wallet" | "garden"

export type MemberNotification = {
  id: string
  category: MemberNotificationCategory
  title: string
  body: string
  at: string
  /** Deep link used on the full notifications page. */
  href: string
}

type GardenPurchase = {
  id: string
  name: string
  purchasedAt: string
  dead: boolean
}

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

function formatAmount(amount: number) {
  return pesoFormatter.format(Math.abs(amount))
}

function walletNotifications(transactions: WalletActivity[]): MemberNotification[] {
  const items: MemberNotification[] = []

  for (const tx of transactions) {
    if (tx.kind !== "deposit" && tx.kind !== "withdrawal") continue
    if (tx.status !== "completed" && tx.status !== "rejected") continue

    const at = tx.details?.reviewedAt || tx.at
    const approved = tx.status === "completed"
    const amount = formatAmount(tx.amount)

    if (tx.kind === "deposit") {
      items.push({
        id: `wallet-deposit-${tx.id}`,
        category: "wallet",
        title: approved ? "Deposit approved" : "Deposit rejected",
        body: approved
          ? `${amount} was added to your wallet.`
          : `${amount} deposit was not approved.`,
        at,
        href: "/user/wallet",
      })
      continue
    }

    items.push({
      id: `wallet-withdrawal-${tx.id}`,
      category: "wallet",
      title: approved ? "Withdrawal approved" : "Withdrawal rejected",
      body: approved
        ? `${amount} withdrawal was approved.`
        : `${amount} withdrawal was not approved.`,
      at,
      href: "/user/wallet",
    })
  }

  return items
}

function gardenNotifications(
  purchases: GardenPurchase[],
  statuses: GardenStatus[],
  now: number | null,
): MemberNotification[] {
  const statusById = new Map(
    statuses.map((status) => [status.purchaseId, status]),
  )
  const items: MemberNotification[] = []

  for (const purchase of purchases) {
    const status = statusById.get(purchase.id)
    // Before client clock hydrates, only surface server-marked dead plants.
    const sealed =
      purchase.dead ||
      (now !== null &&
        isPlantDeadFromNeglect(
          purchase.id,
          purchase.purchasedAt,
          status,
          now,
        ))

    if (sealed) {
      items.push({
        id: `garden-dead-${purchase.id}`,
        category: "garden",
        title: `"${purchase.name}" died`,
        body: "Care was missed too long. Remove it on My Plant to plant again.",
        at: purchase.purchasedAt,
        href: "/user/plant",
      })
      continue
    }

    if (now === null) continue

    const stage = getPlantCareStage(
      purchase.id,
      purchase.purchasedAt,
      status,
      now,
    ) as Exclude<PlantCareStage, null> | null
    if (!stage) continue

    const copy = careStageCopy(stage)
    items.push({
      id: `garden-care-${purchase.id}-${stage}`,
      category: "garden",
      title: `${purchase.name} · ${copy.title}`,
      body: copy.body,
      at: status?.overlayDueAt || purchase.purchasedAt,
      href: "/user/plant",
    })
  }

  return items
}

/** Build the member inbox from wallet + garden sources (newest first). */
export function buildMemberNotifications(input: {
  transactions: WalletActivity[]
  purchases: GardenPurchase[]
  statuses: GardenStatus[]
  /** Client clock; omit until after mount to avoid prerender Date.now(). */
  now?: number | null
}): MemberNotification[] {
  const now = input.now ?? null
  return [
    ...walletNotifications(input.transactions),
    ...gardenNotifications(input.purchases, input.statuses, now),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id))
}

export function formatNotificationWhen(at: string, now?: number | null) {
  const timestamp = Date.parse(at)
  if (!Number.isFinite(timestamp)) return ""
  if (now == null) {
    return new Intl.DateTimeFormat("en-PH", {
      month: "short",
      day: "numeric",
    }).format(timestamp)
  }
  const deltaMs = Math.max(0, now - timestamp)
  const minutes = Math.floor(deltaMs / 60_000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
  }).format(timestamp)
}

const READ_IDS_STORAGE_KEY = "plantito.member-notifications.read-ids"
export const MEMBER_NOTIFICATIONS_READ_EVENT = "member-notifications-read"

/** Load locally marked-read notification ids (client only). */
export function loadReadNotificationIds(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.localStorage.getItem(READ_IDS_STORAGE_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((id): id is string => typeof id === "string"))
  } catch {
    return new Set()
  }
}

export function saveReadNotificationIds(ids: Set<string>) {
  if (typeof window === "undefined") return
  try {
    // Cap growth so localStorage stays small.
    const trimmed = [...ids].slice(-400)
    window.localStorage.setItem(READ_IDS_STORAGE_KEY, JSON.stringify(trimmed))
    window.dispatchEvent(new Event(MEMBER_NOTIFICATIONS_READ_EVENT))
  } catch {
    // Ignore quota / private-mode failures.
  }
}

/** Mark the given notification ids as read and persist. */
export function markNotificationIdsRead(
  current: Set<string>,
  ids: Iterable<string>,
): Set<string> {
  const next = new Set(current)
  for (const id of ids) next.add(id)
  saveReadNotificationIds(next)
  return next
}
