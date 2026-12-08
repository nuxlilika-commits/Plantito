"use client"

import { PanelLeftClose, PanelLeftOpen } from "lucide-react"

import { AdminMobileNavTrigger } from "@/components/admin/admin-sidebar"
import { Button } from "@/components/ui/button"
import { useSidebar } from "@/components/ui/sidebar"

function AdminSidebarCollapseTrigger() {
  const { state, toggleSidebar } = useSidebar()
  const collapsed = state === "collapsed"

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!collapsed}
      onClick={toggleSidebar}
      className="hidden size-9 rounded-lg text-slate-400 hover:bg-transparent hover:text-cyan-200 aria-expanded:bg-transparent md:inline-flex"
    >
      {collapsed ? (
        <PanelLeftOpen aria-hidden="true" className="size-4" />
      ) : (
        <PanelLeftClose aria-hidden="true" className="size-4" />
      )}
    </Button>
  )
}

export function AdminHeader({ pageLabel }: { pageLabel: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-900/85 backdrop-blur supports-[backdrop-filter]:bg-slate-900/70">
      <div className="flex h-14 w-full items-center gap-3 px-3 sm:px-4 lg:px-6">
        <AdminSidebarCollapseTrigger />
        <AdminMobileNavTrigger />
        <nav
          aria-label="Breadcrumb"
          className="min-w-0 truncate text-xs font-medium tracking-[0.16em] text-slate-500 uppercase"
        >
          <span>Admin</span>
          <span className="mx-1.5 text-slate-600" aria-hidden="true">
            /
          </span>
          <span className="text-slate-300">{pageLabel}</span>
        </nav>
      </div>
    </header>
  )
}
