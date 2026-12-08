export type DepositStatus = "pending" | "confirmed" | "rejected"

/** Display name of a payment mode (GCash, BDO Transfer, …). */
export type PaymentMethod = string

export type Deposit = {
  id: string
  memberId: string
  memberName: string
  username: string
  amount: number
  method: PaymentMethod
  reference: string
  /** Public URL of the uploaded payment receipt image. */
  receiptUrl?: string | null
  status: DepositStatus
  requestedAt: string
  reviewedAt: string | null
  note: string | null
}

export const DEPOSIT_STORAGE_KEY = "plantito-admin-deposits"
export const DEPOSIT_UPDATED_EVENT = "plantito-deposits-updated"

/** All-time confirmed deposit volume used by Overview + Deposit. */
export const CONFIRMED_DEPOSIT_TOTAL = 4_285_750

const members = [
  {
    memberId: "mbr-10482",
    memberName: "Maria Santos",
    username: "msantos",
  },
  {
    memberId: "mbr-10491",
    memberName: "Juan Dela Cruz",
    username: "jdelacruz",
  },
  {
    memberId: "mbr-10512",
    memberName: "Ana Reyes",
    username: "areyes",
  },
  {
    memberId: "mbr-10503",
    memberName: "Carlo Mendoza",
    username: "cmendoza",
  },
  {
    memberId: "mbr-10528",
    memberName: "Sofia Ramirez",
    username: "sramirez",
  },
  {
    memberId: "mbr-10541",
    memberName: "Luis Navarro",
    username: "lnavarro",
  },
  {
    memberId: "mbr-10519",
    memberName: "Elena Cruz",
    username: "ecruz",
  },
  {
    memberId: "mbr-10555",
    memberName: "Diego Bautista",
    username: "dbautista",
  },
] as const

const methods = ["GCash", "Maya", "Bank Transfer"] as const

const confirmedChunks = [
  500_000, 450_000, 400_000, 350_000, 300_000, 275_000, 250_000, 225_000,
  200_000, 180_000, 160_000, 140_000, 120_000, 100_000, 90_000, 80_000, 70_000,
  60_000, 50_000, 40_000, 245_750,
]

function assertConfirmedTotal(deposits: Deposit[]) {
  const total = deposits
    .filter((deposit) => deposit.status === "confirmed")
    .reduce((sum, deposit) => sum + deposit.amount, 0)

  if (total !== CONFIRMED_DEPOSIT_TOTAL) {
    throw new Error(
      `Mock confirmed deposits sum to ${total}, expected ${CONFIRMED_DEPOSIT_TOTAL}`,
    )
  }
}

function buildConfirmedDeposits(): Deposit[] {
  const start = new Date("2026-09-01T10:00:00")

  return confirmedChunks.map((amount, index) => {
    const member = members[index % members.length]
    const method = methods[index % methods.length]
    const requested = new Date(start)
    requested.setDate(start.getDate() + index * 3)
    requested.setHours(9 + (index % 8), (index * 7) % 60, 0, 0)
    const reviewed = new Date(requested)
    reviewed.setMinutes(requested.getMinutes() + 20 + (index % 40))

    const prefix =
      method === "GCash" ? "GC" : method === "Maya" ? "MY" : "BT"

    return {
      id: `dep-c-${String(index + 1).padStart(3, "0")}`,
      memberId: member.memberId,
      memberName: member.memberName,
      username: member.username,
      amount,
      method,
      reference: `${prefix}-${80000000 + index * 137}`,
      status: "confirmed" as const,
      requestedAt: requested.toISOString().slice(0, 19),
      reviewedAt: reviewed.toISOString().slice(0, 19),
      note: null,
    }
  })
}

