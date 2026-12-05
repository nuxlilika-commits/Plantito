import type { PaymentKind } from "@/lib/mock/payment-modes"

export type UserEwallet = {
  id: string
  /** Channel label shown to the member + admin (GCash, Maya, …). */
  name: string
  kind: PaymentKind
  accountName: string
  accountNumber: string
}

export const USER_EWALLET_STORAGE_KEY = "plantito-user-ewallets"
export const USER_EWALLET_UPDATED_EVENT = "plantito-user-ewallets-updated"

export const EWALLET_KIND_OPTIONS = [
  { value: "gcash", label: "GCash" },
  { value: "maya", label: "Maya" },
  { value: "gotyme", label: "GoTyme" },
  { value: "bank", label: "BDO" },
  { value: "bpi", label: "BPI" },
  { value: "other", label: "Other" },
] as const satisfies readonly { value: PaymentKind; label: string }[]

const SEED_EWALLETS: UserEwallet[] = [
  {
    id: "ew-gcash-main",
    name: "GCash",
    kind: "gcash",
    accountName: "Maria Santos",
    accountNumber: "09175520148",
  },
  {
    id: "ew-maya-main",
    name: "Maya",
    kind: "maya",
    accountName: "Maria Santos",
    accountNumber: "09185520148",
  },
]

function isPaymentKind(value: unknown): value is PaymentKind {
  return (
    value === "gcash" ||
    value === "maya" ||
    value === "bank" ||
    value === "bpi" ||
    value === "gotyme" ||
    value === "other"
  )
}

function normalizeEwallet(value: unknown): UserEwallet | null {
  if (!value || typeof value !== "object") return null
  const row = value as Partial<UserEwallet>
  if (
    typeof row.id !== "string" ||
    typeof row.name !== "string" ||
    !isPaymentKind(row.kind) ||
    typeof row.accountName !== "string" ||
    typeof row.accountNumber !== "string"
  ) {
    return null
  }
  const accountName = row.accountName.trim()
  const accountNumber = row.accountNumber.replace(/\D/g, "")
  if (!accountName || !accountNumber) return null
  return {
    id: row.id,
    name: row.name.trim() || labelForKind(row.kind),
    kind: row.kind,
    accountName,
    accountNumber,
  }
}

export function labelForKind(kind: PaymentKind) {
  return (
    EWALLET_KIND_OPTIONS.find((option) => option.value === kind)?.label ??
    "E-wallet"
  )
}

function notifyUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(USER_EWALLET_UPDATED_EVENT))
}

export function loadUserEwallets(): UserEwallet[] {
  if (typeof window === "undefined") return SEED_EWALLETS.map((row) => ({ ...row }))
  try {
    const raw = window.localStorage.getItem(USER_EWALLET_STORAGE_KEY)
    if (!raw) {
      const seed = SEED_EWALLETS.map((row) => ({ ...row }))
      window.localStorage.setItem(USER_EWALLET_STORAGE_KEY, JSON.stringify(seed))
      return seed
    }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return SEED_EWALLETS.map((row) => ({ ...row }))
    const next = parsed
      .map(normalizeEwallet)
      .filter((row): row is UserEwallet => row !== null)
    return next.length > 0 ? next : SEED_EWALLETS.map((row) => ({ ...row }))
  } catch {
    return SEED_EWALLETS.map((row) => ({ ...row }))
  }
}

export function saveUserEwallets(wallets: UserEwallet[]) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(USER_EWALLET_STORAGE_KEY, JSON.stringify(wallets))
  notifyUpdated()
}

export function getUserEwallet(id: string) {
  return loadUserEwallets().find((wallet) => wallet.id === id) ?? null
}

export function addUserEwallet(input: {
  kind: PaymentKind
  accountName: string
  accountNumber: string
  name?: string
}): { ok: true; wallet: UserEwallet } | { ok: false; error: "invalid" } {
  const accountName = input.accountName.trim()
  const accountNumber = input.accountNumber.replace(/\D/g, "")
  if (!accountName || !accountNumber) {
    return { ok: false, error: "invalid" }
  }
  const wallet: UserEwallet = {
    id: `ew-${Date.now()}`,
    name: input.name?.trim() || labelForKind(input.kind),
    kind: input.kind,
    accountName,
    accountNumber,
  }
  saveUserEwallets([wallet, ...loadUserEwallets()])
  return { ok: true, wallet }
}
