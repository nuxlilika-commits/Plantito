"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  CalendarClock,
  Monitor,
  Paintbrush,
  Palette,
  type LucideIcon,
} from "lucide-react"

import { cn } from "cn"

type SettingsNavItem = {
  title: string
  description: string
  href: string
  icon: LucideIcon
}

const items: SettingsNavItem[] = [
  {
    title: "Appearance",
    description: "Theme and surface colors",
    href: "/admin/settings/appearance",
    icon: Palette,
  },
  {
    title: "Customization",
    description: "Edit and publish the public landing page",
    href: "/admin/settings/customization",
    icon: Paintbrush,
  },
  {
    title: "Schedules",
    description: "Payouts and windows",
    href: "/admin/settings/schedules",
    icon: CalendarClock,
  },
  {
    title: "Sessions",
    description: "Manage signed-in devices",
    href: "/admin/settings/sessions",
    icon: Monitor,
  },
]

function useActiveSettingsItem() {
  const pathname = usePathname()
  return (
    items.find(
      (item) =>
        pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? items[0]
  )
}

export function SettingsNav() {
  const pathname = usePathname()

  return (
    <nav aria-label="Settings sections" className="flex gap-1 lg:flex-col">
      {items.map((item) => {
        const Icon = item.icon
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`)

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2.5 py-2.5 transition-colors lg:flex-none lg:items-start lg:justify-start lg:gap-3 lg:px-3",
              active
                ? "bg-cyan-400/15 text-cyan-200 ring-1 ring-cyan-400/25"
                : "text-slate-400 hover:bg-slate-900 hover:text-cyan-200",
            )}
          >
            <Icon
              className={cn(
                "size-4 shrink-0 lg:mt-0.5",
                active ? "text-cyan-300" : "text-slate-500",
              )}
            />
            <span className="min-w-0 text-center lg:text-left">
              <span
                className={cn(
                  "block text-xs font-medium sm:text-sm",
                  active ? "text-cyan-100" : "text-slate-200",
                )}
              >
                {item.title}
              </span>
              <span className="mt-0.5 hidden text-xs text-slate-500 lg:block">
                {item.description}
              </span>
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

export function SettingsActiveSection() {
  const active = useActiveSettingsItem()

  return (
    <div className="space-y-1 lg:hidden">
      <h2 className="text-lg font-semibold tracking-tight text-slate-50">
        {active.title}
      </h2>
      <p className="text-sm text-slate-400">{active.description}</p>
    </div>
  )
}

export { items as settingsNavItems }
