import { REFERRAL_MIN_DEPOSIT } from "@/lib/referral-rewards"

export type MemberStatus = "inactive" | "active" | "suspended"

/** Logged-in demo member — Maria Santos (matches wallet + admin catalog). */
export const CURRENT_MEMBER_ID = "mbr-10482"

export type Member = {
  id: string
  name: string
  username: string
  email: string
  phone: string
  status: MemberStatus
  balance: number
  /** Wallet deposit credits available for packages. */
  depositBalance: number
  /** Wallet earnings available for withdrawal. */
  earningsBalance: number
  totalDeposits: number
  packagesBought: number
  joinedAt: string
  lastActiveAt: string
  referrer: string | null
  /** Direct invitees who signed up with this member's code. */
  invitedCount: number
  /** Invitees who deposited ≥ referral minimum. */
  qualifyingCount: number
}

type MemberSeed = Omit<
  Member,
  "invitedCount" | "qualifyingCount" | "depositBalance" | "earningsBalance"
>

export type MemberCatalogStats = {
  total: number
  active: number
  inactive: number
  suspended: number
}

/** Target catalog counts shared by Overview + Members (derived from mockMembers). */
export const MEMBER_CATALOG_STATS: MemberCatalogStats = {
  total: 12_486,
  active: 3_812,
  inactive: 6_200,
  suspended: 2_474,
}

/** Named seed rows aligned with the deposits mock. */
const seedMembers: MemberSeed[] = [
  {
    id: "mbr-10482",
    name: "Maria Santos",
    username: "msantos",
    email: "maria.santos@email.com",
    phone: "+63 917 552 0148",
    status: "active",
    balance: 12_450,
    totalDeposits: 48_000,
    packagesBought: 6,
    joinedAt: "2026-09-12",
    lastActiveAt: "2026-11-29",
    referrer: "jdelacruz",
  },
  {
    id: "mbr-10491",
    name: "Juan Dela Cruz",
    username: "jdelacruz",
    email: "juan.dc@email.com",
    phone: "+63 918 220 7781",
    status: "active",
    balance: 3_200,
    totalDeposits: 95_500,
    packagesBought: 14,
    joinedAt: "2026-08-03",
    lastActiveAt: "2026-11-28",
    referrer: null,
  },
  {
    id: "mbr-10512",
    name: "Ana Reyes",
    username: "areyes",
    email: "ana.reyes@email.com",
    phone: "+63 919 441 0032",
    status: "active",
    balance: 6_800,
    totalDeposits: 28_400,
    packagesBought: 4,
    joinedAt: "2026-10-11",
    lastActiveAt: "2026-11-29",
    referrer: "msantos",
  },
  {
    id: "mbr-10503",
    name: "Carlo Mendoza",
    username: "cmendoza",
    email: "carlo.m@email.com",
    phone: "+63 920 118 6640",
    status: "active",
    balance: 27_800,
    totalDeposits: 62_300,
    packagesBought: 8,
    joinedAt: "2026-10-18",
    lastActiveAt: "2026-11-29",
    referrer: "jdelacruz",
  },
  {
    id: "mbr-10528",
    name: "Sofia Ramirez",
    username: "sramirez",
    email: "sofia.r@email.com",
    phone: "+63 923 660 1427",
    status: "active",
    balance: 8_950,
    totalDeposits: 31_200,
    packagesBought: 5,
    joinedAt: "2026-10-02",
    lastActiveAt: "2026-11-26",
    referrer: "msantos",
  },
  {
    id: "mbr-10541",
    name: "Luis Navarro",
    username: "lnavarro",
    email: "luis.n@email.com",
    phone: "+63 915 883 5091",
    status: "active",
    balance: 1_100,
    totalDeposits: 22_400,
    packagesBought: 4,
    joinedAt: "2026-11-01",
    lastActiveAt: "2026-11-29",
    referrer: "jdelacruz",
  },
  {
    id: "mbr-10519",
    name: "Elena Cruz",
    username: "ecruz",
    email: "elena.cruz@email.com",
    phone: "+63 921 774 2199",
    status: "suspended",
    balance: 450,
    totalDeposits: 18_700,
    packagesBought: 3,
    joinedAt: "2026-09-30",
    lastActiveAt: "2026-11-10",
    referrer: null,
  },
  {
    id: "mbr-10555",
    name: "Diego Bautista",
    username: "dbautista",
    email: "diego.b@email.com",
    phone: "+63 917 991 3340",
    status: "suspended",
    balance: 0,
    totalDeposits: 41_800,
    packagesBought: 9,
    joinedAt: "2026-07-22",
    lastActiveAt: "2026-10-15",
    referrer: null,
  },
  {
    id: "mbr-10533",
    name: "Paolo Villanueva",
    username: "pvilla",
    email: "paolo.v@email.com",
    phone: "+63 922 305 8814",
    status: "inactive",
    balance: 500,
    totalDeposits: 500,
    packagesBought: 0,
    joinedAt: "2026-11-28",
    lastActiveAt: "2026-11-28",
    referrer: "cmendoza",
  },
  {
    id: "mbr-10548",
    name: "Katrina Lopez",
    username: "katlopez",
    email: "katrina.l@email.com",
    phone: "+63 916 402 7753",
    status: "inactive",
    balance: 0,
    totalDeposits: 0,
    packagesBought: 0,
    joinedAt: "2026-11-29",
    lastActiveAt: "2026-11-29",
    referrer: "sramirez",
  },
]

