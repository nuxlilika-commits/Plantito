"use client"

import { useEffect, useState } from "react"
import { Check, Copy, Link2, LoaderCircle, Share2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberQuery } from "@/hooks/use-member-query"
import { claimReferralReward, loadReferralSummary } from "@/lib/supabase/data"
import { REFERRAL_MILESTONES, REFERRAL_MIN_DEPOSIT } from "@/lib/referral-rewards"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export default function ReferralPage() {
  const { data: summary, error } = useMemberQuery(loadReferralSummary)
  const [copied, setCopied] = useState<"code" | "link" | null>(null)
  const [claimingMilestone, setClaimingMilestone] = useState<number | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  if (error) return <p role="alert" className="p-4 text-rose-300">{error}</p>
  if (!summary) return <p className="p-4 text-slate-400">Loading referrals…</p>
  const code = summary.username.toUpperCase()
  const link = new URL("/user/auth/register", window.location.origin)
  link.searchParams.set("ref", summary.username)
  const milestones = REFERRAL_MILESTONES.map(tier => ({ ...tier, unlocked: summary.qualifyingCount >= tier.people }))
  const rewards = milestones.reduce((total, tier) => total + (tier.unlocked ? tier.reward : 0), 0)
  const claimedMilestones = summary.claimedMilestones ?? []

  async function onCopyCode() {
    const ok = await copyText(code)
    if (!ok) {
      toast.error("Could not copy code")
      return
    }
    setCopied("code")
    toast.success("Invite code copied")
  }

  async function onCopyLink() {
    const ok = await copyText(link.href)
    if (!ok) {
      toast.error("Could not copy link")
      return
    }
    setCopied("link")
    toast.success("Invite link copied")
  }

  async function onShare() {
    const payload = {
      title: "Join Plantito",
      text: `Grow with me on Plantito — use my code ${code}`,
      url: link.href,
    }

    if (typeof navigator.share === "function") {
      try {
        await navigator.share(payload)
        return
      } catch {
        // Fall through to clipboard when share is cancelled or unsupported.
      }
    }

    const ok = await copyText(`${payload.text}\n${payload.url}`)
    if (ok) {
      setCopied("link")
      toast.success("Invite message copied")
    } else {
      toast.error("Sharing unavailable")
    }
  }

  async function onClaimMilestone(people: number) {
    if (claimingMilestone !== null) return
    setClaimingMilestone(people)
    try {
      const amount = await claimReferralReward(people)
      toast.success(`${pesoFormatter.format(amount)} added to your deposit balance`)
    } catch (claimError) {
      const message =
        claimError instanceof Error ? claimError.message : "Could not claim reward"
      if (
        message.includes("Could not find the function") ||
        message.includes("user_claim_referral_reward")
      ) {
        toast.error("Referral reward claiming is not installed yet. Run the latest database migration.")
      } else {
        toast.error(message)
      }
    } finally {
      setClaimingMilestone(null)
    }
  }

  return (
    <UserPageFrame
      gap="lg"
      header={
        <UserPageHeader
          backHref="/user/profile"
          backLabel="Back to profile"
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      <section
        aria-label="Invite code"
        className="login-enter space-y-4 rounded-2xl bg-gradient-to-br from-cyan-400/15 via-slate-800/40 to-lime-400/10 px-4 py-5 ring-1 ring-cyan-300/20"
      >
        <div className="space-y-1">
          <p className="text-[11px] font-medium tracking-[0.16em] text-slate-400 uppercase">
            Your invite code
          </p>
          <p className="font-mono text-3xl font-semibold tracking-[0.18em] text-slate-50">
            {code}
          </p>
          {summary.invitedBy ? (
            <p className="text-xs text-slate-500">
              You joined via{" "}
              <span className="font-mono text-slate-300">
                @{summary.invitedBy}
              </span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={onCopyCode}
            className="h-10 flex-1 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300 sm:flex-none"
          >
            {copied === "code" ? (
              <Check className="size-4" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            Copy code
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onCopyLink}
            className="h-10 flex-1 border-slate-600 bg-slate-950/40 text-slate-100 hover:bg-slate-800 hover:text-slate-50 sm:flex-none"
          >
            {copied === "link" ? (
              <Check className="size-4" aria-hidden />
            ) : (
              <Link2 className="size-4" aria-hidden />
            )}
            Copy link
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onShare}
            className="h-10 w-full border-slate-600 bg-slate-950/40 text-slate-100 hover:bg-slate-800 hover:text-slate-50 sm:w-auto"
          >
            <Share2 className="size-4" aria-hidden />
            Share
          </Button>
        </div>
      </section>

      <section
        aria-label="Referral stats"
        className="login-enter login-enter-form grid grid-cols-3 gap-2.5"
      >
        <div className="rounded-2xl bg-slate-800/45 px-3 py-3.5 ring-1 ring-slate-700/50">
          <p className="text-[10px] font-medium tracking-[0.14em] text-slate-500 uppercase">
            Invited
          </p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-50">
            {summary.invitedCount}
          </p>
        </div>
        <div className="rounded-2xl bg-slate-800/45 px-3 py-3.5 ring-1 ring-slate-700/50">
          <p className="text-[10px] font-medium tracking-[0.14em] text-slate-500 uppercase">
            Qualified
          </p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-cyan-300">
            {summary.qualifyingCount}
          </p>
        </div>
        <div className="rounded-2xl bg-slate-800/45 px-3 py-3.5 ring-1 ring-lime-400/15">
          <p className="text-[10px] font-medium tracking-[0.14em] text-slate-500 uppercase">
            Rewards
          </p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-lime-300">
            {pesoFormatter.format(rewards)}
          </p>
        </div>
      </section>

      <section aria-label="Referral rewards" className="login-enter space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">
              Referral rewards
            </h2>
            <p className="text-xs text-slate-500">
              {summary.qualifyingCount} qualified
            </p>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            Each invitee needs a deposit of at least{" "}
            {pesoFormatter.format(REFERRAL_MIN_DEPOSIT)} to count. Higher
            deposits still count as one person. Claimed rewards go to your
            deposit balance and can only be used to purchase packages.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl bg-slate-800/50 ring-1 ring-slate-700/60">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-700/70 hover:bg-transparent">
                <TableHead className="px-3.5 text-slate-400 sm:px-4">
                  People
                </TableHead>
                <TableHead className="px-3.5 text-right text-slate-400 sm:px-4">
                  Claim
                </TableHead>
                <TableHead className="px-3.5 text-right text-slate-400 sm:px-4">
                  Status
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {milestones.map((tier) => (
                <TableRow
                  key={tier.people}
                  className="border-slate-800/80 hover:bg-slate-900/40"
                >
                  <TableCell className="px-3.5 py-3 font-medium text-slate-100 sm:px-4">
                    {tier.people}{" "}
                    <span className="font-normal text-slate-500">
                      {tier.people === 1 ? "person" : "people"}
                    </span>
                  </TableCell>
                  <TableCell className="px-3.5 py-3 text-right font-mono tabular-nums text-lime-300 sm:px-4">
                    {pesoFormatter.format(tier.reward)}
                  </TableCell>
                  <TableCell className="px-3.5 py-3 text-right sm:px-4">
                    {claimedMilestones.includes(tier.people) ? (
                      <span className="inline-flex rounded-full bg-lime-400/10 px-2 py-0.5 text-[10px] font-medium text-lime-300 ring-1 ring-lime-400/25">
                        Claimed
                      </span>
                    ) : tier.unlocked ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={claimingMilestone !== null}
                        onClick={() => onClaimMilestone(tier.people)}
                        className="h-7 rounded-full bg-lime-400 px-2.5 text-[10px] font-medium text-slate-950 hover:bg-lime-300"
                      >
                        {claimingMilestone === tier.people ? (
                          <LoaderCircle className="size-3 animate-spin" aria-hidden />
                        ) : null}
                        Claim
                      </Button>
                    ) : (
                      <span className="inline-flex rounded-full bg-slate-950/50 px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-700/70">
                        Locked
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </UserPageFrame>
  )
}
