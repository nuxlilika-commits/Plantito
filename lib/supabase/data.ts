import {
  getSupabaseBrowserClient,
  getSupabaseUser,
} from "@/lib/supabase/client"
import { createId } from "@/lib/create-id"
import { getMemberPlantView, type MemberPlantSnapshot } from "@/lib/plant-state"
import type { BoosterOffer, BundleKind, BundleOffer } from "@/lib/mock/growth-offers"
import type { Deposit, DepositStatus } from "@/lib/mock/deposits"
import type { Member, MemberStatus } from "@/lib/mock/members"
import type { PaymentKind, PaymentMode } from "@/lib/mock/payment-modes"
import {
  formatGrowthBonus,
  MIN_PACKAGE_PRICE,
  type WateringPackage,
} from "@/lib/mock/packages"
import type { PlantSkin, PlantSpecies } from "@/lib/mock/plant-species"
import type { Withdrawal, WithdrawalStatus } from "@/lib/mock/withdrawals"
import type {
  WalletActivity,
  WalletActivityDetails,
  WalletState,
} from "@/lib/mock/wallet"

export const APP_DATA_UPDATED_EVENT = "plantito-app-data-updated"
export const PLANT_EARNINGS_AWARDED_EVENT = "plantito-plant-earnings-awarded"
export const PLANT_EARNINGS_PROGRESS_EVENT = "plantito-plant-earnings-progress"
const APP_DATA_CHANNEL_NAME = "plantito-app-data"

export type PlantEarningsAward = {
  purchaseId: string
  packageName: string
  amount: number
}

export type PlantEarningsProgress = {
  purchaseId: string
  packageName: string
  progressSeconds: number
  healthy: boolean
}

export type PlantOverlayKind = "pruning" | "pesticide" | "watering"

export type GardenOverlaySchedule = {
  overlayKind: PlantOverlayKind
  overlayDueAt: string
  resolvedAt: string
}

function broadcastAppDataUpdated() {
  if (typeof window === "undefined" || !("BroadcastChannel" in window)) return
  try {
    const channel = new BroadcastChannel(APP_DATA_CHANNEL_NAME)
    channel.postMessage({ revision: Date.now() })
    channel.close()
  } catch {
    // Broadcast updates are an enhancement; the local event is still reliable.
  }
}

/** In-flight plant snapshot; cleared on mutations so refresh cannot reuse stale data. */
let memberPlantRequest: Promise<{
  snapshot: MemberPlantSnapshot
  species: PlantSpecies[]
  receivedAt: number
}> | null = null

function notifyAppDataUpdated() {
  // Drop any in-flight snapshot so listeners refetch post-mutation data.
  memberPlantRequest = null
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(APP_DATA_UPDATED_EVENT))
    broadcastAppDataUpdated()
  }
}

type ProfileRow = {
  id: string
  username: string
  display_name: string
  phone: string | null
  avatar_url: string | null
  role: "member" | "admin"
  status: string
  created_at: string
  last_active_at: string | null
}

export function normalizeMemberStatus(status: string): MemberStatus {
  if (status === "pending") return "inactive"
  if (status === "active" || status === "inactive" || status === "suspended") {
    return status
  }
  throw new Error("Member account status is invalid.")
}

type WalletRow = {
  user_id: string
  deposit_balance: number
  earnings_balance: number
}

export type AuthenticatedWalletState = WalletState & {
  email: string
  phone: string
  status: MemberStatus
  joinedAt: string
}

export type PlantMarketPurchase = {
  id: string
  packageName: string
  claimAmount: number
  price: number
  growthPercent: number
  durationMinutes: number
  purchasedAt: string
}

export type UserPlantMarketState = {
  species: PlantSpecies[]
  packages: WateringPackage[]
  level: number
  progress: number
  currentSpeciesId: number | null
  /** Still-growing purchase, if any. */
  activePurchase: PlantMarketPurchase | null
  /** Countdown for `activePurchase`; null when nothing is growing. */
  activeSession: { remainingMs: number; progress: number } | null
}

export type PlantMilestoneQuote = {
  pkg: WateringPackage
  speciesId: number
  plantLevel: number
  currentProgress: number
  targetProgress: number
  advancesSpecies: boolean
  claimAmount: number
}

export type GrowthBundleOffer = BundleOffer & {
  speciesId: number
  price: number
}

export type GrowthBundleQuote = {
  kind: BundleKind
  speciesId: number
  speciesName: string
  name: string
  description: string
  targetProgress: number
  currentProgress: number
  advancesSpecies: boolean
  price: number
}

export type WithdrawalScheduleMode = "everyday" | "specific" | "target"
export type WithdrawalWeekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday"

export type WithdrawalSchedule = {
  isOpen: boolean
  mode: WithdrawalScheduleMode
  availableWeekdays: WithdrawalWeekday[]
  targetDate: string | null
}

export type UserAuthSession = {
  id: string
  createdAt: string
  refreshedAt: string | null
  userAgent: string | null
  isCurrent: boolean
}

const DEFAULT_WITHDRAWAL_SCHEDULE: WithdrawalSchedule = {
  isOpen: true,
  mode: "specific",
  availableWeekdays: ["monday", "wednesday", "friday"],
  targetDate: null,
}

type DepositRequestJoin = {
  payment_method_name: string | null
  note: string | null
  requested_at: string | null
  reviewed_at: string | null
}

type WithdrawalRequestJoin = {
  payout_method_name: string | null
  account_name: string | null
  account_number: string | null
  note: string | null
  requested_at: string | null
  reviewed_at: string | null
}

type PlantPurchaseJoin = {
  package_name: string | null
  duration_minutes: number | null
  earnings_percent: number | null
  claim_amount: number | null
  price: number | null
}

type TransactionRow = {
  id: string
  kind: WalletActivity["kind"]
  label: string
  amount: number
  fee: number
  status: WalletActivity["status"]
  created_at: string
  deposit_requests?: DepositRequestJoin | DepositRequestJoin[] | null
  withdrawal_requests?: WithdrawalRequestJoin | WithdrawalRequestJoin[] | null
  plant_purchases?: PlantPurchaseJoin | PlantPurchaseJoin[] | null
}

function oneRelated<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

function mapTransactionDetails(row: TransactionRow): WalletActivityDetails | undefined {
  const deposit = oneRelated(row.deposit_requests)
  const withdrawal = oneRelated(row.withdrawal_requests)
  const purchase = oneRelated(row.plant_purchases)

  const details: WalletActivityDetails = {}
  if (deposit) {
    details.method = deposit.payment_method_name
    details.note = deposit.note
    details.requestedAt = deposit.requested_at
    details.reviewedAt = deposit.reviewed_at
  }
  if (withdrawal) {
    details.method = withdrawal.payout_method_name
    details.accountName = withdrawal.account_name
    details.accountNumber = withdrawal.account_number
    details.note = withdrawal.note
    details.requestedAt = withdrawal.requested_at
    details.reviewedAt = withdrawal.reviewed_at
  }
  if (purchase) {
    details.packageName = purchase.package_name
    details.durationMinutes =
      purchase.duration_minutes == null
        ? null
        : Number(purchase.duration_minutes)
    details.earningsPercent =
      purchase.earnings_percent == null
        ? null
        : Number(purchase.earnings_percent)
    details.claimAmount =
      purchase.claim_amount == null ? null : Number(purchase.claim_amount)
    details.investedAmount =
      purchase.price == null ? null : Number(purchase.price)
  }

  return Object.values(details).some((value) => value != null && value !== "")
    ? details
    : undefined
}

const WALLET_TRANSACTION_SELECT = `
  id,
  kind,
  label,
  amount,
  fee,
  status,
  created_at,
  deposit_requests ( payment_method_name, note, requested_at, reviewed_at ),
  withdrawal_requests ( payout_method_name, account_name, account_number, note, requested_at, reviewed_at ),
  plant_purchases ( package_name, duration_minutes, earnings_percent, claim_amount, price )
`.replace(/\s+/g, " ").trim()

