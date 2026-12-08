import { enqueueDeposit } from "@/lib/mock/deposits"
import { CURRENT_MEMBER_ID } from "@/lib/mock/members"
import { loadPaymentModes } from "@/lib/mock/payment-modes"
import { getUserEwallet } from "@/lib/mock/user-ewallets"
import { enqueueWithdrawal } from "@/lib/mock/withdrawals"

export type WalletActivityKind =
  | "deposit"
  | "withdrawal"
  | "package"
  | "earning"

export type WalletActivityStatus = "pending" | "completed" | "rejected"

/** Optional related details for the transaction detail drawer. */
export type WalletActivityDetails = {
  method?: string | null
  accountName?: string | null
  accountNumber?: string | null
  note?: string | null
  /** When the member submitted the deposit/withdrawal request. */
  requestedAt?: string | null
  /** When an admin approved or rejected the request. */
  reviewedAt?: string | null
  packageName?: string | null
  durationMinutes?: number | null
  earningsPercent?: number | null
  claimAmount?: number | null
  investedAmount?: number | null
}

export type WalletActivity = {
  id: string
  kind: WalletActivityKind
  label: string
  amount: number
  /** Secondary amount shown under the primary (e.g. fee). */
  fee?: number
  status: WalletActivityStatus
  at: string
  details?: WalletActivityDetails
}

export type WalletProfile = {
  memberName: string
  username: string
  accountId: string
  avatarUrl?: string | null
}

export type WalletState = WalletProfile & {
  /** Non-refundable deposits reserved for watering investments. */
  deposit: number
  /** Claimed plant earnings, spendable on bundles or withdrawals. */
  earnings: number
  transactions: WalletActivity[]
}

export const WALLET_STORAGE_KEY = "plantito-user-wallet"
export const WALLET_UPDATED_EVENT = "plantito-wallet-updated"
export const INITIAL_DEPOSIT_BALANCE = 10_000

const defaultProfile: WalletProfile = {
  memberName: "Maria Santos",
  username: "msantos",
  accountId: "1289440585",
}

function defaultWalletState(): WalletState {
  return {
    ...defaultProfile,
    deposit: INITIAL_DEPOSIT_BALANCE,
    earnings: 0,
    transactions: [],
  }
}

function isWalletActivity(value: unknown): value is WalletActivity {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<WalletActivity>
  return (
    typeof row.id === "string" &&
    (row.kind === "deposit" ||
      row.kind === "withdrawal" ||
      row.kind === "package" ||
      row.kind === "earning") &&
    typeof row.label === "string" &&
    typeof row.amount === "number" &&
    (row.status === "pending" ||
      row.status === "completed" ||
      row.status === "rejected") &&
    typeof row.at === "string"
  )
}

function migrateWalletState(value: Record<string, unknown>): WalletState | null {
  const memberName = value.memberName
  const username = value.username
  const accountId = value.accountId
  const transactions = value.transactions

  if (
    typeof memberName !== "string" ||
    typeof username !== "string" ||
    typeof accountId !== "string" ||
    !Array.isArray(transactions) ||
    !transactions.every(isWalletActivity)
  ) {
    return null
  }

  if (typeof value.deposit === "number" && typeof value.earnings === "number") {
    return {
      memberName,
      username,
      accountId,
      deposit: value.deposit,
      earnings: value.earnings,
      transactions,
    }
  }

  // Legacy single-balance wallets
  if (typeof value.available === "number") {
    return {
      memberName,
      username,
      accountId,
      deposit: value.available,
      earnings: 0,
      transactions,
    }
  }

  return null
}

function notifyWalletUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(WALLET_UPDATED_EVENT))
}

export function loadWalletState(): WalletState {
  if (typeof window === "undefined") return defaultWalletState()
  try {
    const raw = window.localStorage.getItem(WALLET_STORAGE_KEY)
    if (!raw) return defaultWalletState()
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return defaultWalletState()
    return migrateWalletState(parsed as Record<string, unknown>) ?? defaultWalletState()
  } catch {
    return defaultWalletState()
  }
}

export function saveWalletState(state: WalletState) {
  window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(state))
  notifyWalletUpdated()
}

/** Deposit balance used for watering investments. */
export function getWalletBalance() {
  return loadWalletState().deposit
}

export function getWalletEarnings() {
  return loadWalletState().earnings
}

export function getWalletTransactions() {
  return loadWalletState().transactions
}

