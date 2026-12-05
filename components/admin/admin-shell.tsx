"use client"

import { useEffect, type CSSProperties, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Toaster } from "sonner"

import { AdminQueueProvider } from "@/components/admin/admin-queue-context"
import {
  AdminMobileNavTrigger,
  AdminSidebar,
} from "@/components/admin/admin-sidebar"
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { applyTheme, readStoredTheme } from "@/lib/themes"
import { useAppRole } from "@/lib/supabase/use-app-role"

const pageLabels: Record<string, string> = {
  overview: "Overview",
  packages: "Packages",
  payment: "Payment",
  members: "Members",
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  activity: "Activity",
  settings: "Settings",
}

function pageLabelFromPath(pathname: string) {
  const segment = pathname.replace(/^\/admin\/?/, "").split("/")[0]
  if (!segment) return "Overview"
  return pageLabels[segment] ?? segment.replace(/-/g, " ")
}

function AdminToaster() {
  return (
    <Toaster
      theme="light"
      position="top-center"
      closeButton
      visibleToasts={3}
      offset={16}
      style={{ zIndex: 200 }}
      toastOptions={{
        duration: 4000,
        classNames: {
          toast:
            "!border-0 !shadow-[0_12px_40px_rgba(0,0,0,0.45)] !rounded-lg will-change-[transform,opacity,filter]",
          title: "!font-semibold !text-inherit",
          description: "!text-inherit/80",
          success: "!bg-lime-400 !text-slate-950",
          error: "!bg-rose-500 !text-white",
          info: "!bg-cyan-400 !text-slate-950",
          warning: "!bg-amber-400 !text-slate-950",
          closeButton:
            "!bg-black/10 !border-0 !text-inherit hover:!bg-black/15",
        },
      }}
    />
  )
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const authState = useAppRole()
  const isAuthRoute = pathname.startsWith("/admin/auth")
  const isCanvasRoute =
    pathname === "/admin/settings/customization/canvas" ||
    pathname.startsWith("/admin/settings/customization/canvas/")
  const pageLabel = pageLabelFromPath(pathname)
  const isAdmin =
    authState.status === "signed-in" && authState.role === "admin"
  const canRenderContent = isAuthRoute
    ? authState.status !== "checking" &&
      authState.status !== "error" &&
      !isAdmin
    : isAdmin

  useEffect(() => {
    applyTheme(readStoredTheme())
  }, [])

  useEffect(() => {
    if (authState.status === "checking" || authState.status === "error") return

    if (isAuthRoute) {
      if (authState.status === "signed-in") {
        if (authState.role === "admin") router.replace("/admin/overview")
      }
      return
    }

    if (authState.status === "signed-out") {
      router.replace(`/admin/auth/login?next=${encodeURIComponent(pathname)}`)
    } else if (authState.role !== "admin") {
      router.replace("/user/package")
    }
  }, [authState, isAuthRoute, pathname, router])

  const statusMessage =
    authState.status === "error"
      ? authState.message
      : authState.status === "checking"
        ? "Checking account access…"
        : isAuthRoute
          ? "Redirecting to the admin portal…"
          : "Redirecting to your portal…"

  return (
    <>
      <div
        aria-hidden={!canRenderContent}
        style={
          canRenderContent
            ? undefined
            : {
                position: "fixed",
                inset: 0,
                visibility: "hidden",
                pointerEvents: "none",
              }
        }
      >
        {isAuthRoute ? (
          children
        ) : isCanvasRoute ? (
          <>
            {children}
            <AdminToaster />
          </>
        ) : (
          <TooltipProvider delayDuration={0} skipDelayDuration={0}>
            <AdminQueueProvider>
              <SidebarProvider
                defaultOpen={false}
                className="min-h-svh bg-slate-900 text-slate-100"
                style={
                  {
                    "--sidebar-width": "15rem",
                    "--sidebar-width-mobile": "18rem",
                    "--sidebar-width-icon": "4rem",
                  } as CSSProperties
                }
              >
                <AdminSidebar />
                <SidebarInset className="min-w-0 bg-transparent">
                  <div className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-800/80 bg-slate-900/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-slate-900/70 md:hidden">
                    <AdminMobileNavTrigger />
                    <nav
                      aria-label="Breadcrumb"
                      className="min-w-0 truncate text-xs font-medium tracking-[0.16em] text-slate-500 uppercase"
                    >
                      <span>Admin</span>
                      <span
                        className="mx-1.5 text-slate-600"
                        aria-hidden="true"
                      >
                        /
                      </span>
                      <span className="text-slate-400">{pageLabel}</span>
                    </nav>
                  </div>
                  <div className="min-w-0 flex-1">{children}</div>
                </SidebarInset>
                <AdminToaster />
              </SidebarProvider>
            </AdminQueueProvider>
          </TooltipProvider>
        )}
      </div>
      {!canRenderContent && (
        <main
          className="flex min-h-svh items-center justify-center bg-slate-900 px-4 text-center text-sm text-slate-300"
          role={authState.status === "error" ? "alert" : "status"}
        >
          {statusMessage}
        </main>
      )}
    </>
  )
}
