import {
  getSupabaseBrowserClient,
  getSupabaseUser,
} from "@/lib/supabase/client"
import { getMemberPlantView, type MemberPlantSnapshot } from "@/lib/plant-state"
import type { AchievementBadgeId } from "@/lib/mock/achievements"
import type { BoosterOffer, BundleKind, BundleOffer } from "@/lib/mock/growth-offers"
import type { Deposit, DepositStatus } from "@/lib/mock/deposits"
import type { Member, MemberStatus } from "@/lib/mock/members"
import type { PaymentKind, PaymentMode } from "@/lib/mock/payment-modes"
import {
  formatGrowthBonus,
  PACKAGE_GROWTH_STAGES,
  type WateringPackage,
} from "@/lib/mock/packages"
import type { PlantSkin, PlantSpecies } from "@/lib/mock/plant-species"
import type { Withdrawal, WithdrawalStatus } from "@/lib/mock/withdrawals"
import type { WalletActivity, WalletState } from "@/lib/mock/wallet"

export const APP_DATA_UPDATED_EVENT = "plantito-app-data-updated"
const APP_DATA_CHANNEL_NAME = "plantito-app-data"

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

function notifyAppDataUpdated() {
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
  activePurchase: PlantMarketPurchase | null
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

type TransactionRow = {
  id: string
  kind: WalletActivity["kind"]
  label: string
  amount: number
  fee: number
  status: WalletActivity["status"]
  created_at: string
}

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
  }
}

export async function loadWalletState(): Promise<AuthenticatedWalletState> {
  const { supabase, userId, email } = await getAuthenticatedUserId()
  const [profileResult, walletResult, transactionsResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, display_name, phone, role, status, created_at, last_active_at")
      .eq("id", userId)
      .single(),
    supabase
      .from("wallet_accounts")
      .select("user_id, deposit_balance, earnings_balance")
      .eq("user_id", userId)
      .single(),
    supabase
      .from("wallet_transactions")
      .select("id, kind, label, amount, fee, status, created_at")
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
    email,
    phone: profile.phone ?? "",
    status: normalizeMemberStatus(profile.status),
    joinedAt: profile.created_at,
    deposit: Number(wallet.deposit_balance),
    earnings: Number(wallet.earnings_balance),
    transactions: (transactionsResult.data as TransactionRow[]).map(mapTransaction),
  }
}

export async function loadWalletTransactions(): Promise<WalletActivity[]> {
  const { supabase, userId } = await getAuthenticatedUserId()
  const { data, error } = await supabase
    .from("wallet_transactions")
    .select("id, kind, label, amount, fee, status, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
  raiseIfError(error)
  return ((data ?? []) as TransactionRow[]).map(mapTransaction)
}

export async function requestDeposit(input: {
  amount: number
  paymentMethodId: string
  reference?: string
}) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_request_deposit", {
    p_amount: input.amount,
    p_payment_method_id: input.paymentMethodId,
    p_reference: input.reference ?? "",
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

export async function purchasePackage(packageId: string) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_purchase_package", {
    p_package_id: packageId,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
  return String(data)
}

type MemberPlantLoadResult = {
  snapshot: MemberPlantSnapshot
  species: PlantSpecies[]
  receivedAt: number
}

let memberPlantRequest: Promise<MemberPlantLoadResult> | null = null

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

  const [profileResult, progressResult, purchasesResult, achievementsResult] =
    await Promise.all([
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
      supabase
        .from("user_achievements")
        .select("badge_id, equipped")
        .eq("user_id", userId)
        .not("claimed_at", "is", null),
    ])

  raiseIfError(profileResult.error)
  raiseIfError(progressResult.error)
  raiseIfError(purchasesResult.error)
  raiseIfError(achievementsResult.error)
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
    badges: (achievementsResult.data ?? []).map((row) => ({
      id: row.badge_id as AchievementBadgeId,
      equipped: row.equipped,
    })),
  }

  return { snapshot, species, receivedAt: performance.now() }
}

export async function loadUserPlantMarketState(): Promise<UserPlantMarketState> {
  const [{ snapshot, species }, packages] = await Promise.all([loadMemberPlant(), loadPackages()])
  const view = getMemberPlantView(snapshot, species, Date.parse(snapshot.serverTime))
  return {
    species, packages, level: Math.max(1, view.level), progress: view.progress,
    currentSpeciesId: view.currentSpecies?.id ?? null,
    activePurchase: view.activeSessions[0]?.purchase ?? null,
  }
}

