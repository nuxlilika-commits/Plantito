export type WithdrawalStatus = "pending" | "approved" | "rejected"

/** Display name of a payout channel (GCash, BDO Transfer, …). */
export type PayoutMethod = string

export type Withdrawal = {
  id: string
  memberId: string
  memberName: string
  username: string
  amount: number
  method: PayoutMethod
  accountName: string
  accountNumber: string
  status: WithdrawalStatus
  requestedAt: string
  reviewedAt: string | null
  note: string | null
}

export const WITHDRAWAL_STORAGE_KEY = "plantito-admin-withdrawals"
export const WITHDRAWAL_UPDATED_EVENT = "plantito-withdrawals-updated"

/** All-time approved withdrawal volume used by Overview + Withdrawal. */
export const APPROVED_WITHDRAWAL_TOTAL = 1_942_300

const members = [
  {
    memberId: "mbr-10482",
    memberName: "Maria Santos",
    username: "msantos",
    accountName: "Maria Santos",
  },
  {
    memberId: "mbr-10491",
    memberName: "Juan Dela Cruz",
    username: "jdelacruz",
    accountName: "Juan Dela Cruz",
  },
  {
    memberId: "mbr-10512",
    memberName: "Ana Reyes",
    username: "areyes",
    accountName: "Ana Reyes",
  },
  {
    memberId: "mbr-10503",
    memberName: "Carlo Mendoza",
    username: "cmendoza",
    accountName: "Carlo Mendoza",
  },
  {
    memberId: "mbr-10528",
    memberName: "Sofia Ramirez",
    username: "sramirez",
    accountName: "Sofia Ramirez",
  },
  {
    memberId: "mbr-10541",
    memberName: "Luis Navarro",
    username: "lnavarro",
    accountName: "Luis Navarro",
  },
  {
    memberId: "mbr-10519",
    memberName: "Elena Cruz",
    username: "ecruz",
    accountName: "Elena Cruz",
  },
  {
    memberId: "mbr-10555",
    memberName: "Diego Bautista",
    username: "dbautista",
    accountName: "Diego Bautista",
  },
] as const

const methods = ["GCash", "Maya", "Bank Transfer"] as const

const approvedChunks = [
  220_000, 200_000, 180_000, 160_000, 140_000, 120_000, 110_000, 100_000,
  90_000, 80_000, 75_000, 70_000, 65_000, 60_000, 55_000, 50_000, 45_000,
  40_000, 35_000, 30_000, 17_300,
]

function assertApprovedTotal(withdrawals: Withdrawal[]) {
  const total = withdrawals
    .filter((withdrawal) => withdrawal.status === "approved")
    .reduce((sum, withdrawal) => sum + withdrawal.amount, 0)

  if (total !== APPROVED_WITHDRAWAL_TOTAL) {
    throw new Error(
      `Mock approved withdrawals sum to ${total}, expected ${APPROVED_WITHDRAWAL_TOTAL}`,
    )
  }
}

function accountNumberFor(method: (typeof methods)[number], index: number) {
  if (method === "Bank Transfer") {
    return `00${String(9123456780 + index * 17).slice(0, 10)}`
  }
  return `09${String(1710000000 + index * 91).slice(0, 9)}`
}

function buildApprovedWithdrawals(): Withdrawal[] {
  const start = new Date("2026-09-05T11:00:00")

  return approvedChunks.map((amount, index) => {
    const member = members[index % members.length]
    const method = methods[index % methods.length]
    const requested = new Date(start)
    requested.setDate(start.getDate() + index * 3)
    requested.setHours(10 + (index % 7), (index * 11) % 60, 0, 0)
    const reviewed = new Date(requested)
    reviewed.setMinutes(requested.getMinutes() + 30 + (index % 50))

    return {
      id: `wdr-a-${String(index + 1).padStart(3, "0")}`,
      memberId: member.memberId,
      memberName: member.memberName,
      username: member.username,
      amount,
      method,
      accountName: member.accountName,
      accountNumber: accountNumberFor(method, index),
      status: "approved" as const,
      requestedAt: requested.toISOString().slice(0, 19),
      reviewedAt: reviewed.toISOString().slice(0, 19),
      note: null,
    }
  })
}

