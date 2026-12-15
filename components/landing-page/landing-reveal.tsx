"use client"

import { motion, type HTMLMotionProps } from "motion/react"

import { cn } from "cn"

type LandingRevealProps = HTMLMotionProps<"div"> & {
  children: React.ReactNode
  className?: string
  /** Delay before the reveal starts (seconds). */
  delay?: number
}

/** Scroll-triggered fade/rise for landing sections. */
export function LandingReveal({
  children,
  className,
  delay = 0,
  ...props
}: LandingRevealProps) {
  return (
    <motion.div
      className={cn(className)}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18, margin: "0px 0px -8% 0px" }}
      transition={{
        duration: 0.55,
        ease: [0.22, 1, 0.36, 1],
        delay,
      }}
      {...props}
    >
      {children}
    </motion.div>
  )
}
