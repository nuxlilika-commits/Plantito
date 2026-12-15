"use client"

import { useEffect, useState } from "react"
import { motion } from "motion/react"

import { cn } from "cn"

const FULL_TEXT = "Grow your garden with a plan."

export function LandingHeroTypewriter({
  className,
}: {
  className?: string
}) {
  const [text, setText] = useState("")

  useEffect(() => {
    let cancelled = false
    let timeoutId = 0
    let index = 0
    let mode: "in" | "out" = "in"

    const tick = () => {
      if (cancelled) return

      if (mode === "in") {
        if (index < FULL_TEXT.length) {
          index += 1
          setText(FULL_TEXT.slice(0, index))
          timeoutId = window.setTimeout(tick, 48)
          return
        }
        timeoutId = window.setTimeout(() => {
          mode = "out"
          tick()
        }, 1600)
        return
      }

      if (index > 0) {
        index -= 1
        setText(FULL_TEXT.slice(0, index))
        timeoutId = window.setTimeout(tick, 28)
        return
      }

      timeoutId = window.setTimeout(() => {
        mode = "in"
        tick()
      }, 450)
    }

    timeoutId = window.setTimeout(tick, 200)

    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
    }
  }, [])

  return (
    <h1
      className={cn(
        "font-brand mt-3 min-h-[2.7em] text-balance text-[2.5rem] leading-[1.05] font-bold tracking-tight text-slate-50 sm:min-h-0 sm:text-5xl lg:text-[3.25rem]",
        className,
      )}
      aria-label={FULL_TEXT}
    >
      <span aria-hidden="true">
        {text}
        <motion.span
          aria-hidden
          className="ml-1 inline-block h-[0.85em] w-[0.12em] translate-y-[0.08em] bg-lime-300 align-baseline"
          animate={{ opacity: [1, 1, 0, 0] }}
          transition={{
            duration: 0.9,
            repeat: Infinity,
            ease: "linear",
            times: [0, 0.45, 0.5, 1],
          }}
        />
      </span>
    </h1>
  )
}