export async function updateAchievement(action: "claim" | "equip", badgeId: AchievementBadgeId | null) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.rpc("user_update_achievement", { p_action: action, p_badge_id: badgeId })
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function loadReferralSummary() {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_referral_summary")
  raiseIfError(error)
  if (!data) throw new Error("Referral account not found.")
  return data as {
    username: string
    invitedBy: string | null
    invitedCount: number
    qualifyingCount: number
    claimedMilestones?: number[]
  }
}

export async function claimReferralReward(milestonePeople: number) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("user_claim_referral_reward", {
    p_milestone_people: milestonePeople,
  })
  raiseIfError(error)
  notifyAppDataUpdated()
  return Number(data)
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
    name: `${speciesName} · ${stageShortLabel}`,
    durationMinutes,
    price,
    growthBonus: formatGrowthBonus(expNeeded),
    earningsPercent,
    description: `Grow ${speciesName} through ${stageLabel} (${Math.round(currentProgress)}% → ${targetProgress}%) · +${expNeeded} exp.`,
    notes: stageShortLabel,
    notesExpiresAt: null,
    imageDataUrl:
      typeof templateImageUrl === "string" ? templateImageUrl : null,
    growthStage: null,
    speciesId: quotedSpeciesId,
    status: "active",
  }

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
    .select("id, name, kind, account_name, account_number, instructions, status, sort_order")
    .order("sort_order", { ascending: true })
  raiseIfError(error)
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    accountName: row.account_name,
    accountNumber: row.account_number,
    instructions: row.instructions,
    status: row.status,
  })) as PaymentMode[]
}

export async function savePaymentMethod(
  input: Omit<PaymentMode, "id"> & { id?: string },
) {
  const { supabase } = await getAuthenticatedUserId()
  const record = {
    name: input.name.trim(),
    kind: input.kind,
    account_name: input.accountName.trim(),
    account_number: input.accountNumber.trim(),
    instructions: input.instructions.trim(),
    status: input.status,
  }
  const query = input.id
    ? supabase.from("payment_methods").update(record).eq("id", input.id)
    : supabase.from("payment_methods").insert({
        ...record,
        id: `pay-${crypto.randomUUID()}`,
        sort_order: 0,
      })
  const { error } = await query
  raiseIfError(error)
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

export async function deletePaymentMethod(id: string) {
  const { supabase } = await getAuthenticatedUserId()
  const { error } = await supabase.from("payment_methods").delete().eq("id", id)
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
      .select("id, user_id, amount, payment_method_name, reference, status, requested_at, reviewed_at, note")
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
    mapDeposit(row as unknown as Record<string, unknown>, profiles),
  )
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
    .select("id, name, description, skin, unlock_level, enabled, sort_order")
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
    price: Number(row.price),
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
  const stageIndex = PACKAGE_GROWTH_STAGES.findIndex(
    (stage) => stage.stage === pkg.growthStage,
  )
  const { error } = await supabase.from("investment_packages").upsert(
    {
      id: pkg.id,
      species_id: pkg.speciesId == null ? null : String(pkg.speciesId),
      name: pkg.name,
      description: pkg.description,
      duration_minutes: pkg.durationMinutes,
      price: pkg.price,
      growth_percent: Number.parseFloat(pkg.growthBonus) || 0,
      earnings_percent: pkg.earningsPercent,
      growth_stage: pkg.growthStage,
      notes: pkg.notes,
      notes_expires_at:
        pkg.notesExpiresAt == null
          ? null
          : new Date(pkg.notesExpiresAt).toISOString(),
      image_url: pkg.imageDataUrl,
      status: pkg.status,
      sort_order: Math.max(0, pkg.speciesId ?? 0) * 10 + stageIndex + 1,
    },
    { onConflict: "id" },
  )
  raiseIfError(error)
  notifyAppDataUpdated()
}

export async function createAdminPlant(input: {
  name: string
  unlockLevel: number
  description: string
  skin: PlantSkin
}) {
  const { supabase } = await getAuthenticatedUserId()
  const { data, error } = await supabase.rpc("admin_create_plant", {
    p_name: input.name,
    p_unlock_level: input.unlockLevel,
    p_description: input.description,
    p_skin: input.skin,
  })
  raiseIfError(error)
  if (typeof data !== "string" || !Number.isFinite(Number(data))) {
    throw new Error("The new plant could not be created.")
  }
  notifyAppDataUpdated()
  return Number(data)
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
    total_deposits: number
    packages_bought: number
    joined_at: string
    last_active_at: string | null
    referrer: string | null
  }
  return ((data ?? []) as AdminMemberRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    phone: row.phone,
    status: normalizeMemberStatus(row.status),
    balance: Number(row.balance),
    totalDeposits: Number(row.total_deposits),
    packagesBought: Number(row.packages_bought),
    joinedAt: row.joined_at,
    lastActiveAt: row.last_active_at ?? "",
    referrer: row.referrer,
  }))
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