const queueWithdrawals: Withdrawal[] = [
  {
    id: "wdr-55201",
    memberId: "mbr-10482",
    memberName: "Maria Santos",
    username: "msantos",
    amount: 3_500,
    method: "GCash",
    accountName: "Maria Santos",
    accountNumber: "09175520148",
    status: "pending",
    requestedAt: "2026-11-29T10:22:00",
    reviewedAt: null,
    note: null,
  },
  {
    id: "wdr-55194",
    memberId: "mbr-10491",
    memberName: "Juan Dela Cruz",
    username: "jdelacruz",
    amount: 8_000,
    method: "Maya",
    accountName: "Juan Dela Cruz",
    accountNumber: "09182207781",
    status: "pending",
    requestedAt: "2026-11-29T09:48:00",
    reviewedAt: null,
    note: null,
  },
  {
    id: "wdr-55180",
    memberId: "mbr-10512",
    memberName: "Ana Reyes",
    username: "areyes",
    amount: 1_500,
    method: "Bank Transfer",
    accountName: "Ana Reyes",
    accountNumber: "001234567890",
    status: "pending",
    requestedAt: "2026-11-29T08:15:00",
    reviewedAt: null,
    note: null,
  },
  {
    id: "wdr-55112",
    memberId: "mbr-10519",
    memberName: "Elena Cruz",
    username: "ecruz",
    amount: 2_000,
    method: "GCash",
    accountName: "Elena M Cruz",
    accountNumber: "09170001122",
    status: "rejected",
    requestedAt: "2026-11-28T14:20:00",
    reviewedAt: "2026-11-28T15:05:00",
    note: "Account name does not match registered member name.",
  },
  {
    id: "wdr-55088",
    memberId: "mbr-10555",
    memberName: "Diego Bautista",
    username: "dbautista",
    amount: 6_000,
    method: "Maya",
    accountName: "Diego Bautista",
    accountNumber: "09198887766",
    status: "rejected",
    requestedAt: "2026-11-27T16:40:00",
    reviewedAt: "2026-11-27T17:12:00",
    note: "Insufficient available balance at time of review.",
  },
]

export const mockWithdrawals: Withdrawal[] = [
  ...queueWithdrawals,
  ...buildApprovedWithdrawals(),
].sort(
  (a, b) =>
    new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime(),
)

assertApprovedTotal(mockWithdrawals)

export function getApprovedWithdrawalTotal(
  withdrawals: Withdrawal[] = mockWithdrawals,
) {
  return withdrawals
    .filter((withdrawal) => withdrawal.status === "approved")
    .reduce((sum, withdrawal) => sum + withdrawal.amount, 0)
}

function isWithdrawal(value: unknown): value is Withdrawal {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<Withdrawal>
  return (
    typeof row.id === "string" &&
    typeof row.memberId === "string" &&
    typeof row.memberName === "string" &&
    typeof row.username === "string" &&
    typeof row.amount === "number" &&
    typeof row.method === "string" &&
    typeof row.accountName === "string" &&
    typeof row.accountNumber === "string" &&
    (row.status === "pending" ||
      row.status === "approved" ||
      row.status === "rejected") &&
    typeof row.requestedAt === "string" &&
    (row.reviewedAt === null || typeof row.reviewedAt === "string") &&
    (row.note === null || typeof row.note === "string")
  )
}

function notifyWithdrawalsUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(WITHDRAWAL_UPDATED_EVENT))
}

/** Seed catalog, or persisted queue when the user has submitted requests. */
export function loadWithdrawals(): Withdrawal[] {
  if (typeof window === "undefined") return mockWithdrawals
  try {
    const raw = window.localStorage.getItem(WITHDRAWAL_STORAGE_KEY)
    if (!raw) return mockWithdrawals
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || !parsed.every(isWithdrawal)) {
      return mockWithdrawals
    }
    return parsed
  } catch {
    return mockWithdrawals
  }
}

export function saveWithdrawals(withdrawals: Withdrawal[]) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(
    WITHDRAWAL_STORAGE_KEY,
    JSON.stringify(withdrawals),
  )
  notifyWithdrawalsUpdated()
}

/** Append a pending withdrawal from the logged-in member. */
export function enqueueWithdrawal(input: {
  id: string
  memberId: string
  memberName: string
  username: string
  amount: number
  method: string
  accountName: string
  accountNumber: string
}): Withdrawal {
  const amount = Number(input.amount.toFixed(2))
  const withdrawal: Withdrawal = {
    id: input.id,
    memberId: input.memberId,
    memberName: input.memberName,
    username: input.username,
    amount,
    method: input.method,
    accountName: input.accountName,
    accountNumber: input.accountNumber,
    status: "pending",
    requestedAt: new Date().toISOString().slice(0, 19),
    reviewedAt: null,
    note: null,
  }

  const next = [withdrawal, ...loadWithdrawals()].sort(
    (a, b) =>
      new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime(),
  )
  saveWithdrawals(next)
  return withdrawal
}

