"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Copy, Link2, Share2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberQuery } from "@/hooks/use-member-query"
import {
  loadReferralInvitees,
  loadReferralSummary,
} from "@/lib/supabase/data"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

const joinedFormatter = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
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
  const { data: summary, error: summaryError } =
    useMemberQuery(loadReferralSummary)
  const { data: invitees, error: inviteesError } =
    useMemberQuery(loadReferralInvitees)
  const [copied, setCopied] = useState<"code" | "link" | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  const totalEarned = useMemo(
    () =>
      (invitees ?? []).reduce(
        (sum, invitee) => sum + invitee.earnedAmount,
        0,
      ),
    [invitees],
  )

  if (summaryError) {
    return <p role="alert" className="p-4 text-rose-300">{summaryError}</p>
  }
  if (!summary) {
    return <p className="p-4 text-slate-400">Loading referrals…</p>
  }

  const code = summary.username.toUpperCase()
  const link = new URL("/user/auth/register", window.location.origin)
  link.searchParams.set("ref", summary.username)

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

  return (
    <UserPageFrame
      gap="lg"
      header={
        <UserPageHeader
          title="Referral"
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
        className="space-y-4 bg-gradient-to-br from-cyan-400/15 via-slate-800/40 to-lime-400/10 px-4 py-5 ring-1 ring-cyan-300/20"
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

      <section aria-label="Referred members" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-100">
              Your referrals
            </h2>
            <p className="text-sm leading-relaxed text-slate-400">
              People who joined with your invite, and what you’ve earned from
              them.
            </p>
          </div>
          {(invitees?.length ?? 0) > 0 ? (
            <p className="shrink-0 text-right">
              <span className="block text-[11px] font-medium tracking-wide text-slate-500 uppercase">
                Total earned
              </span>
              <span className="font-semibold tabular-nums text-lime-300">
                {pesoFormatter.format(totalEarned)}
              </span>
            </p>
          ) : null}
        </div>

        {inviteesError ? (
          <p role="alert" className="bg-slate-800/70 px-4 py-3 text-sm text-rose-300">
            {inviteesError}
          </p>
        ) : !invitees ? (
          <p className="bg-slate-800/70 px-4 py-6 text-center text-sm text-slate-400">
            Loading members…
          </p>
        ) : invitees.length === 0 ? (
          <div className="bg-slate-800/70 px-4 py-8 text-center">
            <p className="text-base font-semibold text-slate-100">
              No referrals yet
            </p>
            <p className="mt-1.5 text-sm text-slate-400">
              Share your code or link. When friends join and grow, they’ll show
              up here with what you earned.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-700/60 bg-slate-800/70 ring-1 ring-slate-700/60">
            {invitees.map((invitee) => {
              const joinedLabel = (() => {
                const date = new Date(invitee.joinedAt)
                if (Number.isNaN(date.getTime())) return null
                return joinedFormatter.format(date)
              })()

              return (
                <li
                  key={invitee.userId}
                  className="flex items-center gap-3 px-3.5 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-slate-50">
                      {invitee.displayName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      @{invitee.username}
                      {invitee.isDirect ? " · Direct" : " · Network"}
                      {joinedLabel ? ` · Joined ${joinedLabel}` : null}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={
                        invitee.earnedAmount > 0
                          ? "text-sm font-semibold tabular-nums text-lime-300"
                          : "text-sm tabular-nums text-slate-500"
                      }
                    >
                      {pesoFormatter.format(invitee.earnedAmount)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {invitee.claimedAmount > 0
                        ? `${pesoFormatter.format(invitee.claimedAmount)} claimed`
                        : invitee.earnedAmount > 0
                          ? "Earned"
                          : "No earnings yet"}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </UserPageFrame>
  )
}