function raiseIfError(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

type AuthenticatedUserContext = {
  supabase: ReturnType<typeof getSupabaseBrowserClient>
  userId: string
  email: string
}

async function getAuthenticatedUserId(): Promise<AuthenticatedUserContext> {
  const supabase = getSupabaseBrowserClient()
  const { data, error } = await getSupabaseUser()
  raiseIfError(error)
  if (!data.user) throw new Error("You must be signed in to access this data.")
  return { supabase, userId: data.user.id, email: data.user.email ?? "" }
}

function mapTransaction(row: TransactionRow): WalletActivity {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    amount: Number(row.amount),
    fee: Number(row.fee),
    status: row.status,
    at: row.created_at,
    details: mapTransactionDetails(row),
  }
}

export async function updateMemberProfile(input: {
  displayName: string
  phone: string
  avatarUrl?: string | null
}) {
  const displayName = input.displayName.trim()
  if (!displayName || displayName.length > 100) {
    throw new Error("Enter a display name between 1 and 100 characters.")
  }
  const phone = input.phone.trim()
  if (phone.length > 30) {
    throw new Error("Phone number is too long.")
  }

  const { supabase, userId } = await getAuthenticatedUserId()
  const patch: {
    display_name: string
    phone: string | null
    avatar_url?: string | null
  } = {
    display_name: displayName,
    phone: phone || null,
  }
  if (input.avatarUrl !== undefined) {
    patch.avatar_url = input.avatarUrl?.trim() || null
  }
  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId)
  raiseIfError(error)
  notifyAppDataUpdated()
}

const PROFILE_AVATAR_MAX_BYTES = 5 * 1024 * 1024
const PROFILE_AVATAR_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
] as const

export async function uploadMemberAvatar(file: File): Promise<string> {
  if (!PROFILE_AVATAR_TYPES.includes(file.type as (typeof PROFILE_AVATAR_TYPES)[number])) {
    throw new Error("Choose a JPEG, PNG, WebP, GIF, or AVIF photo.")
  }
  if (file.size > PROFILE_AVATAR_MAX_BYTES) {
    throw new Error("Profile photos must be 5 MB or smaller.")
  }

  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  }
  const { supabase, userId } = await getAuthenticatedUserId()
  const path = `${userId}/avatar.${extensions[file.type]}`
  const { data, error } = await supabase.storage
    .from("profile-avatars")
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: true,
    })
  raiseIfError(error)
  if (!data?.path) {
    throw new Error("Avatar upload did not return a file path.")
  }
  const publicUrl = supabase.storage
    .from("profile-avatars")
    .getPublicUrl(data.path).data.publicUrl
  // Bust CDN/browser cache after replace.
  return `${publicUrl}?v=${Date.now()}`
}

export async function loadWalletState(): Promise<AuthenticatedWalletState> {
  const { supabase, userId, email } = await getAuthenticatedUserId()
  const [profileResult, walletResult, transactionsResult] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, username, display_name, phone, avatar_url, role, status, created_at, last_active_at",
      )
      .eq("id", userId)
      .single(),
    supabase
      .from("wallet_accounts")
      .select("user_id, deposit_balance, earnings_balance")
      .eq("user_id", userId)
      .single(),
    supabase
      .from("wallet_transactions")
      .select(WALLET_TRANSACTION_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
  ])
  raiseIfError(profileResult.error)
  raiseIfError(walletResult.error)
  raiseIfError(transactionsResult.error)

  const profile = profileResult.data as ProfileRow
  const wallet = walletResult.data as WalletRow
  return {
    memberName: profile.display_name,
    username: profile.username,
    accountId: profile.id,
    avatarUrl: profile.avatar_url,
    email,
    phone: profile.phone ?? "",
    status: normalizeMemberStatus(profile.status),
    joinedAt: profile.created_at,
    deposit: Number(wallet.deposit_balance),
    earnings: Number(wallet.earnings_balance),
    transactions: ((transactionsResult.data ?? []) as unknown as TransactionRow[]).map(
      mapTransaction,
    ),
  }
}

export async function loadWalletTransactions(): Promise<WalletActivity[]> {
  const { supabase, userId } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("wallet_transactions")
    .select(WALLET_TRANSACTION_SELECT)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
  raiseIfError(error)
  return ((data ?? []) as unknown as TransactionRow[]).map(mapTransaction)
}

const DEPOSIT_RECEIPT_MAX_BYTES = 10 * 1024 * 1024

function guessImageMime(file: File): string {
  if (file.type && file.type !== "application/octet-stream") return file.type
  const name = file.name.toLowerCase()
  if (name.endsWith(".png")) return "image/png"
  if (name.endsWith(".webp")) return "image/webp"
  if (name.endsWith(".gif")) return "image/gif"
  if (name.endsWith(".avif")) return "image/avif"
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg"
  return "image/jpeg"
}

export async function uploadDepositReceipt(file: File): Promise<string> {
  const { prepareUploadImage } = await import("@/lib/image/prepare-upload-image")
  const prepared = await prepareUploadImage(file)
  const mime = guessImageMime(prepared)
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
  ]
  if (!allowedTypes.includes(mime)) {
    throw new Error("Choose a JPEG, PNG, WebP, GIF, or AVIF receipt image.")
  }
  if (prepared.size > DEPOSIT_RECEIPT_MAX_BYTES) {
    throw new Error("Receipt images must be 10 MB or smaller.")
  }

  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  }
  const { supabase, userId } = await getAuthenticatedUserId()
  const path = `${userId}/${createId()}.${extensions[mime]}`
  const { data, error } = await supabase.storage
    .from("deposit-receipts")
    .upload(path, prepared, {
      cacheControl: "31536000",
      contentType: mime,
      upsert: false,
    })
  if (error) {
    const message = error.message || "Receipt upload failed."
    if (/failed to fetch/i.test(message)) {
      throw new Error(
        "Could not upload the receipt. Check your connection and try again with a clearer, smaller photo.",
      )
    }
    throw new Error(message)
  }
  if (!data?.path) {
    throw new Error("Receipt upload did not return a file path.")
  }
  // Store the private object path; viewers resolve a short-lived signed URL.
  return data.path
}

const DEPOSIT_RECEIPT_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[^/?#]+$/i

export function depositReceiptObjectPath(stored: string | null | undefined) {
  const value = stored?.trim()
  if (!value) return null
  if (DEPOSIT_RECEIPT_PATH_RE.test(value)) return value
  const match = value.match(/deposit-receipts\/([^?#]+)/i)
  if (!match?.[1]) return null
  const path = decodeURIComponent(match[1])
  return DEPOSIT_RECEIPT_PATH_RE.test(path) ? path : null
}

async function signedDepositReceiptUrls(paths: string[]) {
  const unique = Array.from(new Set(paths.filter(Boolean)))
  if (unique.length === 0) return new Map<string, string>()

  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.storage
    .from("deposit-receipts")
    .createSignedUrls(unique, 60 * 60)
  raiseIfError(error)

  const signed = new Map<string, string>()
  for (const row of data ?? []) {
    if (row.path && row.signedUrl && !row.error) {
      signed.set(row.path, row.signedUrl)
    }
  }
  return signed
}

export type WalletRequestKind = "deposit" | "withdrawal"

export type WalletRequestGate = {
  kind: WalletRequestKind
  pendingCount: number
  maxPending: number
  cooldownSeconds: number
  secondsRemaining: number
  canSubmit: boolean
}

export async function loadWalletRequestGate(
  kind: WalletRequestKind,
): Promise<WalletRequestGate> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_wallet_request_gate", {
    p_kind: kind,
  })
  raiseIfError(error)
  const row = (data ?? {}) as Partial<WalletRequestGate>
  const pendingCount = Number(row.pendingCount ?? 0)
  const maxPending = Number(row.maxPending ?? 3)
  const cooldownSeconds = Number(row.cooldownSeconds ?? 300)
  const secondsRemaining = Number(row.secondsRemaining ?? 0)
  return {
    kind,
    pendingCount,
    maxPending,
    cooldownSeconds,
    secondsRemaining,
    canSubmit: pendingCount < maxPending && secondsRemaining <= 0,
  }
}

export async function requestDeposit(input: {
  amount: number
  paymentMethodId: string
  receiptUrl: string
}) {
  const { supabase } = await getAuthenticatedUserId()
  const receiptPath =
    depositReceiptObjectPath(input.receiptUrl) ?? input.receiptUrl.trim()
  if (!receiptPath) {
    throw new Error("Deposit receipt is required.")
  }
  const { data, error } = await supabase.rpc("user_request_deposit", {
    p_amount: input.amount,
    p_payment_method_id: input.paymentMethodId,
    p_reference: "",
    p_receipt_url: receiptPath,
  })
  raiseIfError(error)
  if (!data) throw new Error("Deposit request could not be created.")
  notifyAppDataUpdated()
  return String(data)
}

export async function loadWithdrawalSchedule(): Promise<WithdrawalSchedule> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("withdrawal_schedule_settings")
    .select("is_open, schedule_mode, available_weekdays, target_date")
    .eq("id", 1)
    .maybeSingle()
  raiseIfError(error)
  if (!data) return { ...DEFAULT_WITHDRAWAL_SCHEDULE }

  const row = data as {
    is_open: boolean
    schedule_mode: WithdrawalScheduleMode
    available_weekdays: WithdrawalWeekday[]
    target_date: string | null
  }
  return {
    isOpen: row.is_open,
    mode: row.schedule_mode,
    availableWeekdays: row.available_weekdays,
    targetDate: row.target_date,
  }
}

