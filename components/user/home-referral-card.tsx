"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, Copy, Share2 } from "lucide-react"
import { toast } from "sonner"

import { useMemberQuery } from "@/hooks/use-member-query"
import { loadReferralSummary } from "@/lib/supabase/data"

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

/** Compact home strip cell — sits beside Invested / Earnings. */
export function HomeReferralCard() {
  const { data: summary, error } = useMemberQuery(loadReferralSummary)
  const [copied, setCopied] = useState(false)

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

  return (
    <article
      aria-label="Refer friends"
      className="flex h-full min-w-0 items-center gap-2 px-3 py-3"
    >
      <Link href="/user/referral" className="min-w-0 flex-1">
        <p className="text-[10px] font-medium tracking-[0.12em] text-slate-500 uppercase">
          Refer
        </p>
        {error ? (
          <p className="mt-1 text-xs text-rose-300" role="alert">
            Unavailable
          </p>
        ) : summary ? (
          <p className="mt-1 truncate font-mono text-[15px] font-semibold tracking-[0.12em] text-slate-50">
            {summary.username.toUpperCase()}
          </p>
        ) : (
          <p className="mt-1 text-xs text-slate-500" role="status">
            Loading…
          </p>
        )}
      </Link>

      {summary ? (
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onCopyLink}
            aria-label={copied ? "Referral link copied" : "Copy referral link"}
            className="inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-950/55 hover:text-slate-50"
          >
            {copied ? (
              <Check className="size-3.5" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
          </button>
          <button
            type="button"
            onClick={onShare}
            aria-label="Share referral invite"
            className="inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-950/55 hover:text-slate-50"
          >
            <Share2 className="size-3.5" aria-hidden />
          </button>
        </div>
      ) : null}
    </article>
  )
}