const queueDeposits: Deposit[] = [
  {
    id: "dep-88421",
    memberId: "mbr-10482",
    memberName: "Maria Santos",
    username: "msantos",
    amount: 5_000,
    method: "GCash",
    reference: "GC-99218473",
    status: "pending",
    requestedAt: "2026-11-29T09:14:00",
    reviewedAt: null,
    note: null,
  },
  {
    id: "dep-88418",
    memberId: "mbr-10491",
    memberName: "Juan Dela Cruz",
    username: "jdelacruz",
    amount: 12_500,
    method: "Maya",
    reference: "MY-55102938",
    status: "pending",
    requestedAt: "2026-11-29T08:42:00",
    reviewedAt: null,
    note: null,
  },
  {
    id: "dep-88409",
    memberId: "mbr-10512",
    memberName: "Ana Reyes",
    username: "areyes",
    amount: 2_000,
    method: "Bank Transfer",
    reference: "BT-88340112",
    status: "pending",
    requestedAt: "2026-11-29T07:55:00",
    reviewedAt: null,
    note: null,
  },
  {
    id: "dep-88348",
    memberId: "mbr-10519",
    memberName: "Elena Cruz",
    username: "ecruz",
    amount: 1_000,
    method: "GCash",
    reference: "GC-11028475",
    status: "rejected",
    requestedAt: "2026-11-28T09:12:00",
    reviewedAt: "2026-11-28T09:55:00",
    note: "Reference number not found in GCash history.",
  },
  {
    id: "dep-88312",
    memberId: "mbr-10555",
    memberName: "Diego Bautista",
    username: "dbautista",
    amount: 4_500,
    method: "Maya",
    reference: "MY-33901827",
    status: "rejected",
    requestedAt: "2026-11-27T15:08:00",
    reviewedAt: "2026-11-27T15:44:00",
    note: "Amount mismatch — sender remitted ₱3,000.",
  },
]

export const mockDeposits: Deposit[] = [
  ...queueDeposits,
  ...buildConfirmedDeposits(),
].sort(
  (a, b) =>
    new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime(),
)

assertConfirmedTotal(mockDeposits)

export function getConfirmedDepositTotal(deposits: Deposit[] = mockDeposits) {
  return deposits
    .filter((deposit) => deposit.status === "confirmed")
    .reduce((sum, deposit) => sum + deposit.amount, 0)
}

function isDeposit(value: unknown): value is Deposit {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<Deposit>
  return (
    typeof row.id === "string" &&
    typeof row.memberId === "string" &&
    typeof row.memberName === "string" &&
    typeof row.username === "string" &&
    typeof row.amount === "number" &&
    typeof row.method === "string" &&
    typeof row.reference === "string" &&
    (row.status === "pending" ||
      row.status === "confirmed" ||
      row.status === "rejected") &&
    typeof row.requestedAt === "string" &&
    (row.reviewedAt === null || typeof row.reviewedAt === "string") &&
    (row.note === null || typeof row.note === "string")
  )
}

function notifyDepositsUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(DEPOSIT_UPDATED_EVENT))
}

/** Seed catalog, or persisted queue when the user has submitted requests. */
export function loadDeposits(): Deposit[] {
  if (typeof window === "undefined") return mockDeposits
  try {
    const raw = window.localStorage.getItem(DEPOSIT_STORAGE_KEY)
    if (!raw) return mockDeposits
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || !parsed.every(isDeposit)) return mockDeposits
    return parsed
  } catch {
    return mockDeposits
  }
}

export function saveDeposits(deposits: Deposit[]) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(DEPOSIT_STORAGE_KEY, JSON.stringify(deposits))
  notifyDepositsUpdated()
}

function referencePrefix(method: string) {
  const compact = method.replace(/\s+/g, "")
  if (/gcash/i.test(method)) return "GC"
  if (/maya/i.test(method)) return "MY"
  if (/bpi/i.test(method)) return "BPI"
  if (/bdo|bank/i.test(method)) return "BT"
  return compact.slice(0, 3).toUpperCase() || "DEP"
}

/** Append a pending deposit from the logged-in member. */
export function enqueueDeposit(input: {
  id: string
  memberId: string
  memberName: string
  username: string
  amount: number
  method: string
}): Deposit {
  const amount = Number(input.amount.toFixed(2))
  const deposit: Deposit = {
    id: input.id,
    memberId: input.memberId,
    memberName: input.memberName,
    username: input.username,
    amount,
    method: input.method,
    reference: `${referencePrefix(input.method)}-${Math.floor(
      10_000_000 + Math.random() * 89_999_999,
    )}`,
    status: "pending",
    requestedAt: new Date().toISOString().slice(0, 19),
    reviewedAt: null,
    note: null,
  }

  const next = [deposit, ...loadDeposits()].sort(
    (a, b) =>
      new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime(),
  )
  saveDeposits(next)
  return deposit
}