export async function saveWithdrawalSchedule(schedule: WithdrawalSchedule) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.from("withdrawal_schedule_settings").upsert(
    {
      id: 1,
      is_open: schedule.isOpen,
      schedule_mode: schedule.mode,
      available_weekdays: schedule.availableWeekdays,
      target_date: schedule.targetDate,
    },
    { onConflict: "id" },
  )
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function loadMyAuthSessions(): Promise<UserAuthSession[]> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("list_my_auth_sessions")
  raiseIfError(error)
  return ((data ?? []) as {
    session_id: string
    created_at: string
    refreshed_at: string | null
    user_agent: string | null
    is_current: boolean
  }[]).map((row) => ({
    id: row.session_id,
    createdAt: row.created_at,
    refreshedAt: row.refreshed_at,
    userAgent: row.user_agent,
    isCurrent: row.is_current,
  }))
}

export async function revokeMyAuthSession(sessionId: string) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.rpc("revoke_my_auth_session", {
    p_session_id: sessionId,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function requestWithdrawal(input: {
  amount: number
  payoutMethodId: string
}) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_request_withdrawal", {
    p_amount: input.amount,
    p_payout_method_id: input.payoutMethodId,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
  return String(data)
}

export async function purchasePackage(packageId: string, amount: number) {
  if (!Number.isFinite(amount) || amount < MIN_PACKAGE_PRICE) {
    throw new Error(`Minimum investment is ₱${MIN_PACKAGE_PRICE}.`)
  }
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_purchase_package", {
    p_package_id: packageId,
    p_amount: amount,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
  return String(data)
}

/** Live growing/harvestable counts keyed by package id. Empty if unavailable. */
export async function loadPackagePopularity(): Promise<Record<string, number>> {
  try {
    const { supabase } = await getAuthenticatedUserId()
    const { data, error } = await supabase.rpc("user_package_popularity")
    if (error || !data || typeof data !== "object" || Array.isArray(data)) {
      return {}
    }
    const counts: Record<string, number> = {}
    for (const [packageId, value] of Object.entries(
      data as Record<string, unknown>,
    )) {
      const count = Number(value)
      if (packageId && Number.isFinite(count) && count > 0) {
        counts[packageId] = Math.floor(count)
      }
    }
    return counts
  } catch {
    return {}
  }
}

export async function loadGardenPurchases() {
  const { supabase, userId } = await getAuthenticatedUserId()
  const purchases: {
    id: string
    name: string
    imageUrl: string | null
    purchasedAt: string
    durationMinutes: number
    claimAmount: number
    completed: boolean
    /** Neglected care — sealed on My Plant; buyable again on Packages. */
    dead: boolean
  }[] = []
  const pageSize = 200

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("plant_purchases")
      .select(
        "id, package_name, image_url, purchased_at, duration_minutes, claim_amount, status",
      )
      .eq("user_id", userId)
      // Dead stays visible (sealed) until the member buys that plant again.
      .in("status", ["growing", "harvestable", "completed", "dead"])
      .order("purchased_at")
      .order("id")
      .range(offset, offset + pageSize - 1)

    raiseIfError(error)
    for (const row of data ?? []) {
      purchases.push({
        id: row.id,
        name: row.package_name,
        imageUrl: row.image_url,
        purchasedAt: row.purchased_at,
        durationMinutes: Number(row.duration_minutes),
        claimAmount: Number(row.claim_amount),
        completed: row.status === "completed",
        dead: row.status === "dead",
      })
    }

    if (!data || data.length < pageSize) return purchases
  }
}

export type DeadPlantNotice = {
  purchaseId: string
  packageName: string
}

/** Remove a dead (or death-eligible) plant so Packages can sell it again. */
export async function discardDeadPlant(purchaseId: string): Promise<{
  purchaseId: string
  packageName: string
}> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_discard_dead_plant", {
    p_purchase_id: purchaseId,
  })
  raiseIfError(error)
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("The discard plant response was invalid.")
  }
  const response = data as Record<string, unknown>
  if (
    typeof response.purchaseId !== "string" ||
    typeof response.packageName !== "string"
  ) {
    throw new Error("The discard plant response was invalid.")
  }
  notifyAppDataUpdated()
  return {
    purchaseId: response.purchaseId,
    packageName: response.packageName,
  }
}

/** Mark neglected plants dead (care overdue past grace). Returns newly dead. */
export async function resolveDeadPlants(): Promise<DeadPlantNotice[]> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_resolve_dead_plants")
  raiseIfError(error)
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("The plant death response was invalid.")
  }
  const response = data as Record<string, unknown>
  if (!Array.isArray(response.plants)) {
    throw new Error("The plant death response was invalid.")
  }
  const plants: DeadPlantNotice[] = response.plants.map((item) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      throw new Error("The plant death response was invalid.")
    }
    const row = item as Record<string, unknown>
    if (
      typeof row.purchaseId !== "string" ||
      typeof row.packageName !== "string"
    ) {
      throw new Error("The plant death response was invalid.")
    }
    return {
      purchaseId: row.purchaseId,
      packageName: row.packageName,
    }
  })
  if (plants.length > 0) notifyAppDataUpdated()
  return plants
}

export type GardenStatus = {
  purchaseId: string
  prunedAt: string | null
  pesticideAt: string | null
  wateredAt: string | null
  overlayKind: PlantOverlayKind | null
  overlayDueAt: string | null
}

export type GardenTool = "prune" | "pesticide" | "watering"

export async function loadGardenStatuses(): Promise<GardenStatus[]> {
  const { supabase, userId } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("plant_garden_status")
    .select(
      "purchase_id, pruned_at, pesticide_at, watered_at, overlay_kind, overlay_due_at",
    )
    .eq("user_id", userId)

  raiseIfError(error)
  return (data ?? []).map((row) => {
    const overlayKind = row.overlay_kind
    if (
      overlayKind !== null &&
      overlayKind !== "pruning" &&
      overlayKind !== "pesticide" &&
      overlayKind !== "watering"
    ) {
      throw new Error("The plant overlay status was invalid.")
    }
    return {
      purchaseId: row.purchase_id,
      prunedAt: row.pruned_at,
      pesticideAt: row.pesticide_at,
      wateredAt: row.watered_at,
      overlayKind,
      overlayDueAt: row.overlay_due_at,
    }
  })
}

