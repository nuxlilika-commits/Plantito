"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLayoutEffect, useRef, useState } from "react"
import {
  Package,
  UserRound,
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
  { title: "Plans", href: "/user/package", icon: Package },
  { title: "Wallet", href: "/user/wallet", icon: Wallet },
  { title: "Plant", href: "/user/plant", plant: true, featured: true },
  { title: "Transactions", href: "/user/transaction", icon: ReceiptText },
  { title: "Profile", href: "/user/profile", icon: UserRound },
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
  const [geom, setGeom] = useState({ width: 0, height: 0, cx: 0 })
  const { plant } = useMemberPlant()
  const claimableCount = plant?.claimableCount ?? 0
  const remainingMs = plant?.activeSessions[0]?.remainingMs ?? 0

  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return

    const update = () => {
      const nr = nav.getBoundingClientRect()
      const fab = fabRef.current?.getBoundingClientRect()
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

  const ready = geom.width > 0 && geom.height > 0
  const cradle = ready
    ? buildCradle(geom.width, geom.height, geom.cx, CUTOUT_R, CORNER_R)
    : null

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="relative z-30 shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5"
    >
      {cradle ? (
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0"
          width={geom.width}
          height={geom.height}
        >
          <path
            d={cradle.fill}
            fill="rgb(2 6 23 / 0.95)"
            fillRule="evenodd"
          />
          <path
            d={cradle.top}
            fill="none"
            stroke="rgb(51 65 85 / 0.95)"
            strokeWidth={1}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 border-t border-slate-800/80 bg-slate-950/95"
        />
      )}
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
                    discRef={fabRef}
                    className="-mt-7"
                  />
                </li>
              )
            }

            return null
          }

          if (!Icon) return null

          const showClaimBadge =
            item.href === "/user/profile" && claimableCount > 0
          const claimLabel =
            claimableCount > 99 ? "99+" : String(claimableCount)

          return (
            <li key={item.href} className="flex justify-center">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={
                  showClaimBadge
                    ? `Profile, ${claimableCount} claimable achievement${claimableCount === 1 ? "" : "s"}`
                    : undefined
                }
                className={cn(
                  "flex min-w-0 flex-col items-center gap-1 px-1 py-1.5 transition-colors",
                  active
                    ? "text-lime-300"
                    : "text-slate-500 hover:text-slate-300",
                )}
              >
                <span className="relative inline-flex">
                  <Icon
                    className="size-5 shrink-0"
                    strokeWidth={active ? 2.25 : 2}
                    aria-hidden
                  />
                  {showClaimBadge ? (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-lime-400 px-1 text-[9px] font-bold leading-none text-slate-950 ring-2 ring-slate-950">
                      {claimLabel}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate text-[10px] font-medium tracking-wide">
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
