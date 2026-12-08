"use client"

import { memo, useEffect, useRef, useState } from "react"

import { cn } from "cn"
import type { ClaimBubble } from "@/lib/mock/plant"
import { useMemberStatus } from "@/components/user/member-status-context"

import "./plant-growth.css"

export type ClaimBubbleResult =
  | { ok: true; amount: number }
  | { ok: false; message?: string }

const bubbleSizeClass = {
  small: "plant-claim-bubble--sm",
  medium: "plant-claim-bubble--md",
  large: "plant-claim-bubble--lg",
} as const

const pesoCompact = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

type BubbleNotice = {
  id: string
  x: number
  y: number
  text: string
  tone: "ok" | "err"
}

type ClaimBubblesLayerProps = {
  bubbles: ClaimBubble[]
  onClaim?: (bubbleId: string) => Promise<ClaimBubbleResult>
  className?: string
}

/**
 * Isolated overlay so plant SVG / progress RAF updates don't re-paint bubbles.
 */
export const ClaimBubblesLayer = memo(function ClaimBubblesLayer({
  bubbles,
  onClaim,
  className,
}: ClaimBubblesLayerProps) {
  const { canPerformActions } = useMemberStatus()
  const [poppingIds, setPoppingIds] = useState<string[]>([])
  const [enteringIds, setEnteringIds] = useState<string[]>([])
  const [notices, setNotices] = useState<BubbleNotice[]>([])
  const pendingClaims = useRef(new Set<string>())
  const seenBubbleIds = useRef(new Set<string>())

  useEffect(() => {
    const nextIds = bubbles.map((bubble) => bubble.id)
    const fresh = nextIds.filter((id) => !seenBubbleIds.current.has(id))
    if (fresh.length === 0) return

    for (const id of fresh) seenBubbleIds.current.add(id)
    setEnteringIds((current) => [...current, ...fresh])
    const timers = fresh.map((id) =>
      window.setTimeout(() => {
        setEnteringIds((current) => current.filter((value) => value !== id))
      }, 480),
    )
    return () => {
      for (const timer of timers) window.clearTimeout(timer)
    }
  }, [bubbles])

  function pushNotice(notice: Omit<BubbleNotice, "id">) {
    const id = `notice-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setNotices((current) => [...current, { ...notice, id }])
    window.setTimeout(() => {
      setNotices((current) => current.filter((item) => item.id !== id))
    }, 900)
  }

  async function handleClaim(bubbleId: string) {
    if (!canPerformActions || !onClaim || pendingClaims.current.has(bubbleId) || poppingIds.includes(bubbleId)) return
    const bubble = bubbles.find((item) => item.id === bubbleId)
    if (!bubble) return

    pendingClaims.current.add(bubbleId)
    let result: ClaimBubbleResult
    try {
      result = await onClaim(bubbleId)
    } catch {
      result = { ok: false, message: "Unable to claim" }
    } finally {
      pendingClaims.current.delete(bubbleId)
    }
    if (!result.ok) {
      pushNotice({
        x: bubble.x,
        y: bubble.y,
        text: result.message ?? "Unavailable",
        tone: "err",
      })
      return
    }

    setPoppingIds((current) => [...current, bubbleId])
    pushNotice({
      x: bubble.x,
      y: bubble.y,
      text: `+${pesoCompact.format(result.amount)}`,
      tone: "ok",
    })
    window.setTimeout(() => {
      setPoppingIds((current) => current.filter((id) => id !== bubbleId))
    }, 320)
  }

  if (bubbles.length === 0 && notices.length === 0) return null

  return (
    <div className={cn("plant-claim-layer", className)} aria-hidden={false}>
      {bubbles.map((bubble) => {
        const popping = poppingIds.includes(bubble.id)
        const entering = enteringIds.includes(bubble.id)
        return (
          <button
            key={bubble.id}
            type="button"
            disabled={!canPerformActions}
            aria-disabled={!canPerformActions}
            className={cn(
              "plant-claim-bubble",
              bubbleSizeClass[bubble.size],
              entering && "plant-claim-bubble--enter",
              popping && "plant-claim-bubble--pop",
              !canPerformActions && "cursor-not-allowed opacity-50",
            )}
            style={{ left: `${bubble.x}%`, top: `${bubble.y}%` }}
            aria-label={`Harvest ${pesoCompact.format(bubble.amount)} from ${bubble.label}`}
            onClick={() => handleClaim(bubble.id)}
          >
            <span className="plant-claim-bubble__value">
              {pesoCompact.format(bubble.amount)}
            </span>
          </button>
        )
      })}

      {notices.map((notice) => (
        <span
          key={notice.id}
          className={cn(
            "plant-claim-notice",
            notice.tone === "err" && "plant-claim-notice--err",
          )}
          style={{ left: `${notice.x}%`, top: `${notice.y}%` }}
          aria-live="polite"
        >
          {notice.text}
        </span>
      ))}
    </div>
  )
})
