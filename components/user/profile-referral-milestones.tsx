"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Copy, LoaderCircle, Share2 } from "lucide-react"
import { toast } from "sonner"

import { useMemberQuery } from "@/hooks/use-member-query"
import {
  claimReferralCommission,
  loadReferralSummary,
} from "@/lib/supabase/data"
import { cn } from "cn"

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

function getReferralLink(username: string) {
  const link = new URL("/user/auth/register", window.location.origin)
  link.searchParams.set("ref", username)
  return link.href
}

export function ProfileReferralMilestones() {
  const { data: summary, error } = useMemberQuery(loadReferralSummary)
  const [copied, setCopied] = useState(false)
  const [claimingLevel, setClaimingLevel] = useState<number | null>(null)

  const commissionLevels = Array.from({ length: 10 }, (_, index) => {
    const level = index + 1
    return (
      summary?.commissionLevels?.find((row) => row.level === level) ?? {
        level,
        rate: level === 1 ? 10 : 1,
        claimableAmount: 0,
        claimedAmount: 0,
      }
    )
  })

  const highlightLevel = commissionLevels.some((row) => row.claimableAmount > 0)
    ? Math.max(
        ...commissionLevels
          .filter((row) => row.claimableAmount > 0)
          .map((row) => row.level),
      )
    : Math.max(
        ...commissionLevels
          .filter((row) => row.claimedAmount > 0)
          .map((row) => row.level),
        0,
      )

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function onCopyLink() {
    if (!summary) return
    const ok = await copyText(getReferralLink(summary.username))
    if (!ok) {
      toast.error("Could not copy referral link")
      return
    }
    setCopied(true)
    toast.success("Referral link copied")
  }

  async function onShare() {
    if (!summary) return
    const code = summary.username.toUpperCase()
    const link = getReferralLink(summary.username)
    const payload = {
      title: "Join Plantito",
      text: `Grow with me on Plantito — use my code ${code}`,
      url: link,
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
      setCopied(true)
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
      toast.error(message)
    } finally {
      setClaimingLevel(null)
    }
  }

  return (
    <div className="space-y-2.5">
      <div className="flex justify-end">
        <Link
          href="/user/referral"
          className="inline-flex h-8 items-center bg-lime-400 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-lime-300"
        >
          Referral Tree
        </Link>
      </div>

      <section
        aria-label="Refer friends"
        className="overflow-hidden border border-[#d1d5db] bg-white shadow-[0_4px_14px_rgba(15,23,42,0.06)]"
      >
      <div className="flex min-h-16 min-w-0 items-center gap-3 border-b border-[#d1d5db] px-3.5 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Refer friends
          </p>
          {error ? (
            <p className="mt-1 text-sm text-rose-600" role="alert">
              Unavailable
            </p>
          ) : summary ? (
            <p className="mt-1 truncate font-mono text-base font-semibold tracking-[0.12em] text-slate-50">
              {summary.username.toUpperCase()}
            </p>
          ) : (
            <p className="mt-1 text-sm text-slate-500" role="status">
              Loading…
            </p>
          )}
        </div>

        {summary ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onCopyLink}
              aria-label={
                copied ? "Referral link copied" : "Copy referral link"
              }
              className="inline-flex size-10 items-center justify-center text-slate-500 transition-colors hover:bg-[#f4f7f0] hover:text-slate-50"
            >
              {copied ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <Copy className="size-4" aria-hidden />
              )}
            </button>
            <button
              type="button"
              onClick={onShare}
              aria-label="Share referral invite"
              className="inline-flex size-10 items-center justify-center text-slate-500 transition-colors hover:bg-[#f4f7f0] hover:text-slate-50"
            >
              <Share2 className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>

      <table className="w-full text-sm">
        <thead className="bg-[#f4f7f0] text-left text-xs text-slate-500">
          <tr>
            <th className="px-3.5 py-2 font-medium">Level</th>
            <th className="px-3.5 py-2 font-medium">Rate</th>
            <th className="px-3.5 py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#d1d5db]">
          {commissionLevels.map((level) => {
            const canClaim = level.claimableAmount > 0
            const amount = canClaim
              ? level.claimableAmount
              : level.claimedAmount
            const isHighlighted =
              highlightLevel > 0 && level.level === highlightLevel

            return (
              <tr
                key={level.level}
                className={cn(isHighlighted ? "bg-lime-400/10" : null)}
              >
                <td
                  className={cn(
                    "px-3.5 py-2.5",
                    isHighlighted
                      ? "font-semibold text-lime-700"
                      : amount > 0
                        ? "font-semibold text-slate-50"
                        : "text-slate-500",
                  )}
                >
                  {level.level === 1 ? "Direct" : level.level}
                </td>
                <td
                  className={cn(
                    "px-3.5 py-2.5 tabular-nums",
                    isHighlighted
                      ? "font-medium text-lime-700"
                      : "text-slate-500",
                  )}
                >
                  {level.rate}%
                </td>
                <td className="px-3.5 py-2.5 text-right">
                  {canClaim ? (
                    <button
                      type="button"
                      disabled={claimingLevel !== null}
                      onClick={() => onClaimLevel(level.level)}
                      aria-label={`Claim ${pesoFormatter.format(level.claimableAmount)} for level ${level.level}`}
                      className="inline-flex items-center justify-end gap-1.5 bg-lime-400 px-2.5 py-1 text-sm font-semibold text-slate-950 tabular-nums transition hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-60"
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
                      className={cn(
                        "tabular-nums",
                        isHighlighted
                          ? "font-semibold text-lime-700"
                          : amount > 0
                            ? "text-slate-50"
                            : "text-slate-500",
                      )}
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
      </section>
    </div>
  )
}