export async function saveGardenToolStatus(
  purchaseId: string,
  tool: GardenTool,
): Promise<GardenOverlaySchedule> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("save_plant_garden_status", {
    p_purchase_id: purchaseId,
    p_tool: tool,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("The plant overlay response was invalid.")
  }
  const response = data as Record<string, unknown>
  if (
    (response.overlayKind !== "pruning" &&
      response.overlayKind !== "pesticide" &&
      response.overlayKind !== "watering") ||
    typeof response.overlayDueAt !== "string" ||
    !Number.isFinite(Date.parse(response.overlayDueAt)) ||
    typeof response.resolvedAt !== "string" ||
    !Number.isFinite(Date.parse(response.resolvedAt))
  ) {
    throw new Error("The plant overlay response was invalid.")
  }
  return {
    overlayKind: response.overlayKind,
    overlayDueAt: response.overlayDueAt,
    resolvedAt: response.resolvedAt,
  }
}

export async function accrueHealthyPlantEarnings() {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc(
    "user_accrue_healthy_plant_earnings",
  )
  raiseIfError(error)
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("The plant earnings response was invalid.")
  }
  const response = data as Record<string, unknown>
  if (
    typeof response.amount !== "number" ||
    !Number.isFinite(response.amount) ||
    response.amount < 0 ||
    !Array.isArray(response.awards) ||
    !Array.isArray(response.plants)
  ) {
    throw new Error("The plant earnings response was invalid.")
  }
  const awards: PlantEarningsAward[] = response.awards.map((award) => {
    if (typeof award !== "object" || award === null || Array.isArray(award)) {
      throw new Error("The plant earnings response was invalid.")
    }
    const item = award as Record<string, unknown>
    if (
      typeof item.purchaseId !== "string" ||
      typeof item.packageName !== "string" ||
      typeof item.amount !== "number" ||
      !Number.isInteger(item.amount) ||
      item.amount <= 0
    ) {
      throw new Error("The plant earnings response was invalid.")
    }
    return {
      purchaseId: item.purchaseId,
      packageName: item.packageName,
      amount: item.amount,
    }
  })
  const plants: PlantEarningsProgress[] = response.plants.map((plant) => {
    if (typeof plant !== "object" || plant === null || Array.isArray(plant)) {
      throw new Error("The plant earnings response was invalid.")
    }
    const item = plant as Record<string, unknown>
    if (
      typeof item.purchaseId !== "string" ||
      typeof item.packageName !== "string" ||
      typeof item.progressSeconds !== "number" ||
      !Number.isFinite(item.progressSeconds) ||
      item.progressSeconds < 0 ||
      item.progressSeconds >= 600 ||
      typeof item.healthy !== "boolean"
    ) {
      throw new Error("The plant earnings response was invalid.")
    }
    return {
      purchaseId: item.purchaseId,
      packageName: item.packageName,
      progressSeconds: item.progressSeconds,
      healthy: item.healthy,
    }
  })
  const amount = response.amount
  const awardTotal = awards.reduce((total, award) => total + award.amount, 0)
  if (awardTotal !== amount) {
    throw new Error("The plant earnings response was inconsistent.")
  }
  window.dispatchEvent(
    new CustomEvent(PLANT_EARNINGS_PROGRESS_EVENT, {
      detail: { plants },
    }),
  )
  if (amount > 0) {
    window.dispatchEvent(
      new CustomEvent(PLANT_EARNINGS_AWARDED_EVENT, {
        detail: { awards },
      }),
    )
    notifyAppDataUpdated()
  }
  return { amount, awards, plants }
}

type MemberPlantLoadResult = {
  snapshot: MemberPlantSnapshot
  species: PlantSpecies[]
  receivedAt: number
}

export function loadMemberPlant(): Promise<MemberPlantLoadResult> {
  if (memberPlantRequest) return memberPlantRequest

  const request = loadMemberPlantFromSupabase()
  memberPlantRequest = request
  void request.then(
    () => {
      if (memberPlantRequest === request) memberPlantRequest = null
    },
    () => {
      if (memberPlantRequest === request) memberPlantRequest = null
    },
  )
  return request
}

async function loadMemberPlantFromSupabase(): Promise<MemberPlantLoadResult> {
  const { supabase, userId } = await getAuthenticatedUserId()
  const [result, species] = await Promise.all([
    supabase.rpc("user_plant_snapshot"),
    loadPlantSpecies(),
  ])
  if (!result.error && result.data) {
    return {
      snapshot: result.data as MemberPlantSnapshot,
      species,
      receivedAt: performance.now(),
    }
  }

  const missingSnapshotRpc =
    result.error?.message.includes("Could not find the function") ||
    result.error?.message.includes("user_plant_snapshot")
  if (!missingSnapshotRpc) raiseIfError(result.error)

  const [profileResult, progressResult, purchasesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("plant_progress")
      .select("level, current_species_id")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("plant_purchases")
      .select("id, package_name, claim_amount, price, growth_percent, duration_minutes, purchased_at, plant_level, status")
      .eq("user_id", userId)
      .in("status", ["growing", "harvestable", "completed"])
      .order("purchased_at", { ascending: false }),
  ])

  raiseIfError(profileResult.error)
  raiseIfError(progressResult.error)
  raiseIfError(purchasesResult.error)
  if (!profileResult.data) throw new Error("Plant account not found.")

  const completedGrowth: Record<string, number> = {}
  const activePurchases: (PlantMarketPurchase & {
    plantLevel: number
    status: "growing" | "harvestable"
  })[] = []

  for (const row of purchasesResult.data ?? []) {
    const plantLevel = Number(row.plant_level)
    if (row.status === "completed") {
      completedGrowth[String(plantLevel)] =
        (completedGrowth[String(plantLevel)] ?? 0) + Number(row.growth_percent)
    } else if (row.status === "growing" || row.status === "harvestable") {
      activePurchases.push({
        id: row.id,
        packageName: row.package_name,
        claimAmount: Number(row.claim_amount),
        price: Number(row.price),
        growthPercent: Number(row.growth_percent),
        durationMinutes: Number(row.duration_minutes),
        purchasedAt: row.purchased_at,
        plantLevel,
        status: row.status,
      })
    }
  }

  const snapshot: MemberPlantSnapshot = {
    memberName: profileResult.data.display_name,
    level: Number(progressResult.data?.level ?? 0),
    currentSpeciesId: progressResult.data?.current_species_id ?? null,
    serverTime: new Date().toISOString(),
    completedGrowth,
    purchases: activePurchases,
  }

  return { snapshot, species, receivedAt: performance.now() }
}

export async function loadUserPlantMarketState(): Promise<UserPlantMarketState> {
  const [memberPlant, species, packages] = await Promise.all([
    loadMemberPlant(),
    loadPlantSpecies({ includeDisabled: true }),
    loadPackages(),
  ])
  const view = getMemberPlantView(
    memberPlant.snapshot,
    species,
    Date.parse(memberPlant.snapshot.serverTime),
  )
  const growing = view.activeSessions[0] ?? null

  return {
    species,
    packages,
    level: Math.max(1, view.level),
    progress: view.progress,
    currentSpeciesId: view.currentSpecies?.id ?? null,
    activePurchase: growing?.purchase ?? null,
    activeSession: growing
      ? { remainingMs: growing.remainingMs, progress: growing.progress }
      : null,
  }
}

export async function loadReferralSummary() {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_referral_summary")
  raiseIfError(error)
  if (!data) throw new Error("Referral account not found.")
  const summary = data as {
    username: string
    invitedBy: string | null
    invitedCount: number
    qualifyingCount: number
    commissionLevels: {
      level: number
      rate: number
      claimableAmount: number
      claimedAmount: number
    }[]
  }
  if (!Array.isArray(summary.commissionLevels)) {
    throw new Error("Referral commissions are not installed yet. Run the latest database migration.")
  }
  return summary
}

