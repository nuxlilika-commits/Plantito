"use client"

import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

import {
  SettingsActiveSection,
  SettingsNav,
} from "@/components/admin/settings-nav"

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  if (
    pathname === "/admin/settings/customization/canvas" ||
    pathname.startsWith("/admin/settings/customization/canvas/")
  ) {
    return children
  }

  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />

      <div className="relative z-10 flex w-full flex-col gap-4 px-3 py-4 sm:gap-6 sm:px-4 sm:py-6 lg:px-5">
        <div className="login-enter login-enter-form grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-5">
          <aside className="sticky top-14 z-10 -mx-3 border-b border-slate-800/80 bg-slate-900/90 px-3 py-2 backdrop-blur-md md:top-0 lg:top-4 lg:mx-0 lg:self-start lg:rounded-xl lg:border-0 lg:bg-slate-950/55 lg:p-1.5 lg:ring-1 lg:ring-slate-800/80 lg:backdrop-blur-sm">
            <SettingsNav />
          </aside>

          <div className="flex min-w-0 flex-col gap-4">
            <SettingsActiveSection />
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
