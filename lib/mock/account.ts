import {
  CURRENT_MEMBER_ID,
  isMemberSuspended,
  loadSuspendedIds,
  mockMembers,
  resolveMemberStatus,
  type Member,
  type MemberStatus,
} from "@/lib/mock/members"
import { loadPlantPurchases } from "@/lib/mock/plant"
import { loadWalletState, type WalletProfile } from "@/lib/mock/wallet"

export {
  CURRENT_MEMBER_ID,
  MEMBER_SUSPENDED_STORAGE_KEY,
  MEMBER_UPDATED_EVENT,
  automaticMemberStatus,
  isMemberSuspended,
  resolveMemberStatus,
  setMemberSuspended,
} from "@/lib/mock/members"

export type UserAccount = WalletProfile & {
  memberId: string
  email: string
  phone: string
  status: MemberStatus
  packagesBought: number
  joinedAt: string
  referrer: string | null
  deposit: number
  earnings: number
  suspendedByAdmin: boolean
}

const currentSeed =
  mockMembers.find((member) => member.id === CURRENT_MEMBER_ID) ?? mockMembers[0]

/** Live package count for the demo user; catalog count for everyone else. */
export function livePackagesBought(member: Member) {
  if (member.id !== CURRENT_MEMBER_ID) return member.packagesBought
  if (typeof window === "undefined") return member.packagesBought
  return loadPlantPurchases().length
}

export function withResolvedMemberStatus(
  member: Member,
  suspendedIds?: Set<string>,
): Member {
  const packagesBought = livePackagesBought(member)
  const suspended = suspendedIds
    ? suspendedIds.has(member.id)
    : isMemberSuspended(member.id)
  return {
    ...member,
    packagesBought,
    status: resolveMemberStatus(packagesBought, suspended),
  }
}

export function loadMembersWithStatus(
  members: Member[] = mockMembers,
): Member[] {
  // Load once — isMemberSuspended() re-parses localStorage per call.
  const suspendedIds = loadSuspendedIds()
  return members.map((member) => withResolvedMemberStatus(member, suspendedIds))
}

export function getCurrentUserAccount(): UserAccount {
  const wallet = loadWalletState()
  const packagesBought =
    typeof window === "undefined"
      ? currentSeed.packagesBought
      : loadPlantPurchases().length
  const suspendedByAdmin = isMemberSuspended(CURRENT_MEMBER_ID)

  return {
    memberId: CURRENT_MEMBER_ID,
    memberName: wallet.memberName,
    username: wallet.username,
    accountId: wallet.accountId,
    email: currentSeed.email,
    phone: currentSeed.phone,
    joinedAt: currentSeed.joinedAt,
    referrer: currentSeed.referrer,
    packagesBought,
    deposit: wallet.deposit,
    earnings: wallet.earnings,
    suspendedByAdmin,
    status: resolveMemberStatus(packagesBought, suspendedByAdmin),
  }
}

export const accountStatusMeta: Record<
  MemberStatus,
  {
    label: string
    description: string
    toneClass: string
    badgeClass: string
    dotClass: string
    ringClass: string
    glowClass: string
    sealClass: string
    wordmarkClass: string
  }
> = {
  inactive: {
    label: "Inactive",
    description: "Your account becomes active when you purchase a package.",
    toneClass: "from-amber-400/25 via-slate-900/40 to-slate-950/80",
    badgeClass: "bg-amber-400/15 text-amber-100 ring-amber-400/40",
    dotClass: "bg-amber-400",
    ringClass: "from-amber-300 via-amber-400 to-orange-500",
    glowClass: "bg-amber-400/25",
    sealClass: "from-amber-300 to-orange-500 text-slate-950",
    wordmarkClass: "text-amber-200",
  },
  active: {
    label: "Active",
    description: "Your account is active from a package purchase.",
    toneClass: "from-lime-400/25 via-cyan-500/10 to-slate-950/80",
    badgeClass: "bg-lime-400/15 text-lime-100 ring-lime-400/40",
    dotClass: "bg-lime-400",
    ringClass: "from-cyan-300 via-lime-300 to-lime-400",
    glowClass: "bg-lime-400/30",
    sealClass: "from-cyan-300 to-lime-400 text-slate-950",
    wordmarkClass: "text-lime-200",
  },
  suspended: {
    label: "Suspended",
    description: "An admin suspended this account. Contact support for help.",
    toneClass: "from-rose-500/30 via-slate-900/50 to-slate-950/90",
    badgeClass: "bg-rose-400/15 text-rose-100 ring-rose-400/40",
    dotClass: "bg-rose-500",
    ringClass: "from-rose-400 via-rose-500 to-rose-700",
    glowClass: "bg-rose-500/25",
    sealClass: "from-rose-400 to-rose-600 text-white",
    wordmarkClass: "text-rose-200",
  },
}
