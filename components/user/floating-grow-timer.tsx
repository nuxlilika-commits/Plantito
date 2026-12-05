"use client"

import Link from "next/link"
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react"

import { useMemberPlant } from "@/components/user/member-plant-context"
import { formatCountdown } from "@/lib/mock/plant"
import { cn } from "cn"

const POS_STORAGE_KEY = "plantito-grow-timer-pos"
const SIZE = 40
const EDGE = 10
const DRAG_THRESHOLD = 4
const RING_R = 16

type Pos = { x: number; y: number }

function loadPos(): Pos | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Pos>
    if (
      typeof parsed.x !== "number" ||
      typeof parsed.y !== "number" ||
      !Number.isFinite(parsed.x) ||
      !Number.isFinite(parsed.y)
    ) {
      return null
    }
    return { x: parsed.x, y: parsed.y }
  } catch {
    return null
  }
}

function savePos(pos: Pos) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos))
}

function defaultPos(shell: DOMRect): Pos {
  return {
    x: shell.width - SIZE - EDGE,
    y: shell.height - SIZE - EDGE - 64,
  }
}

function clampPos(pos: Pos, shell: DOMRect): Pos {
  const maxX = Math.max(EDGE, shell.width - SIZE - EDGE)
  const maxY = Math.max(EDGE, shell.height - SIZE - EDGE)
  return {
    x: Math.min(maxX, Math.max(EDGE, pos.x)),
    y: Math.min(maxY, Math.max(EDGE, pos.y)),
  }
}

function Ring({ progress }: { progress: number }) {
  const c = 2 * Math.PI * RING_R
  const clamped = Math.max(0, Math.min(1, progress))
  const offset = c * (1 - clamped)
  const mid = SIZE / 2

  return (
    <svg
      className="absolute inset-0 size-full -rotate-90"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      aria-hidden
    >
      <circle
        cx={mid}
        cy={mid}
        r={RING_R}
        fill="none"
        stroke="rgb(15 23 42 / 0.85)"
        strokeWidth="2.5"
      />
      <circle
        cx={mid}
        cy={mid}
        r={RING_R}
        fill="none"
        stroke="url(#grow-timer-ring)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        style={{
          transition: "stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
      <defs>
        <linearGradient id="grow-timer-ring" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#a3e635" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function FloatingGrowTimer({
  shellRef,
}: {
  shellRef: RefObject<HTMLElement | null>
}) {
  const { plant } = useMemberPlant()
  const session = plant?.activeSessions[0]
  const [pos, setPos] = useState<Pos | null>(null)
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
  } | null>(null)
  const posRef = useRef<Pos | null>(null)
  const rafRef = useRef(0)
  const suppressClickRef = useRef(false)

  useEffect(() => {
    posRef.current = pos
  }, [pos])

  useEffect(() => {
    const shell = shellRef.current
    if (!shell) return

    const place = () => {
      const rect = shell.getBoundingClientRect()
      setPos((current) => {
        const next = clampPos(current ?? loadPos() ?? defaultPos(rect), rect)
        return next
      })
    }

    place()
    const ro = new ResizeObserver(place)
    ro.observe(shell)
    return () => {
      ro.disconnect()
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [shellRef, session?.purchase.id])

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !pos) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    }
    setDragging(true)
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const shell = shellRef.current
    if (!drag || drag.pointerId !== event.pointerId || !shell) return

    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    drag.moved = true
    suppressClickRef.current = true

    const next = clampPos(
      { x: drag.originX + dx, y: drag.originY + dy },
      shell.getBoundingClientRect(),
    )
    posRef.current = next

    if (rafRef.current) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0
      if (posRef.current) setPos(posRef.current)
    })
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    setDragging(false)

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }

    if (drag.moved) {
      const shell = shellRef.current
      const current = posRef.current
      if (shell && current) {
        const next = clampPos(current, shell.getBoundingClientRect())
        posRef.current = next
        setPos(next)
        savePos(next)
      }
    }

    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 0)
  }

  if (!session || session.remainingMs <= 0 || !pos) return null

  const label = formatCountdown(session.remainingMs)

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-atomic="true"
      aria-label={`Growing · ${label} remaining`}
      className={cn(
        "absolute z-40 touch-none select-none will-change-transform",
        dragging
          ? "cursor-grabbing scale-[1.06]"
          : "cursor-grab transition-[left,top,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
      )}
      style={{
        left: pos.x,
        top: pos.y,
        width: SIZE,
        height: SIZE,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <Link
        href="/user/plant"
        draggable={false}
        onClick={(event) => {
          if (suppressClickRef.current || dragging) {
            event.preventDefault()
          }
        }}
        className={cn(
          "relative flex size-full items-center justify-center rounded-full",
          "bg-slate-950/85 ring-1 ring-cyan-400/30",
          "transition-[transform,ring-color] duration-200 ease-out",
          "hover:ring-lime-300/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300/60",
        )}
      >
        <Ring progress={session.progress} />
        <span className="relative z-[1] px-1 font-mono text-[9px] font-semibold leading-none tabular-nums text-lime-300">
          {label}
        </span>
      </Link>
    </div>
  )
}
