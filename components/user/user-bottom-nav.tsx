"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLayoutEffect, useRef, useState } from "react"
import {
  Home,
  Sprout,
  Wallet,
  ReceiptText,
  type LucideIcon,
} from "lucide-react"

import { UserPlantButton } from "@/components/user/user-plant-button"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { formatCountdown } from "@/lib/mock/plant"
import { cn } from "cn"

type NavItem = {
  title: string
  href: string
  icon?: LucideIcon
  plant?: boolean
  featured?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { title: "Home", href: "/user/home", icon: Home },
  { title: "Buy Seeds", href: "/user/package", icon: Sprout },
  { title: "My Plant", href: "/user/plant", plant: true, featured: true },
  { title: "My Wallet", href: "/user/wallet", icon: Wallet },
  { title: "History", href: "/user/transaction", icon: ReceiptText },
]

/** Featured FAB size (size-14). */
const FAB_SIZE = 56
/** Even air gap between FAB edge and the cradle. */
const FAB_GAP = 8
const CUTOUT_R = FAB_SIZE / 2 + FAB_GAP
/** How soft the lips are where the flat top blends into the cradle. */
const CORNER_R = 20

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

type CradleGeom = {
  /** Top rim only (for stroke). */
  top: string
  /** Closed bar shape with filleted cradle (for fill). */
  fill: string
}

/**
 * Dock cradle matching design-3: semicircle cutout with cubic-bezier
 * lips so the flat top edge eases into the dip (no sharp corners).
 */
function buildCradle(
  width: number,
  height: number,
  cx: number,
  cutoutR: number,
  cornerR: number
): CradleGeom {
  const r = cutoutR
  const c = cornerR
  // Cradle circle sits just below the top edge so lips can round into it
  const cradleY = c

  const leftFlat = cx - r - c
  const rightFlat = cx + r + c
  const leftArc = cx - r
  const rightArc = cx + r

  // Quarter-circle-ish cubics: horizontal in → vertical out (kappa ≈ 0.55)
  const k = 0.55
  const leftLip = `C ${(leftFlat + c * k).toFixed(2)} 0, ${leftArc.toFixed(2)} ${(cradleY * (1 - k)).toFixed(2)}, ${leftArc.toFixed(2)} ${cradleY.toFixed(2)}`
  const arc = `A ${r} ${r} 0 0 0 ${rightArc.toFixed(2)} ${cradleY.toFixed(2)}`
  const rightLip = `C ${rightArc.toFixed(2)} ${(cradleY * (1 - k)).toFixed(2)}, ${(rightFlat - c * k).toFixed(2)} 0, ${rightFlat.toFixed(2)} 0`

  const top = [
    `M 0 0`,
    `H ${leftFlat.toFixed(2)}`,
    leftLip,
    arc,
    rightLip,
    `H ${width}`,
  ].join(" ")

  // evenodd: full bar minus the cradle hole (closed along the top)
  const hole = [
    `M ${leftFlat.toFixed(2)} 0`,
    leftLip,
    arc,
    rightLip,
    `Z`,
  ].join(" ")
  const fill = `M 0 0 H ${width} V ${height} H 0 Z ${hole}`

  return { top, fill }
}

export function UserBottomNav() {
  const pathname = usePathname()
  const navItems = NAV_ITEMS
  const navRef = useRef<HTMLElement>(null)
  const fabRef = useRef<HTMLSpanElement>(null)
  // Seed with the phone-shell width so the cradle never flashes as a flat bar.
  const [geom, setGeom] = useState({ width: 430, height: 72, cx: 215 })
  const { plant } = useMemberPlant()
  const harvestClaimableCount = plant?.harvestClaimableCount ?? 0
  const remainingMs = plant?.activeSessions[0]?.remainingMs ?? 0

  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return

    const update = () => {
      const nr = nav.getBoundingClientRect()
      const fab = fabRef.current?.getBoundingClientRect()
      if (nr.width <= 0 || nr.height <= 0) return
      setGeom({
        width: nr.width,
        height: nr.height,
        cx: fab ? fab.left + fab.width / 2 - nr.left : nr.width / 2,
      })
    }

    update()
    const raf = requestAnimationFrame(update)
    const ro = new ResizeObserver(update)
    ro.observe(nav)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [pathname])

  const cradle = buildCradle(geom.width, geom.height, geom.cx, CUTOUT_R, CORNER_R)

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="relative z-30 shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_24px_rgba(31,44,28,0.08)]"
    >
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox={`0 0 ${geom.width} ${geom.height}`}
        preserveAspectRatio="none"
      >
        <path
          d={cradle.fill}
          fill="#ebe6dc"
          fillRule="evenodd"
        />
        <path
          d={cradle.top}
          fill="none"
          stroke="rgb(31 44 28 / 0.14)"
          strokeWidth={1}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <ul className="relative z-[1] grid grid-cols-5 items-end px-1">
        {navItems.map((item) => {
          const active = isActivePath(pathname, item.href)
          const Icon = item.icon

          if (item.featured) {
            if (item.plant) {
              return (
                <li
                  key={item.href}
                  className="relative flex justify-center self-center"
                >
                  <UserPlantButton
                    size="lg"
                    active={active}
                    countdown={remainingMs > 0 ? formatCountdown(remainingMs) : undefined}
                    claimableCount={harvestClaimableCount}
                    discRef={fabRef}
                    className="-mt-7"
                  />
                </li>
              )
            }

            return null
          }

          if (!Icon) return null

          return (
            <li key={item.href} className="flex justify-center">
              <Link
                href={item.href}
                prefetch
                aria-current={active ? "page" : undefined}
                className="group flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 transition-colors"
              >
                <span className="relative inline-flex">
                  <Icon
                    className={cn(
                      "size-6 shrink-0 transition-colors",
                      active
                        ? "text-lime-700"
                        : "text-slate-500 group-hover:text-slate-50",
                    )}
                    strokeWidth={active ? 2.35 : 2.1}
                    aria-hidden
                  />
                </span>
                <span
                  className={cn(
                    "max-w-full truncate text-[11px] leading-tight font-semibold tracking-wide",
                    active ? "text-lime-700" : "text-slate-500",
                  )}
                >
                  {item.title}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