export type ReferralInvitee = {
  userId: string
  username: string
  displayName: string
  avatarUrl: string | null
  joinedAt: string
  referredById: string | null
  isDirect: boolean
  level: number | null
  earnedAmount: number
  claimedAmount: number
  claimableAmount: number
}

export async function loadReferralInvitees(): Promise<ReferralInvitee[]> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_list_referral_invitees")
  raiseIfError(error)
  if (!Array.isArray(data)) {
    throw new Error("Unable to load referred members.")
  }
  return data.map((item) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      throw new Error("Unable to load referred members.")
    }
    const row = item as Record<string, unknown>
    if (
      typeof row.userId !== "string" ||
      typeof row.username !== "string" ||
      typeof row.displayName !== "string" ||
      typeof row.joinedAt !== "string"
    ) {
      throw new Error("Unable to load referred members.")
    }
    const levelRaw = Number(row.level)
    return {
      userId: row.userId,
      username: row.username,
      displayName: row.displayName,
      avatarUrl: typeof row.avatarUrl === "string" ? row.avatarUrl : null,
      joinedAt: row.joinedAt,
      referredById:
        typeof row.referredById === "string" ? row.referredById : null,
      isDirect: Boolean(row.isDirect),
      level: Number.isFinite(levelRaw) ? levelRaw : null,
      earnedAmount: Number(row.earnedAmount ?? 0),
      claimedAmount: Number(row.claimedAmount ?? 0),
      claimableAmount: Number(row.claimableAmount ?? 0),
    }
  })
}

export async function claimReferralCommission(level: number) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_claim_referral_commission", {
    p_level: level,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
  return Number(data)
}

export type DailyCheckInStatus = {
  claimedToday: boolean
  streakDay: number
  rewardAmount: number
  claimedOn: string | null
  lastClaimedOn: string | null
}

function parseDailyCheckInStatus(value: unknown): DailyCheckInStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Daily check-in status is invalid.")
  }

  const row = value as Record<string, unknown>
  const isDateOrNull = (date: unknown): date is string | null =>
    date === null ||
    (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date))

  if (
    typeof row.claimedToday !== "boolean" ||
    typeof row.streakDay !== "number" ||
    !Number.isInteger(row.streakDay) ||
    row.streakDay < 1 ||
    typeof row.rewardAmount !== "number" ||
    !Number.isFinite(row.rewardAmount) ||
    row.rewardAmount <= 0 ||
    !isDateOrNull(row.claimedOn) ||
    !isDateOrNull(row.lastClaimedOn)
  ) {
    throw new Error("Daily check-in status is invalid.")
  }

  return {
    claimedToday: row.claimedToday,
    streakDay: row.streakDay,
    rewardAmount: row.rewardAmount,
    claimedOn: row.claimedOn,
    lastClaimedOn: row.lastClaimedOn,
  }
}

export async function loadDailyCheckInStatus(): Promise<DailyCheckInStatus> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_daily_checkin_status")
  raiseIfError(error)
  return parseDailyCheckInStatus(data)
}

export async function claimDailyCheckIn(): Promise<number> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_claim_daily_checkin")
  raiseIfError(error)
  const result = parseDailyCheckInStatus(data)
  if (!result.claimedToday) {
    throw new Error("The daily check-in reward was not recorded.")
  }
  notifyAppDataUpdated()
  return result.rewardAmount
}

export async function loadBoosterOffers(): Promise<(BoosterOffer & { speciesId: number | null })[]> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.from("growth_offers")
    .select("id, species_id, name, price, settings")
    .eq("offer_type", "booster").eq("enabled", true).order("id")
  raiseIfError(error)
  return (data ?? []).map(row => {
    const fraction = Number(row.settings?.speedUpFraction)
    if (!(fraction > 0 && fraction <= 1)) throw new Error("Invalid booster duration in the catalog.")
    return {
      id: row.id, speciesId: row.species_id == null ? null : Number(row.species_id),
      name: row.name, price: Number(row.price), description: row.settings?.description ?? "",
      active: true, speedUpFraction: fraction,
    }
  })
}

export async function loadPlantMilestoneQuote(
  speciesId: number,
  target: number,
): Promise<PlantMilestoneQuote> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_plant_milestone_quote", {
    p_species_id: String(speciesId),
    p_target: target,
  })
  raiseIfError(error)
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The plant milestone quote is invalid.")
  }

  const quote = data as Record<string, unknown>
  const value = (key: string) => {
    const result = Number(quote[key])
    if (!Number.isFinite(result)) {
      throw new Error("The plant milestone quote is incomplete.")
    }
    return result
  }
  const text = (key: string) => {
    const result = quote[key]
    if (typeof result !== "string") {
      throw new Error("The plant milestone quote is incomplete.")
    }
    return result
  }
  const quotedSpeciesId = Number(text("species_id"))
  if (!Number.isFinite(quotedSpeciesId)) {
    throw new Error("The plant milestone quote has an invalid plant.")
  }

  const expNeeded = value("exp_needed")
  const targetProgress = value("target_progress")
  const currentProgress = value("current_progress")
  const stageLabel = text("stage_label")
  const stageShortLabel = text("stage_short_label")
  const speciesName = text("species_name")
  const price = value("price")
  const earningsPercent = value("earnings_percent")
  const durationMinutes = value("duration_minutes")
  const templateImageUrl = quote.template_image_url
  const pkg: WateringPackage = {
    id: `ms-${quotedSpeciesId}-to-${targetProgress}`,
    name: speciesName,
    durationMinutes,
    price,
    growthBonus: formatGrowthBonus(expNeeded),
    earningsPercent,
    description: `Grow ${speciesName} (${Math.round(currentProgress)}% → ${targetProgress}%) · +${expNeeded} exp.`,
    notes: "",
    notesExpiresAt: null,
    imageDataUrl:
      typeof templateImageUrl === "string" ? templateImageUrl : null,
    growthStage: "mature",
    speciesId: quotedSpeciesId,
    status: "active",
  }
  void stageLabel
  void stageShortLabel

  return {
    pkg,
    speciesId: quotedSpeciesId,
    plantLevel: value("plant_level"),
    currentProgress,
    targetProgress,
    advancesSpecies: quote.advances_species === true,
    claimAmount: value("claim_amount"),
  }
}

export async function purchasePlantMilestone(input: {
  speciesId: number
  target: number
}) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_purchase_plant_milestone", {
    p_species_id: String(input.speciesId),
    p_target: input.target,
  })
  raiseIfError(error)
  if (!data) throw new Error("The plant milestone purchase could not be completed.")
  notifyAppDataUpdated()
  return String(data)
}

export async function loadGrowthBundleQuote(
  speciesId: number,
  kind: BundleKind,
): Promise<GrowthBundleQuote> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_growth_bundle_quote", {
    p_species_id: String(speciesId),
    p_kind: kind,
  })
  raiseIfError(error)
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The growth bundle quote is invalid.")
  }

  const quote = data as Record<string, unknown>
  const value = (key: string) => {
    const result = Number(quote[key])
    if (!Number.isFinite(result)) {
      throw new Error("The growth bundle quote is incomplete.")
    }
    return result
  }
  const text = (key: string) => {
    const result = quote[key]
    if (typeof result !== "string") {
      throw new Error("The growth bundle quote is incomplete.")
    }
    return result
  }
  const quotedKind = text("kind")
  if (quotedKind !== "half" && quotedKind !== "mature") {
    throw new Error("The growth bundle quote has an invalid type.")
  }
  const quotedSpeciesId = Number(text("species_id"))
  if (!Number.isFinite(quotedSpeciesId)) {
    throw new Error("The growth bundle quote has an invalid plant.")
  }

  return {
    kind: quotedKind,
    speciesId: quotedSpeciesId,
    speciesName: text("species_name"),
    name: text("name"),
    description: text("description"),
    targetProgress: value("target_progress"),
    currentProgress: value("current_progress"),
    advancesSpecies: quote.advances_species === true,
    price: value("price"),
  }
}

