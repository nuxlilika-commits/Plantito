export type PaymentStatus = "active" | "unavailable"

export type PaymentKind = "gcash" | "maya" | "bank" | "bpi" | "gotyme" | "other"

export type PaymentMode = {
  id: string
  name: string
  kind: PaymentKind
  accountName: string
  accountNumber: string
  instructions: string
  status: PaymentStatus
  sortOrder: number
  qrImageUrl: string | null
}

export const PAYMENT_STORAGE_KEY = "pay-yaman-admin-payment-modes"

export const PAYMENT_KIND_OPTIONS = [
  { value: "gcash", label: "GCash" },
  { value: "maya", label: "Maya" },
  { value: "bank", label: "BDO" },
  { value: "bpi", label: "BPI" },
  { value: "gotyme", label: "GoTyme" },
  { value: "other", label: "Other" },
] as const

export const initialPaymentModes: PaymentMode[] = [
  {
    id: "pay-gcash-main",
    name: "GCash",
    kind: "gcash",
    accountName: "Plantito Ops",
    accountNumber: "0917 555 0101",
    instructions: "Send the exact amount, then upload your payment receipt.",
    status: "active",
    sortOrder: 10,
    qrImageUrl: null,
  },
  {
    id: "pay-maya-main",
    name: "Maya",
    kind: "maya",
    accountName: "Plantito Ops",
    accountNumber: "0918 555 0202",
    instructions: "Use Maya Send. Keep the confirmation number handy.",
    status: "active",
    sortOrder: 20,
    qrImageUrl: null,
  },
  {
    id: "pay-bdo",
    name: "BDO Transfer",
    kind: "bank",
    accountName: "Plantito Trading",
    accountNumber: "0012 3456 7890",
    instructions: "Same-bank transfers post faster. Include member username in remarks.",
    status: "active",
    sortOrder: 30,
    qrImageUrl: null,
  },
  {
    id: "pay-bpi",
    name: "BPI Transfer",
    kind: "bpi",
    accountName: "Plantito Trading",
    accountNumber: "9988 7766 5544",
    instructions: "Allow 1 business day for clearing on weekends.",
    status: "unavailable",
    sortOrder: 40,
    qrImageUrl: null,
  },
  {
    id: "pay-gotyme",
    name: "GoTyme",
    kind: "gotyme",
    accountName: "Plantito Trading",
    accountNumber: "0917 555 0303",
    instructions: "Transfer via GoTyme. Include member username in remarks.",
    status: "active",
    sortOrder: 50,
    qrImageUrl: null,
  },
]

function isPaymentMode(value: unknown): value is PaymentMode {
  if (!value || typeof value !== "object") return false
  const mode = value as Partial<PaymentMode>
  return (
    typeof mode.id === "string" &&
    typeof mode.name === "string" &&
    (mode.kind === "gcash" ||
      mode.kind === "maya" ||
      mode.kind === "bank" ||
      mode.kind === "bpi" ||
      mode.kind === "gotyme" ||
      mode.kind === "other") &&
    typeof mode.accountName === "string" &&
    typeof mode.accountNumber === "string" &&
    typeof mode.instructions === "string" &&
    (mode.status === "active" || mode.status === "unavailable")
  )
}

function normalizeModes(modes: PaymentMode[]): PaymentMode[] {
  return modes.map((mode, index) => {
    const kind =
      mode.id === "pay-bpi" && mode.kind === "bank"
        ? ("bpi" as const)
        : mode.kind
    return {
      ...mode,
      kind,
      sortOrder:
        typeof mode.sortOrder === "number" ? mode.sortOrder : (index + 1) * 10,
      qrImageUrl:
        typeof mode.qrImageUrl === "string" && mode.qrImageUrl.trim()
          ? mode.qrImageUrl
          : null,
    }
  })
}

/** Raw stored modes, or null when unset / invalid. */
export function loadStoredPaymentModes(): PaymentMode[] | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(PAYMENT_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return null
    if (!parsed.every(isPaymentMode)) return null
    return normalizeModes(parsed)
  } catch {
    return null
  }
}

/** Admin + member source of truth for payment modes. */
export function loadPaymentModes(): PaymentMode[] {
  return loadStoredPaymentModes() ?? initialPaymentModes
}

export function savePaymentModes(nextModes: PaymentMode[]) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(PAYMENT_STORAGE_KEY, JSON.stringify(nextModes))
}

export function paymentKindLabel(kind: PaymentKind) {
  return PAYMENT_KIND_OPTIONS.find((option) => option.value === kind)?.label ?? kind
}
