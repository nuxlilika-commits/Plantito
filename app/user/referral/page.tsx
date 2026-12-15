"use client"

import { useMemo } from "react"

import { ReferralNetworkTree } from "@/components/user/referral-network-tree"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberQuery } from "@/hooks/use-member-query"
import { useWalletState } from "@/hooks/use-wallet-state"
import {
  loadReferralInvitees,
  loadReferralSummary,
} from "@/lib/supabase/data"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

/** Match chart node labels (each amount rounded, then summed). */
function roundPeso(value: number) {
  return Math.round(value)
}

/** Network tree of who joined under you. Invite code / levels live on My Profile. */
export default function ReferralPage() {
  const { wallet } = useWalletState()
  const { data: summary, error: summaryError } =
    useMemberQuery(loadReferralSummary)
  const { data: invitees, error: inviteesError } =
    useMemberQuery(loadReferralInvitees)

  const totalEarned = useMemo(
    () =>
      (invitees ?? []).reduce(
        (sum, invitee) => sum + roundPeso(invitee.earnedAmount),
        0,
      ),
    [invitees],
  )

  return (
    <UserPageFrame
      gap="lg"
      withBottomNav={false}
      bodyClassName="bg-[#f4f7f0] text-slate-900"
      header={
        <UserPageHeader
          backHref="/user/profile"
          backLabel="Back to profile"
          hideAvatar
          flush
          transparent={false}
          showBottomRule={false}
          className="!py-0"
          brand={<span className="sr-only">Your referrals</span>}
        />
      }
    >
      <section aria-label="Your referrals" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-brand text-[1.75rem] font-bold leading-[1.1] tracking-tight text-slate-50">
              Your <span className="text-lime-700">referrals</span>
            </h1>
            <p className="max-w-[20rem] text-[15px] leading-snug text-slate-500">
              Your family tree — you at the top, invites branching below.
            </p>
          </div>
          {(invitees?.length ?? 0) > 0 ? (
            <p className="shrink-0 text-right">
              <span className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Total earned
              </span>
              <span className="text-base font-semibold tabular-nums text-lime-700">
                {pesoFormatter.format(totalEarned)}
              </span>
            </p>
          ) : null}
        </div>

        {summaryError ? (
          <p
            role="alert"
            className="border border-[#d1d5db] bg-white px-4 py-3 text-sm text-rose-600"
          >
            {summaryError}
          </p>
        ) : inviteesError ? (
          <p
            role="alert"
            className="border border-[#d1d5db] bg-white px-4 py-3 text-sm text-rose-600"
          >
            {inviteesError}
          </p>
        ) : !summary || !invitees ? (
          <p className="border border-[#d1d5db] bg-white px-4 py-6 text-center text-sm text-slate-500">
            Loading network…
          </p>
        ) : invitees.length === 0 ? (
          <div className="border border-[#d1d5db] bg-white px-4 py-8 text-center shadow-[0_4px_14px_rgba(15,23,42,0.06)]">
            <p className="text-base font-semibold text-slate-50">
              No referrals yet
            </p>
            <p className="mt-1.5 text-sm text-slate-500">
              Share your code from My Profile. When friends join and grow,
              they’ll appear in your org chart here.
            </p>
          </div>
        ) : (
          <ReferralNetworkTree
            invitees={invitees}
            rootUsername={summary.username}
            rootDisplayName={wallet?.memberName?.trim() || "You"}
            rootAvatarUrl={wallet?.avatarUrl ?? null}
          />
        )}
      </section>
    </UserPageFrame>
  )
}