const firstNames = [
  "Andres",
  "Bianca",
  "Cristina",
  "Daniel",
  "Elena",
  "Felix",
  "Gina",
  "Harold",
  "Isabel",
  "Jasper",
  "Karen",
  "Leo",
  "Monica",
  "Nathan",
  "Olivia",
  "Patrick",
  "Queenie",
  "Ramon",
  "Sandra",
  "Tomas",
  "Ursula",
  "Victor",
  "Wendy",
  "Xavier",
  "Yvonne",
  "Zach",
]

const lastNames = [
  "Aguilar",
  "Bautista",
  "Castillo",
  "Domingo",
  "Espino",
  "Flores",
  "Garcia",
  "Hernandez",
  "Ibarra",
  "Jimenez",
  "Cruz",
  "Lopez",
  "Martinez",
  "Natividad",
  "Ocampo",
  "Pascual",
  "Quinto",
  "Ramos",
  "Santos",
  "Torres",
  "Ubaldo",
  "Villanueva",
  "Wong",
  "Yap",
  "Zamora",
]

const seedUsernames = seedMembers.map((member) => member.username)

function padDate(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

function buildGeneratedMembers(): MemberSeed[] {
  const seedCounts = seedMembers.reduce(
    (acc, member) => {
      acc[member.status] += 1
      return acc
    },
    { active: 0, inactive: 0, suspended: 0 },
  )

  const needed: Record<MemberStatus, number> = {
    active: MEMBER_CATALOG_STATS.active - seedCounts.active,
    inactive: MEMBER_CATALOG_STATS.inactive - seedCounts.inactive,
    suspended: MEMBER_CATALOG_STATS.suspended - seedCounts.suspended,
  }

  const generated: MemberSeed[] = []
  let seq = 0

  for (const status of ["active", "inactive", "suspended"] as const) {
    for (let i = 0; i < needed[status]; i += 1) {
      const index = seq
      const first = firstNames[index % firstNames.length]
      const last = lastNames[Math.floor(index / firstNames.length) % lastNames.length]
      const username = `${first[0].toLowerCase()}${last.toLowerCase()}${index}`
      const idNum = 20_000 + index
      const joinDay = 1 + (index % 28)
      const joinMonth = 1 + (index % 11)
      const activeDay = 1 + ((index * 3) % 28)
      const referrer =
        index % 5 === 0 ? null : seedUsernames[index % seedUsernames.length]

      const balance =
        status === "inactive"
          ? index % 4 === 0
            ? 500
            : 0
          : status === "suspended"
            ? (index * 37) % 800
            : 500 + ((index * 173) % 40_000)

      const totalDeposits =
        status === "inactive"
          ? balance
          : 1_000 + ((index * 419) % 120_000)

      const packagesBought =
        status === "inactive" ? 0 : status === "suspended" ? 1 + (index % 8) : 1 + (index % 16)

      generated.push({
        id: `mbr-${idNum}`,
        name: `${first} ${last}`,
        username,
        email: `${username}@email.com`,
        phone: `+63 9${String(100_000_000 + ((index * 7919) % 89_999_999)).slice(0, 9)}`,
        status,
        balance,
        totalDeposits,
        packagesBought,
        joinedAt: padDate(2025 + (index % 2), joinMonth, joinDay),
        lastActiveAt: padDate(
          2026,
          status === "suspended" ? 1 + (index % 9) : 8 + (index % 4),
          activeDay,
        ),
        referrer,
      })

      seq += 1
    }
  }

  return generated
}

function withMemberDerivedFields(members: MemberSeed[]): Member[] {
  const inviteesByReferrer = new Map<string, MemberSeed[]>()
  for (const member of members) {
    if (!member.referrer) continue
    const list = inviteesByReferrer.get(member.referrer)
    if (list) list.push(member)
    else inviteesByReferrer.set(member.referrer, [member])
  }

  return members.map((member) => {
    const invitees = inviteesByReferrer.get(member.username) ?? []
    const earningsBalance = Math.floor(member.balance * 0.35)
    return {
      ...member,
      depositBalance: Math.max(0, member.balance - earningsBalance),
      earningsBalance,
      invitedCount: invitees.length,
      qualifyingCount: invitees.filter(
        (invitee) => invitee.totalDeposits >= REFERRAL_MIN_DEPOSIT,
      ).length,
    }
  })
}

function countMemberStats(members: Member[]): MemberCatalogStats {
  return members.reduce(
    (acc, member) => {
      acc.total += 1
      acc[member.status] += 1
      return acc
    },
    { total: 0, active: 0, inactive: 0, suspended: 0 },
  )
}

function assertCatalogStats(stats: MemberCatalogStats) {
  const sum = stats.active + stats.inactive + stats.suspended
  if (sum !== stats.total) {
    throw new Error(
      `Member catalog stats mismatch: active+inactive+suspended=${sum}, total=${stats.total}`,
    )
  }

  if (
    stats.total !== MEMBER_CATALOG_STATS.total ||
    stats.active !== MEMBER_CATALOG_STATS.active ||
    stats.inactive !== MEMBER_CATALOG_STATS.inactive ||
    stats.suspended !== MEMBER_CATALOG_STATS.suspended
  ) {
    throw new Error(
      `Member catalog stats drifted from target: got ${JSON.stringify(stats)}, expected ${JSON.stringify(MEMBER_CATALOG_STATS)}`,
    )
  }
}

export const mockMembers: Member[] = withMemberDerivedFields([
  ...seedMembers,
  ...buildGeneratedMembers(),
]).sort(
  (a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime(),
)

assertCatalogStats(countMemberStats(mockMembers))

export function getMemberCatalogStats(
  members: Member[] = mockMembers,
): MemberCatalogStats {
  return countMemberStats(members)
}

export const MEMBER_SUSPENDED_STORAGE_KEY = "plantito-member-suspended"
export const MEMBER_UPDATED_EVENT = "plantito-member-updated"

const seedSuspendedIds = mockMembers
  .filter((member) => member.status === "suspended")
  .map((member) => member.id)

function notifyMemberUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(MEMBER_UPDATED_EVENT))
}