export function getWalletProfile(): WalletProfile {
  const state = loadWalletState()
  return {
    memberName: state.memberName,
    username: state.username,
    accountId: state.accountId,
  }
}

export type ChargeResult =
  | { ok: true; activity: WalletActivity; deposit: number; earnings: number }
  | { ok: false; error: "insufficient_funds"; deposit: number; earnings: number }

/** Deduct from deposit balance for an investment purchase. */
export function chargeWallet(input: {
  amount: number
  label: string
  kind?: Exclude<WalletActivityKind, "deposit" | "earning">
  fee?: number
  id?: string
}): ChargeResult {
  const state = loadWalletState()
  if (input.amount <= 0) {
    return {
      ok: false,
      error: "insufficient_funds",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }
  if (state.deposit < input.amount) {
    return {
      ok: false,
      error: "insufficient_funds",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const activity: WalletActivity = {
    id: input.id ?? `txn-${Date.now()}`,
    kind: input.kind ?? "package",
    label: input.label,
    amount: -input.amount,
    fee: input.fee ?? 0,
    status: "completed",
    at: new Date().toISOString(),
  }

  const next: WalletState = {
    ...state,
    deposit: Number((state.deposit - input.amount).toFixed(2)),
    transactions: [activity, ...state.transactions],
  }
  saveWalletState(next)
  return {
    ok: true,
    activity,
    deposit: next.deposit,
    earnings: next.earnings,
  }
}

/** Deduct from plant earnings and append a completed outgoing transaction. */
export function chargePlantEarnings(input: {
  amount: number
  label: string
  kind?: Exclude<WalletActivityKind, "deposit" | "earning">
  fee?: number
  id?: string
}): ChargeResult {
  const state = loadWalletState()
  if (input.amount <= 0 || state.earnings < input.amount) {
    return {
      ok: false,
      error: "insufficient_funds",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const activity: WalletActivity = {
    id: input.id ?? `txn-${Date.now()}`,
    kind: input.kind ?? "package",
    label: input.label,
    amount: -input.amount,
    fee: input.fee ?? 0,
    status: "completed",
    at: new Date().toISOString(),
  }

  const next: WalletState = {
    ...state,
    earnings: Number((state.earnings - input.amount).toFixed(2)),
    transactions: [activity, ...state.transactions],
  }
  saveWalletState(next)
  return {
    ok: true,
    activity,
    deposit: next.deposit,
    earnings: next.earnings,
  }
}

/** Credit claimed watering earnings into the earnings balance. */
export function creditEarnings(input: {
  amount: number
  label: string
  id?: string
}): { ok: true; activity: WalletActivity; deposit: number; earnings: number } {
  const state = loadWalletState()
  const activity: WalletActivity = {
    id: input.id ?? `earn-${Date.now()}`,
    kind: "earning",
    label: input.label,
    amount: Math.abs(input.amount),
    fee: 0,
    status: "completed",
    at: new Date().toISOString(),
  }

  const next: WalletState = {
    ...state,
    earnings: Number((state.earnings + Math.abs(input.amount)).toFixed(2)),
    transactions: [activity, ...state.transactions],
  }
  saveWalletState(next)
  return {
    ok: true,
    activity,
    deposit: next.deposit,
    earnings: next.earnings,
  }
}

export type FundResult =
  | { ok: true; activity: WalletActivity; deposit: number; earnings: number }
  | {
      ok: false
      error: "invalid_amount" | "insufficient_earnings" | "method_unavailable"
      deposit: number
      earnings: number
    }

/**
 * Submit a deposit for admin review.
 * Credits deposit balance only after confirmation.
 */
export function requestDeposit(input: {
  amount: number
  /** Payment mode display name from admin. */
  method: string
}): FundResult {
  const state = loadWalletState()
  const amount = Number(input.amount.toFixed(2))
  if (!(amount > 0)) {
    return {
      ok: false,
      error: "invalid_amount",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const method = loadPaymentModes().find(
    (item) => item.name === input.method && item.status === "active",
  )
  const methodName = method?.name ?? null
  if (!methodName) {
    return {
      ok: false,
      error: "method_unavailable",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const id = `dep-${Date.now()}`
  const activity: WalletActivity = {
    id,
    kind: "deposit",
    label: `${methodName} deposit`,
    amount,
    fee: 0,
    status: "pending",
    at: new Date().toISOString(),
  }

  const next: WalletState = {
    ...state,
    transactions: [activity, ...state.transactions],
  }
  saveWalletState(next)

  enqueueDeposit({
    id,
    memberId: CURRENT_MEMBER_ID,
    memberName: state.memberName,
    username: state.username,
    amount,
    method: methodName,
  })

  return {
    ok: true,
    activity,
    deposit: next.deposit,
    earnings: next.earnings,
  }
}

/**
 * Submit a withdrawal for admin review.
 * Holds (debits) earnings immediately; restores them if rejected.
 * Pays out to the member’s own e-wallet — not admin payment modes.
 */
export function requestWithdrawal(input: {
  amount: number
  /** User e-wallet id. */
  ewalletId: string
}): FundResult {
  const state = loadWalletState()
  const amount = Number(input.amount.toFixed(2))
  if (!(amount > 0)) {
    return {
      ok: false,
      error: "invalid_amount",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }
  if (state.earnings < amount) {
    return {
      ok: false,
      error: "insufficient_earnings",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const ewallet = getUserEwallet(input.ewalletId)
  if (!ewallet) {
    return {
      ok: false,
      error: "method_unavailable",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const id = `wd-${Date.now()}`
  const activity: WalletActivity = {
    id,
    kind: "withdrawal",
    label: `${ewallet.name} withdrawal`,
    amount: -amount,
    fee: 0,
    status: "pending",
    at: new Date().toISOString(),
  }

  const next: WalletState = {
    ...state,
    earnings: Number((state.earnings - amount).toFixed(2)),
    transactions: [activity, ...state.transactions],
  }
  saveWalletState(next)

  enqueueWithdrawal({
    id,
    memberId: CURRENT_MEMBER_ID,
    memberName: state.memberName,
    username: state.username,
    amount,
    method: ewallet.name,
    accountName: ewallet.accountName,
    accountNumber: ewallet.accountNumber,
  })

  return {
    ok: true,
    activity,
    deposit: next.deposit,
    earnings: next.earnings,
  }
}

export type ReviewResult =
  | { ok: true; deposit: number; earnings: number }
  | { ok: false; error: "not_found" | "not_pending"; deposit: number; earnings: number }

/** Apply admin deposit confirmation / rejection to the member wallet. */
export function finalizeDepositReview(
  id: string,
  decision: "confirmed" | "rejected",
): ReviewResult {
  const state = loadWalletState()
  const index = state.transactions.findIndex(
    (row) => row.id === id && row.kind === "deposit",
  )
  if (index < 0) {
    return {
      ok: false,
      error: "not_found",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const activity = state.transactions[index]
  if (activity.status !== "pending") {
    return {
      ok: false,
      error: "not_pending",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const credit = decision === "confirmed" ? Math.abs(activity.amount) : 0
  const reviewedAt = new Date().toISOString()
  const next: WalletState = {
    ...state,
    deposit: Number((state.deposit + credit).toFixed(2)),
    transactions: state.transactions.map((row, rowIndex) =>
      rowIndex === index
        ? {
            ...row,
            status: decision === "confirmed" ? "completed" : "rejected",
            // Completed/rejected activity counts on review day, not request day.
            at: reviewedAt,
          }
        : row,
    ),
  }
  saveWalletState(next)
  return { ok: true, deposit: next.deposit, earnings: next.earnings }
}

/** Apply admin withdrawal approval / rejection to the member wallet. */
export function finalizeWithdrawalReview(
  id: string,
  decision: "approved" | "rejected",
): ReviewResult {
  const state = loadWalletState()
  const index = state.transactions.findIndex(
    (row) => row.id === id && row.kind === "withdrawal",
  )
  if (index < 0) {
    return {
      ok: false,
      error: "not_found",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const activity = state.transactions[index]
  if (activity.status !== "pending") {
    return {
      ok: false,
      error: "not_pending",
      deposit: state.deposit,
      earnings: state.earnings,
    }
  }

  const held = Math.abs(activity.amount)
  const reviewedAt = new Date().toISOString()
  const next: WalletState = {
    ...state,
    earnings:
      decision === "rejected"
        ? Number((state.earnings + held).toFixed(2))
        : state.earnings,
    transactions: state.transactions.map((row, rowIndex) =>
      rowIndex === index
        ? {
            ...row,
            status: decision === "approved" ? "completed" : "rejected",
            // Completed/rejected activity counts on review day, not request day.
            at: reviewedAt,
          }
        : row,
    ),
  }
  saveWalletState(next)
  return { ok: true, deposit: next.deposit, earnings: next.earnings }
}