export async function purchaseGrowthBundle(input: {
  speciesId: number
  kind: BundleKind
}) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_purchase_growth_bundle", {
    p_species_id: String(input.speciesId),
    p_kind: input.kind,
  })
  raiseIfError(error)
  if (!data) throw new Error("The growth bundle purchase could not be completed.")
  notifyAppDataUpdated()
  return String(data)
}

export async function claimPlantEarnings(purchaseId: string) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_claim_plant_earnings", {
    p_purchase_id: purchaseId,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
  return Number(data)
}

export async function loadPaymentMethods(): Promise<PaymentMode[]> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("payment_methods")
    .select(
      "id, name, kind, account_name, account_number, instructions, status, sort_order, qr_image_url",
    )
    .order("sort_order", { ascending: true })
  raiseIfError(error)
  return (data ?? []).map((row, index) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    accountName: row.account_name,
    accountNumber: row.account_number,
    instructions: row.instructions,
    status: row.status,
    sortOrder: Number(row.sort_order ?? (index + 1) * 10),
    qrImageUrl:
      typeof row.qr_image_url === "string" && row.qr_image_url.trim()
        ? row.qr_image_url
        : null,
  })) as PaymentMode[]
}

const PAYMENT_QR_MAX_BYTES = 5 * 1024 * 1024

export async function uploadPaymentQrImage(file: File): Promise<string> {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
  ]
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, WebP, GIF, or AVIF QR image.")
  }
  if (file.size > PAYMENT_QR_MAX_BYTES) {
    throw new Error("QR images must be 5 MB or smaller.")
  }

  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  }
  const { supabase } = await getAuthenticatedUserId()
  const path = `${createId()}.${extensions[file.type]}`
  const { data, error } = await supabase.storage
    .from("payment-qr-images")
    .upload(path, file, {
      cacheControl: "31536000",
      contentType: file.type,
      upsert: false,
    })
  raiseIfError(error)
  if (!data?.path) {
    throw new Error("QR upload did not return a file path.")
  }
  return supabase.storage.from("payment-qr-images").getPublicUrl(data.path).data
    .publicUrl
}

export async function savePaymentMethod(
  input: Omit<PaymentMode, "id" | "sortOrder"> & {
    id?: string
    sortOrder?: number
  },
) {
  const { supabase } = await getAuthenticatedUserId()
  const record = {
    name: input.name.trim(),
    kind: input.kind,
    account_name: input.accountName.trim(),
    account_number: input.accountNumber.trim(),
    instructions: input.instructions.trim(),
    status: input.status,
    qr_image_url: input.qrImageUrl?.trim() || null,
  }
  if (input.id) {
    const { error } = await supabase
      .from("payment_methods")
      .update(record)
      .eq("id", input.id)
    raiseIfError(error)
  } else {
    const { data: maxRow, error: maxError } = await supabase
      .from("payment_methods")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle()
    raiseIfError(maxError)
    const nextOrder =
      typeof input.sortOrder === "number"
        ? input.sortOrder
        : Number(maxRow?.sort_order ?? 0) + 10
    const { error } = await supabase.from("payment_methods").insert({
      ...record,
      id: `pay-${createId()}`,
      sort_order: nextOrder,
    })
    raiseIfError(error)
  }
  notifyAppDataUpdated()
}

export async function setPaymentMethodStatus(
  id: string,
  status: PaymentMode["status"],
) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase
    .from("payment_methods")
    .update({ status })
    .eq("id", id)
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function reorderPaymentMethods(methodIds: string[]) {
  const { supabase } = await getAuthenticatedUserId()
  if (!Array.isArray(methodIds) || methodIds.length === 0) {
    throw new Error("Payment method order is required.")
  }
  if (methodIds.some((id) => typeof id !== "string" || !id.trim())) {
    throw new Error("Payment method order contains an invalid id.")
  }
  const { error } = await supabase.rpc("admin_reorder_payment_methods", {
    p_method_ids: methodIds.map((id) => id.trim()),
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function deletePaymentMethod(id: string) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.rpc("admin_delete_payment_method", {
    p_method_id: id,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function loadUserPayoutMethods(): Promise<
  Array<{
    id: string
    name: string
    kind: PaymentKind
    accountName: string
    accountNumber: string
  }>
> {
  const { supabase, userId } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("user_payout_methods")
    .select("id, name, kind, account_name, account_number")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
  raiseIfError(error)
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    accountName: row.account_name,
    accountNumber: row.account_number,
  }))
}

export async function addUserPayoutMethod(input: {
  kind: PaymentMode["kind"]
  accountName: string
  accountNumber: string
}) {
  const { supabase, userId } = await getAuthenticatedUserId()
  const accountName = input.accountName.trim()
  const accountNumber = input.accountNumber.replace(/\D/g, "")
  if (!accountName || accountNumber.length < 4) {
    throw new Error("Enter a valid account name and account number.")
  }

  const { data, error } = await supabase
    .from("user_payout_methods")
    .insert({
      user_id: userId,
      name: input.kind.toUpperCase(),
      kind: input.kind,
      account_name: accountName,
      account_number: accountNumber,
    })
    .select("id, name, kind, account_name, account_number")
    .single()
  raiseIfError(error)
  if (!data) throw new Error("Unable to save payout method.")
  notifyAppDataUpdated()
  return {
    id: data.id,
    name: data.name,
    kind: data.kind,
    accountName: data.account_name,
    accountNumber: data.account_number,
  }
}

function mapDeposit(
  row: Record<string, unknown>,
  profiles: Map<string, Pick<ProfileRow, "username" | "display_name">>,
): Deposit {
  const profile = profiles.get(String(row.user_id))
  const status = row.status === "confirmed" ? "confirmed" : row.status
  return {
    id: String(row.id),
    memberId: String(row.user_id),
    memberName: profile?.display_name ?? "Member",
    username: profile?.username ?? "",
    amount: Number(row.amount),
    method: String(row.payment_method_name),
    reference: String(row.reference ?? ""),
    receiptUrl: row.receipt_url ? String(row.receipt_url) : null,
    status: status as DepositStatus,
    requestedAt: String(row.requested_at),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    note: row.note ? String(row.note) : null,
  }
}

export async function loadDepositRequests(): Promise<Deposit[]> {
  const { supabase } = await getAuthenticatedUserId()
  const [requestsResult, profilesResult] = await Promise.all([
    supabase
      .from("deposit_requests")
      .select(
        "id, user_id, amount, payment_method_name, reference, receipt_url, status, requested_at, reviewed_at, note",
      )
      .order("requested_at", { ascending: false }),
    supabase.from("profiles").select("id, username, display_name"),
  ])
  raiseIfError(requestsResult.error)
  raiseIfError(profilesResult.error)
  const profiles = new Map(
    (profilesResult.data as Pick<ProfileRow, "id" | "username" | "display_name">[]).map(
      (row) => [row.id, row],
    ),
  )
  const rows = requestsResult.data ?? []
  const receiptPaths = rows
    .map((row) =>
      depositReceiptObjectPath(
        (row as { receipt_url?: string | null }).receipt_url,
      ),
    )
    .filter((path): path is string => Boolean(path))
  const signedByPath = await signedDepositReceiptUrls(receiptPaths)

  return rows.map((row) => {
    const deposit = mapDeposit(row as unknown as Record<string, unknown>, profiles)
    const path = depositReceiptObjectPath(deposit.receiptUrl)
    return {
      ...deposit,
      receiptUrl: (path && signedByPath.get(path)) || null,
    }
  })
}

function mapWithdrawal(
  row: Record<string, unknown>,
  profiles: Map<string, Pick<ProfileRow, "username" | "display_name">>,
): Withdrawal {
  const profile = profiles.get(String(row.user_id))
  return {
    id: String(row.id),
    memberId: String(row.user_id),
    memberName: profile?.display_name ?? "Member",
    username: profile?.username ?? "",
    amount: Number(row.amount),
    method: String(row.payout_method_name),
    accountName: String(row.account_name),
    accountNumber: String(row.account_number),
    status: row.status as WithdrawalStatus,
    requestedAt: String(row.requested_at),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    note: row.note ? String(row.note) : null,
  }
}

export async function loadWithdrawalRequests(): Promise<Withdrawal[]> {
  const { supabase } = await getAuthenticatedUserId()
  const [requestsResult, profilesResult] = await Promise.all([
    supabase
      .from("withdrawal_requests")
      .select("id, user_id, amount, payout_method_name, account_name, account_number, status, requested_at, reviewed_at, note")
      .order("requested_at", { ascending: false }),
    supabase.from("profiles").select("id, username, display_name"),
  ])
  raiseIfError(requestsResult.error)
  raiseIfError(profilesResult.error)
  const profiles = new Map(
    (profilesResult.data as Pick<ProfileRow, "id" | "username" | "display_name">[]).map(
      (row) => [row.id, row],
    ),
  )
  return (requestsResult.data ?? []).map((row) =>
    mapWithdrawal(row as unknown as Record<string, unknown>, profiles),
  )
}

export async function loadPlantSpecies(options?: {
  includeDisabled?: boolean
}): Promise<PlantSpecies[]> {
  const { supabase } = await getAuthenticatedUserId()
  let query = supabase
    .from("plant_species")
    .select(
      "id, name, description, skin, unlock_level, enabled, sort_order, image_url",
    )
    .order("sort_order", { ascending: true })
  if (!options?.includeDisabled) query = query.eq("enabled", true)
  const { data, error } = await query
  raiseIfError(error)
  return (data ?? []).map((row) => ({
    id: Number(row.id),
    name: row.name,
    description: row.description,
    skin: row.skin,
    unlockLevel: Number(row.unlock_level ?? 0),
    imageUrl: row.image_url ? String(row.image_url) : null,
    enabled: row.enabled,
    sortOrder: Number(row.sort_order ?? 0),
  })) as PlantSpecies[]
}

export async function loadPackages(options?: {
  includeUnavailable?: boolean
}): Promise<WateringPackage[]> {
  const { supabase } = await getAuthenticatedUserId()
  let query = supabase
    .from("investment_packages")
    .select("id, species_id, name, description, duration_minutes, price, growth_percent, earnings_percent, growth_stage, notes, notes_expires_at, image_url, status")
    .order("sort_order", { ascending: true })
  if (!options?.includeUnavailable) query = query.eq("status", "active")
  const { data, error } = await query
  raiseIfError(error)
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    durationMinutes: Number(row.duration_minutes),
    price: Math.max(MIN_PACKAGE_PRICE, Number(row.price)),
    growthBonus: `${Number(row.growth_percent)}%`,
    earningsPercent: Number(row.earnings_percent),
    description: row.description,
    notes: row.notes,
    notesExpiresAt: row.notes_expires_at
      ? new Date(row.notes_expires_at).getTime()
      : null,
    imageDataUrl: row.image_url,
    growthStage: row.growth_stage,
    speciesId: row.species_id === null ? null : Number(row.species_id),
    status: row.status,
  })) as WateringPackage[]
}

