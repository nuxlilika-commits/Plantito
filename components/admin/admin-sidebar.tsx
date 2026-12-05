"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BanknoteArrowDown,
  BanknoteArrowUp,
  Bell,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react"

import { useAdminQueue } from "@/components/admin/admin-queue-context"
import { PayYamanLogo } from "@/components/admin/pay-yaman-logo"
import { PlantitoBrand } from "@/components/admin/plantito-brand"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"

type NavItem = {
  title: string
  href: string
  icon: LucideIcon
}

const navItems = [
  { title: "Overview", href: "/admin/overview", icon: LayoutDashboard },
  { title: "Packages", href: "/admin/packages", icon: Boxes },
  { title: "Payment", href: "/admin/payment", icon: Wallet },
  { title: "Members", href: "/admin/members", icon: Users },
  { title: "Deposit", href: "/admin/deposit", icon: BanknoteArrowDown },
  { title: "Withdraw", href: "/admin/withdrawal", icon: BanknoteArrowUp },
  { title: "Activity Logs", href: "/admin/activity", icon: ClipboardList },
  { title: "Settings", href: "/admin/settings", icon: Settings2 },
] as const satisfies readonly NavItem[]

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function formatPendingCount(count: number) {
  return count > 99 ? "99+" : String(count)
}

export function AdminSidebar() {
  const pathname = usePathname()
  const { isMobile, setOpenMobile, state, toggleSidebar } = useSidebar()
  const { pendingDepositCount, pendingWithdrawalCount } = useAdminQueue()
  const collapsed = state === "collapsed" && !isMobile

  const pendingByHref: Partial<Record<string, number>> = {
    "/admin/deposit": pendingDepositCount,
    "/admin/withdrawal": pendingWithdrawalCount,
  }

  return (
    <Sidebar
      collapsible="icon"
      className="border-slate-800/80 !bg-slate-950 text-slate-100 **:data-[slot=sidebar-inner]:!bg-slate-950 [&[data-mobile=true]]:border-r [&[data-mobile=true]]:border-slate-800/80 [&[data-mobile=true]]:!bg-slate-950 [&[data-mobile=true]]:!text-slate-100"
    >
      <SidebarHeader
        className={
          collapsed
            ? "flex items-center justify-center px-0 pb-0 pt-5"
            : "flex items-center px-3 pb-0 pt-4 md:px-3 md:pt-5"
        }
      >
        <Link
          href="/admin/overview"
          aria-label="Plantito overview"
          className={
            collapsed
              ? "flex size-9 items-center justify-center rounded-full transition-opacity hover:opacity-90"
              : "flex w-full items-center gap-3 rounded-lg px-1 py-1 transition-opacity hover:opacity-90"
          }
          onClick={() => {
            if (isMobile) setOpenMobile(false)
          }}
        >
          <PayYamanLogo
            className={collapsed ? "size-9" : "size-10 shrink-0 md:size-9"}
          />
          {collapsed ? (
            <span className="sr-only">Plantito</span>
          ) : (
            <PlantitoBrand size="md" className="truncate" />
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent
        className={
          collapsed
            ? "overflow-x-hidden px-0 pt-12"
            : "overflow-x-hidden px-3 pt-10 md:pt-12"
        }
      >
        <SidebarGroup className={collapsed ? "p-0" : "p-0"}>
          <SidebarGroupContent>
            <SidebarMenu
              className={`!gap-5 md:!gap-3${collapsed ? " items-center" : ""}`}
            >
              {navItems.map((item) => {
                const Icon = item.icon
                const active = isActivePath(pathname, item.href)
                const pendingCount = pendingByHref[item.href] ?? 0
                const hasPending = pendingCount > 0
                const pendingLabel = hasPending
                  ? `${item.title}, ${pendingCount} pending`
                  : item.title

                return (
                  <SidebarMenuItem
                    key={item.href}
                    className={collapsed ? "flex w-full justify-center" : "w-full"}
                  >
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={{
                        children: hasPending
                          ? `${item.title} (${pendingCount} pending)`
                          : item.title,
                        sideOffset: 10,
                        className:
                          "border-slate-700/80 bg-slate-900 text-slate-100 shadow-lg",
                      }}
                      className={
                        collapsed
                          ? "size-9! justify-center p-0! text-slate-400 hover:bg-slate-900 hover:text-cyan-200 data-active:bg-cyan-400/15 data-active:text-cyan-200 data-active:hover:bg-cyan-400/20 data-active:hover:text-cyan-100"
                          : "h-11 justify-start gap-3 px-3 text-slate-400 hover:bg-slate-900 hover:text-cyan-200 data-active:bg-cyan-400/15 data-active:text-cyan-200 data-active:hover:bg-cyan-400/20 data-active:hover:text-cyan-100 md:h-10"
                      }
                    >
                      <Link
                        href={item.href}
                        aria-label={pendingLabel}
                        onClick={() => {
                          if (isMobile) setOpenMobile(false)
                        }}
                      >
                        <span className="relative shrink-0">
                          <Icon
                            aria-hidden="true"
                            className={collapsed ? "size-4" : "size-5 md:size-4"}
                          />
                          {collapsed && hasPending && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-1.5 -right-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-amber-400 px-0.5 text-[0.55rem] font-semibold leading-none text-slate-950 tabular-nums"
                            >
                              {formatPendingCount(pendingCount)}
                            </span>
                          )}
                        </span>
                        <span className={collapsed ? "sr-only" : undefined}>
                          {item.title}
                        </span>
                        {!collapsed && hasPending && (
                          <span
                            aria-hidden="true"
                            className="ml-auto inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-1.5 py-0.5 text-amber-200 ring-1 ring-amber-400/30"
                          >
                            <Bell className="size-3" />
                            <span className="text-[0.65rem] font-semibold tabular-nums">
                              {formatPendingCount(pendingCount)}
                            </span>
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter
        className={
          collapsed
            ? "mt-auto flex items-center justify-center px-0 pb-4"
            : "mt-auto px-3 pb-4"
        }
      >
        {!isMobile && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            onClick={toggleSidebar}
            className={
              collapsed
                ? "size-9 rounded-lg text-slate-400 hover:bg-slate-900 hover:text-cyan-200"
                : "h-10 w-full justify-start gap-3 rounded-lg px-3 text-slate-400 hover:bg-slate-900 hover:text-cyan-200"
            }
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-4" />
            ) : (
              <>
                <PanelLeftClose aria-hidden="true" className="size-4" />
                <span className="text-sm font-medium">Collapse</span>
              </>
            )}
          </Button>
        )}
      </SidebarFooter>

      <SidebarRail className="hover:after:bg-cyan-400/40" />
    </Sidebar>
  )
}

export function AdminMobileNavTrigger() {
  const { toggleSidebar } = useSidebar()

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Open navigation"
      onClick={toggleSidebar}
      className="size-10 rounded-lg border border-slate-700/80 bg-slate-950/80 text-slate-200 hover:bg-slate-900 hover:text-cyan-200 md:hidden"
    >
      <Menu aria-hidden="true" className="size-5" />
    </Button>
  )
}
