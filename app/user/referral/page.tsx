"use client"

import { useEffect, useState } from "react"
import { Check, Copy, Link2, LoaderCircle, Share2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberQuery } from "@/hooks/use-member-query"
import { claimReferralCommission, loadReferralSummary } from "@/lib/supabase/data"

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
  const [claimingLevel, setClaimingLevel] = useState<number | null>(null)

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
  const commissionLevels = Array.from({ length: 10 }, (_, index) => {
    const level = index + 1
    return summary.commissionLevels?.find(row => row.level === level) ?? {
      level,
      rate: level === 1 ? 10 : 1,
      claimableAmount: 0,
      claimedAmount: 0,
    }
  })

  // Highlight the highest referral level the user is "at":
  // 1) prefer the highest level they can claim right now
  // 2) otherwise fall back to the highest already-claimed level.
  const highlightLevel =
    commissionLevels.some((row) => row.claimableAmount > 0)
      ? Math.max(...commissionLevels.filter((row) => row.claimableAmount > 0).map((row) => row.level))
      : Math.max(...commissionLevels.filter((row) => row.claimedAmount > 0).map((row) => row.level), 0)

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

  async function onClaimLevel(level: number) {
    if (claimingLevel !== null) return
    setClaimingLevel(level)
    try {
      const amount = await claimReferralCommission(level)
      toast.success(
        `${pesoFormatter.format(amount)} added to your deposit balance`,
      )
    } catch (claimError) {
      const message =
        claimError instanceof Error
          ? claimError.message
          : "Could not claim commission"
      if (
        message.includes("Could not find the function") ||
        message.includes("user_claim_referral_commission")
      ) {
        toast.error(
          "Referral commissions are not installed yet. Run the latest database migration.",
        )
      } else {
        toast.error(message)
      }
    } finally {
      setClaimingLevel(null)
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
        className="space-y-4 rounded-2xl bg-gradient-to-br from-cyan-400/15 via-slate-800/40 to-lime-400/10 px-4 py-5 ring-1 ring-cyan-300/20"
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

      <section aria-label="Referral rewards" className="space-y-3">
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-slate-100">
            Referral rewards
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            Earn a share when friends join and buy their first package. Claims
            go to your deposit balance for packages only.
          </p>
        </div>

        <div className="overflow-hidden rounded-lg ring-1 ring-slate-800/80">
          <table className="w-full text-sm">
            <thead className="bg-slate-900/80 text-left text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Level</th>
                <th className="px-3 py-2 font-medium">Rate</th>
                <th className="px-3 py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {commissionLevels.map((level) => {
                const canClaim = level.claimableAmount > 0
                const amount = canClaim
                  ? level.claimableAmount
                  : level.claimedAmount
                const isHighlighted = highlightLevel > 0 && level.level === highlightLevel
                return (
                  <tr
                    key={level.level}
                    className={
                      isHighlighted
                        ? "bg-lime-400/15"
                        : "bg-slate-950/40"
                    }
                  >
                    <td
                      className={`px-3 py-2 ${
                        isHighlighted ? "font-semibold text-lime-100" : "text-slate-200"
                      }`}
                    >
                      {level.level === 1 ? "Direct" : level.level}
                    </td>
                    <td
                      className={`px-3 py-2 tabular-nums ${
                        isHighlighted ? "text-lime-100" : "text-slate-300"
                      }`}
                    >
                      {level.rate}%
                    </td>
                    <td className="px-3 py-2 text-right">
                      {canClaim ? (
                        <button
                          type="button"
                          disabled={claimingLevel !== null}
                          onClick={() => onClaimLevel(level.level)}
                          aria-label={`Claim ${pesoFormatter.format(level.claimableAmount)} for level ${level.level}`}
                          className="inline-flex items-center justify-end gap-1.5 rounded-md bg-lime-400 px-2.5 py-1 text-sm font-semibold text-slate-950 tabular-nums transition hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {claimingLevel === level.level ? (
                            <LoaderCircle
                              className="size-3.5 animate-spin"
                              aria-hidden
                            />
                          ) : null}
                          Claim {pesoFormatter.format(amount)}
                        </button>
                      ) : (
                        <span
                          className={`tabular-nums ${
                            amount > 0 ? "text-slate-100" : "text-slate-600"
                          }`}
                        >
                          {pesoFormatter.format(amount)}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </UserPageFrame>
  )
}