export async function loadGrowthBundles(options?: {
  includeDisabled?: boolean
}): Promise<GrowthBundleOffer[]> {
  const { supabase } = await getAuthenticatedUserId()
  let query = supabase
    .from("growth_offers")
    .select("id, species_id, name, price, enabled, settings")
    .eq("offer_type", "bundle")
    .order("species_id", { ascending: true })
  if (!options?.includeDisabled) query = query.eq("enabled", true)
  const { data, error } = await query
  raiseIfError(error)

  type GrowthBundleRow = {
    id: string
    species_id: string
    name: string
    price: number
    enabled: boolean
    settings: unknown
  }
  return ((data ?? []) as GrowthBundleRow[]).map((row) => {
    const speciesId = Number(row.species_id)
    const settings =
      row.settings && typeof row.settings === "object" && !Array.isArray(row.settings)
        ? (row.settings as Record<string, unknown>)
        : {}
    const kind = settings.kind
    const targetProgress = Number(settings.targetProgress)
    if (
      !Number.isFinite(speciesId) ||
      (kind !== "half" && kind !== "mature") ||
      !Number.isFinite(targetProgress)
    ) {
      throw new Error("A growth bundle in the admin catalog is invalid.")
    }
    return {
      kind,
      speciesId,
      name: row.name,
      description:
        typeof settings.description === "string" ? settings.description : "",
      targetProgress,
      active: row.enabled,
      price: Number(row.price),
    }
  })
}

export async function saveGrowthBundles(
  speciesId: number,
  bundles: GrowthBundleOffer[],
) {
  const { supabase } = await getAuthenticatedUserId()
  const rows = bundles.map((bundle) => ({
    id: `growth-bundle-${speciesId}-${bundle.kind}`,
    species_id: String(speciesId),
    offer_type: "bundle",
    name: bundle.name,
    price: bundle.price,
    enabled: bundle.active,
    settings: {
      kind: bundle.kind,
      targetProgress: bundle.targetProgress,
      description: bundle.description,
    },
  }))
  const { error } = await supabase
    .from("growth_offers")
    .upsert(rows, { onConflict: "id" })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function saveAdminPackage(pkg: WateringPackage) {
  const { supabase } = await getAuthenticatedUserId()
  if (!Number.isFinite(pkg.price) || pkg.price < MIN_PACKAGE_PRICE) {
    throw new Error(`Package price must be at least ₱${MIN_PACKAGE_PRICE}.`)
  }
  const row = {
    species_id: pkg.speciesId == null ? null : String(pkg.speciesId),
    name: pkg.name.replace(/\s·\sMature$/i, "").trim() || pkg.name,
    description: pkg.description,
    duration_minutes: pkg.durationMinutes,
    price: pkg.price,
    growth_percent: 100,
    earnings_percent: pkg.earningsPercent,
    growth_stage: "mature" as const,
    notes: pkg.notes?.trim() || "",
    notes_expires_at:
      pkg.notesExpiresAt == null
        ? null
        : new Date(pkg.notesExpiresAt).toISOString(),
    image_url: pkg.imageDataUrl,
    status: pkg.status,
  }

  const { data: existing, error: lookupError } = await supabase
    .from("investment_packages")
    .select("id")
    .eq("id", pkg.id)
    .maybeSingle()
  raiseIfError(lookupError)

  if (existing) {
    const { error } = await supabase
      .from("investment_packages")
      .update(row)
      .eq("id", pkg.id)
    raiseIfError(error)
  } else {
    const { error } = await supabase.from("investment_packages").insert({
      id: pkg.id,
      ...row,
      sort_order: Math.max(0, pkg.speciesId ?? 0) * 10 + 1,
    })
    raiseIfError(error)
  }
  notifyAppDataUpdated()
}

/** Updates the plant blurb members see on package cards. */
export async function saveAdminPlantSpecies(input: {
  id: number
  description: string
}) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase
    .from("plant_species")
    .update({
      description: input.description.trim() || "Plant package.",
    })
    .eq("id", String(input.id))
  raiseIfError(error)
  notifyAppDataUpdated()
}

const PLANT_IMAGE_MAX_BYTES = 10 * 1024 * 1024

export async function uploadPlantImage(file: File): Promise<string> {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
  ]
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, WebP, GIF, or AVIF image.")
  }
  if (file.size > PLANT_IMAGE_MAX_BYTES) {
    throw new Error("Plant images must be 10 MB or smaller.")
  }

  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  }
  const { supabase } = await getAuthenticatedUserId()
  const path = `${createId()}.${extensions[file.type]}`
  const { data, error } = await supabase.storage
    .from("plant-images")
    .upload(path, file, {
      cacheControl: "31536000",
      contentType: file.type,
      upsert: false,
    })
  raiseIfError(error)
  if (!data?.path) {
    throw new Error("Plant image upload did not return a file path.")
  }
  return supabase.storage.from("plant-images").getPublicUrl(data.path).data
    .publicUrl
}

