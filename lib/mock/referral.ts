import {
  withResolvedMemberStatus,
} from "@/lib/mock/account"
import {
  loadSuspendedIds,
  mockMembers,
  type Member,
  type MemberStatus,
} from "@/lib/mock/members"
import { getWalletProfile } from "@/lib/mock/wallet"

import { REFERRAL_MILESTONES, REFERRAL_MIN_DEPOSIT } from "@/lib/referral-rewards"
export { REFERRAL_MILESTONES, REFERRAL_MIN_DEPOSIT } from "@/lib/referral-rewards"

/** @deprecated Prefer REFERRAL_MILESTONES — kept for older call sites. */
export const REFERRAL_ACTIVE_BONUS = REFERRAL_MILESTONES[2].reward

/** Keep the referral list light — the admin catalog has 12k+ members. */
export const REFERRAL_LIST_LIMIT = 40

export type ReferralInvitee = {
  id: string
  name: string
  username: string
  status: MemberStatus
  packagesBought: number
  totalDeposits: number
  joinedAt: string
  /** True when deposits meet the milestone minimum. */
  qualifies: boolean
}

export type ReferralMilestoneRow = {
  people: number
  reward: number
  unlocked: boolean
}

export type ReferralSummary = {
  code: string
  link: string
  username: string
  memberName: string
  invitedBy: string | null
  invitees: ReferralInvitee[]
  invitedCount: number
  /** Invitees who deposited ≥ REFERRAL_MIN_DEPOSIT. */
  qualifyingCount: number
  activeCount: number
  inactiveCount: number
  /** Sum of unlocked milestone rewards. */
  rewardsEarned: number
  milestones: ReferralMilestoneRow[]
  /** True when more invitees exist beyond the rendered list. */
  hasMore: boolean
}

function qualifiesForMilestone(member: Member) {
  return member.totalDeposits >= REFERRAL_MIN_DEPOSIT
}

function toInvitee(member: Member): ReferralInvitee {
  return {
    id: member.id,
    name: member.name,
    username: member.username,
    status: member.status,
    packagesBought: member.packagesBought,
    totalDeposits: member.totalDeposits,
    joinedAt: member.joinedAt,
    qualifies: qualifiesForMilestone(member),
  }
}

export function buildInviteCode(username: string) {
  return username.trim().toUpperCase()
}

export function buildInviteLink(username: string) {
  const code = encodeURIComponent(username.trim().toLowerCase())
  if (typeof window === "undefined") {
    return `https://plantito.app/r/${code}`
  }
  return `${window.location.origin}/user/auth/register?ref=${code}`
}

/**
 * Live referral board for the logged-in demo member.
 * Avoids scanning/resolving the full 12k catalog into React.
 */
export function getReferralSummary(
  username = getWalletProfile().username,
): ReferralSummary {
  const suspendedIds = loadSuspendedIds()
  const selfRaw = mockMembers.find((member) => member.username === username)
  const self = selfRaw
    ? withResolvedMemberStatus(selfRaw, suspendedIds)
    : null

  // Seed rows first (real demo people), then a short generated sample.
  const matches = mockMembers.filter(
    (member) => member.referrer === username,
  )
  const seedMatches = matches.filter((member) => !member.id.startsWith("mbr-2"))
  const generatedMatches = matches.filter((member) =>
    member.id.startsWith("mbr-2"),
  )
  const prioritized = [...seedMatches, ...generatedMatches]

  const resolved = prioritized
    .slice(0, REFERRAL_LIST_LIMIT)
    .map((member) => withResolvedMemberStatus(member, suspendedIds))

  const invitees = resolved.map(toInvitee)
  const qualifyingCount = invitees.filter((row) => row.qualifies).length
  const activeCount = invitees.filter((row) => row.status === "active").length
  const inactiveCount = invitees.filter((row) => row.status === "inactive").length

  const milestones = REFERRAL_MILESTONES.map((tier) => ({
    people: tier.people,
    reward: tier.reward,
    unlocked: qualifyingCount >= tier.people,
  }))

  const rewardsEarned = milestones
    .filter((tier) => tier.unlocked)
    .reduce((sum, tier) => sum + tier.reward, 0)

  return {
    code: buildInviteCode(username),
    link: buildInviteLink(username),
    username,
    memberName: self?.name ?? getWalletProfile().memberName,
    invitedBy: self?.referrer ?? null,
    invitees,
    invitedCount: invitees.length,
    qualifyingCount,
    activeCount,
    inactiveCount,
    rewardsEarned,
    milestones,
    hasMore: prioritized.length > REFERRAL_LIST_LIMIT,
  }
}