function parseIdList(raw: string | null): string[] | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return null
    return parsed.filter((id): id is string => typeof id === "string")
  } catch {
    return null
  }
}

export function loadSuspendedIds(): Set<string> {
  if (typeof window === "undefined") {
    return new Set(seedSuspendedIds)
  }

  try {
    const parsed = parseIdList(
      window.localStorage.getItem(MEMBER_SUSPENDED_STORAGE_KEY),
    )
    if (!parsed) {
      const seed = new Set(seedSuspendedIds)
      window.localStorage.setItem(
        MEMBER_SUSPENDED_STORAGE_KEY,
        JSON.stringify([...seed]),
      )
      return seed
    }
    return new Set(parsed)
  } catch {
    return new Set(seedSuspendedIds)
  }
}

export function saveSuspendedIds(ids: Set<string>) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(
    MEMBER_SUSPENDED_STORAGE_KEY,
    JSON.stringify([...ids]),
  )
  notifyMemberUpdated()
}

export function isMemberSuspended(memberId: string) {
  return loadSuspendedIds().has(memberId)
}

export function setMemberSuspended(memberId: string, suspended: boolean) {
  const ids = loadSuspendedIds()
  if (suspended) ids.add(memberId)
  else ids.delete(memberId)
  saveSuspendedIds(ids)
}

export function automaticMemberStatus(
  packagesBought: number,
): Exclude<MemberStatus, "suspended"> {
  return packagesBought > 0 ? "active" : "inactive"
}

export function resolveMemberStatus(
  packagesBought: number,
  suspended: boolean,
): MemberStatus {
  if (suspended) return "suspended"
  return automaticMemberStatus(packagesBought)
}