export async function createAdminPlant(input: {
  name: string
  unlockLevel: number
  description: string
  skin: PlantSkin
  imageUrl?: string | null
}) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("admin_create_plant", {
    p_name: input.name,
    p_unlock_level: input.unlockLevel,
    p_description: input.description,
    p_skin: input.skin,
    p_image_url: input.imageUrl?.trim() || null,
  })
  raiseIfError(error)
  if (typeof data !== "string" || !Number.isFinite(Number(data))) {
    throw new Error("The new plant could not be created.")
  }
  notifyAppDataUpdated()
  return Number(data)
}

export async function deleteAdminPlant(speciesId: number) {
  const { supabase } = await getAuthenticatedUserId()
  if (!Number.isFinite(speciesId) || speciesId <= 0) {
    throw new Error("Plant id is invalid.")
  }
  const { error } = await supabase.rpc("admin_delete_plant", {
    p_species_id: String(speciesId),
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function reorderAdminPlants(speciesIds: number[]) {
  const { supabase } = await getAuthenticatedUserId()
  if (!Array.isArray(speciesIds) || speciesIds.length === 0) {
    throw new Error("Plant order is required.")
  }
  if (speciesIds.some((id) => !Number.isFinite(id) || id <= 0)) {
    throw new Error("Plant order contains an invalid id.")
  }
  const { error } = await supabase.rpc("admin_reorder_plants", {
    p_species_ids: speciesIds.map((id) => String(id)),
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function reviewDeposit(
  requestId: string,
  decision: "confirmed" | "rejected",
  note?: string,
) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.rpc("admin_review_deposit", {
    p_request_id: requestId,
    p_decision: decision,
    p_note: note ?? null,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function reviewWithdrawal(
  requestId: string,
  decision: "approved" | "rejected",
  note?: string,
) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.rpc("admin_review_withdrawal", {
    p_request_id: requestId,
    p_decision: decision,
    p_note: note ?? null,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function setMemberStatus(userId: string, status: MemberStatus) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.rpc("admin_set_member_status", {
    p_target_user_id: userId,
    p_status: status,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function loadAdminMembers(): Promise<Member[]> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("admin_list_members")
  raiseIfError(error)
  type AdminMemberRow = {
    id: string
    name: string
    username: string
    email: string
    phone: string
    status: string
    balance: number
    deposit_balance?: number | null
    earnings_balance?: number | null
    total_deposits: number
    packages_bought: number
    joined_at: string
    last_active_at: string | null
    referrer: string | null
    invited_count?: number | null
    qualifying_count?: number | null
  }
  return ((data ?? []) as AdminMemberRow[]).map((row) => {
    const balance = Number(row.balance)
    const depositBalance = Number(row.deposit_balance ?? balance)
    const earningsBalance = Number(row.earnings_balance ?? 0)
    return {
      id: row.id,
      name: row.name,
      username: row.username,
      email: row.email,
      phone: row.phone,
      status: normalizeMemberStatus(row.status),
      balance,
      depositBalance,
      earningsBalance,
      totalDeposits: Number(row.total_deposits),
      packagesBought: Number(row.packages_bought),
      joinedAt: row.joined_at,
      lastActiveAt: row.last_active_at ?? "",
      referrer: row.referrer,
      invitedCount: Number(row.invited_count ?? 0),
      qualifyingCount: Number(row.qualifying_count ?? 0),
    }
  })
}

/** Daily counts for GitHub-style activity heatmaps on a member profile. */
export type MemberActivityMetric = "deposit" | "withdrawal" | "package"

export type MemberDailyActivity = Record<MemberActivityMetric, Record<string, number>>

const EMPTY_MEMBER_DAILY_ACTIVITY: MemberDailyActivity = {
  deposit: {},
  withdrawal: {},
  package: {},
}

function asDayCountMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const next: Record<string, number> = {}
  for (const [day, count] of Object.entries(value as Record<string, unknown>)) {
    const amount = Number(count)
    if (!day || !Number.isFinite(amount) || amount <= 0) continue
    next[day] = amount
  }
  return next
}

export async function loadAdminMemberDailyActivity(
  userId: string,
  weeks = 26,
): Promise<MemberDailyActivity> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("admin_member_daily_activity", {
    p_user_id: userId,
    p_weeks: weeks,
  })
  raiseIfError(error)

  const payload =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {}

  return {
    deposit: asDayCountMap(payload.deposit),
    package: asDayCountMap(payload.package),
    withdrawal: asDayCountMap(payload.withdrawal),
  }
}

export type AdminMemberReferralLevel = {
  level: number
  rate: number
  claimableAmount: number
  claimedAmount: number
}

export type AdminMemberReferralSummary = {
  username: string
  invitedBy: string | null
  invitedCount: number
  qualifyingCount: number
  commissionLevels: AdminMemberReferralLevel[]
}

function asReferralLevels(value: unknown): AdminMemberReferralLevel[] {
  if (!Array.isArray(value)) return []
  return value
    .map((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) return null
      const item = row as Record<string, unknown>
      const level = Number(item.level)
      const rate = Number(item.rate)
      const claimableAmount = Number(item.claimableAmount)
      const claimedAmount = Number(item.claimedAmount)
      if (
        !Number.isFinite(level) ||
        !Number.isFinite(rate) ||
        !Number.isFinite(claimableAmount) ||
        !Number.isFinite(claimedAmount)
      ) {
        return null
      }
      return { level, rate, claimableAmount, claimedAmount }
    })
    .filter((row): row is AdminMemberReferralLevel => row !== null)
}

export async function loadAdminMemberReferralSummary(
  userId: string,
): Promise<AdminMemberReferralSummary> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("admin_member_referral_summary", {
    p_user_id: userId,
  })
  raiseIfError(error)
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Unable to load member referral summary.")
  }

  const payload = data as Record<string, unknown>
  const levels = asReferralLevels(payload.commissionLevels)
  return {
    username: typeof payload.username === "string" ? payload.username : "",
    invitedBy:
      typeof payload.invitedBy === "string" ? payload.invitedBy : null,
    invitedCount: Number(payload.invitedCount ?? 0),
    qualifyingCount: Number(payload.qualifyingCount ?? 0),
    commissionLevels: Array.from({ length: 10 }, (_, index) => {
      const level = index + 1
      return (
        levels.find((row) => row.level === level) ?? {
          level,
          rate: level === 1 ? 10 : 1,
          claimableAmount: 0,
          claimedAmount: 0,
        }
      )
    }),
  }
}

export function emptyMemberDailyActivity(): MemberDailyActivity {
  return {
    deposit: { ...EMPTY_MEMBER_DAILY_ACTIVITY.deposit },
    withdrawal: { ...EMPTY_MEMBER_DAILY_ACTIVITY.withdrawal },
    package: { ...EMPTY_MEMBER_DAILY_ACTIVITY.package },
  }
}

export async function loadAdminPlantSales(): Promise<
  Array<{
    price: number
    purchasedAt: string
    planId: string | null
    cycleIndex: number
  }>
> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("plant_purchases")
    .select("price, purchased_at, plan_id, cycle_index")
    .order("purchased_at", { ascending: false })
  raiseIfError(error)
  return (data ?? []).map((row) => ({
    price: Number(row.price),
    purchasedAt: row.purchased_at,
    planId: row.plan_id,
    cycleIndex: Number(row.cycle_index),
  }))
}

/** Initial plan purchases (cycle 1) — used to detect inactive → active investments. */
export async function loadAdminPlantPurchases(): Promise<
  Array<{
    userId: string
    purchasedAt: string
    cycleIndex: number
  }>
> {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("plant_purchases")
    .select("user_id, purchased_at, cycle_index")
    .eq("cycle_index", 1)
    .order("purchased_at", { ascending: true })
  raiseIfError(error)
  return (data ?? []).map((row) => ({
    userId: String(row.user_id),
    purchasedAt: row.purchased_at,
    cycleIndex: Number(row.cycle_index),
  }))
}
