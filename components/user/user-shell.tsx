"use client"

import { useEffect, useLayoutEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast, Toaster } from "sonner"

import { HowItWorks } from "@/components/advertisment/how_it-works"
import { CareNotificationSync } from "@/components/user/care-notification-sync"
import { MemberPlantProvider } from "@/components/user/member-plant-context"
import { NotificationPermissionGate } from "@/components/user/notification-permission-gate"
import { UserBottomNav } from "@/components/user/user-bottom-nav"
import { UserAccessLoading } from "@/components/user/loader/loading"
import { MemberStatusProvider } from "@/components/user/member-status-context"
import { WalletNotificationSync } from "@/components/user/wallet-notification-sync"
import { whenCapacitorNative } from "@/lib/capacitor"
import {
  armCapacitorSplashSafetyHide,
  hideCapacitorSplash,
} from "@/lib/capacitor-splash"
import { attachCareNotificationRouter } from "@/lib/care-notifications"
import { attachHarvestNotificationRouter } from "@/lib/harvest-notifications"
import { attachWalletNotificationRouter } from "@/lib/wallet-inbox-notifications"
import { syncDeadPlantsFromServer } from "@/lib/plant-death-sync"
import {
  MEMBER_TAB_HREFS,
  warmMemberDataCaches,
} from "@/lib/member-data-warm"
import { hidesUserBottomNav } from "@/lib/user-bottom-nav"
import { getSafeUserRedirect } from "@/lib/supabase/redirect"
import { accrueHealthyPlantEarnings } from "@/lib/supabase/data"
import { useAppRole } from "@/lib/supabase/use-app-role"
import { useLiveAppData } from "@/lib/supabase/use-live-app-data"

export function UserShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const authState = useAppRole()
  useLiveAppData(authState.status === "signed-in")
  const normalizedPath =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname
  const isGuestLanding = normalizedPath === "/user"
  const isAuthRoute = normalizedPath.startsWith("/user/auth")
  const isPublicUserRoute = isAuthRoute || isGuestLanding
  const isAuthCallback = normalizedPath === "/user/auth/callback"

  // Keep document theme in sync before paint so auth + member app share sage-garden.
  useLayoutEffect(() => {
    const root = document.documentElement
    const previous = root.getAttribute("data-theme")
    root.setAttribute("data-theme", "sage-garden")
    return () => {
      if (previous) root.setAttribute("data-theme", previous)
      else root.removeAttribute("data-theme")
    }
  }, [])

  useEffect(() => {
    armCapacitorSplashSafetyHide()
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (!(await whenCapacitorNative()) || cancelled) return
      document.documentElement.setAttribute("data-capacitor-native", "")
    })()
    return () => {
      cancelled = true
      document.documentElement.removeAttribute("data-capacitor-native")
    }
  }, [])

  useEffect(() => {
    if (
      authState.status === "checking" ||
      authState.status === "error" ||
      isAuthCallback
    ) {
      return
    }

    // Guest landing stays visible for members; only admins are bounced away.
    if (isGuestLanding) {
      if (authState.status === "signed-in" && authState.role === "admin") {
        router.replace("/admin/overview")
      }
      return
    }

    if (isAuthRoute && authState.status === "signed-in") {
      router.replace(
        authState.role === "admin"
          ? "/admin/overview"
          : getSafeUserRedirect(
              new URLSearchParams(window.location.search).get("next"),
            ),
      )
    } else if (!isPublicUserRoute && authState.status === "signed-out") {
      router.replace(`/user/auth/login?next=${encodeURIComponent(pathname)}`)
    } else if (
      !isPublicUserRoute &&
      authState.status === "signed-in" &&
      authState.role === "admin"
    ) {
      router.replace("/admin/overview")
    }
  }, [
    authState,
    isAuthCallback,
    isAuthRoute,
    isGuestLanding,
    isPublicUserRoute,
    pathname,
    router,
  ])

  // Instant Navigation requires `{children}` to stay in the tree. Cover the
  // segment with a same-theme overlay while auth is unresolved instead of
  // dropping the route page from render.
  const canRevealApp = isAuthCallback
    ? authState.status === "signed-in" || authState.status === "signed-out"
    : isGuestLanding
      ? authState.status !== "error"
      : isAuthRoute
        ? authState.status === "signed-out"
        : authState.status === "signed-in" && authState.role === "member"
  const isMemberApp =
    !isPublicUserRoute &&
    authState.status === "signed-in" &&
    authState.role === "member"

  useEffect(() => {
    if (canRevealApp || authState.status === "error") {
      void hideCapacitorSplash()
    }
  }, [authState.status, canRevealApp])

  useEffect(() => {
    if (!isMemberApp) return
    void warmMemberDataCaches()
    for (const href of MEMBER_TAB_HREFS) {
      void router.prefetch(href)
    }
  }, [isMemberApp, router])

  useEffect(() => {
    if (!isMemberApp) return
    void syncDeadPlantsFromServer()
    const deathTimer = window.setInterval(
      () => void syncDeadPlantsFromServer(),
      10_000,
    )
    return () => window.clearInterval(deathTimer)
  }, [isMemberApp])

  useEffect(() => {
    if (!isMemberApp) return
    let inFlight = false
    let hasShownError = false
    const accrue = async () => {
      if (inFlight) return
      inFlight = true
      try {
        await syncDeadPlantsFromServer()
        if (document.visibilityState === "hidden") return
        await accrueHealthyPlantEarnings()
        hasShownError = false
      } catch (error) {
        if (!hasShownError) {
          toast.error("Unable to update plant earnings", {
            description:
              error instanceof Error ? error.message : "Please try again.",
          })
          hasShownError = true
        }
      } finally {
        inFlight = false
      }
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void accrue()
    }
    void accrue()
    const timer = window.setInterval(() => void accrue(), 60_000)
    window.addEventListener("focus", onVisibilityChange)
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener("focus", onVisibilityChange)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [isMemberApp])

  useEffect(() => {
    if (!isMemberApp) return
    const removeHarvest = attachHarvestNotificationRouter((href) => {
      router.push(href)
    })
    const removeCare = attachCareNotificationRouter((href) => {
      router.push(href)
    })
    const removeWallet = attachWalletNotificationRouter((href) => {
      router.push(href)
    })
    return () => {
      removeHarvest()
      removeCare()
      removeWallet()
    }
  }, [isMemberApp, router])

  const hideBottomNav = hidesUserBottomNav(normalizedPath)
  // Only reserve dock space when the nav is actually mounted. Keeps SSR and the
  // first client paint aligned while auth is still "checking".
  const dockBottomNav = canRevealApp && !hideBottomNav

  return (
    <MemberStatusProvider
      enabled={
        authState.status === "signed-in" &&
        authState.role === "member" &&
        !isPublicUserRoute
      }
    >
      <div
        data-theme="sage-garden"
        className="flex min-h-svh justify-center bg-slate-950"
      >
        <div
          className={
            isPublicUserRoute
              ? "relative flex h-svh w-full max-w-[430px] flex-col overflow-hidden bg-white text-[#1a1a1a] shadow-[0_0_0_1px_rgba(130,167,103,0.28)]"
              : "relative flex h-svh w-full max-w-[430px] flex-col overflow-hidden bg-slate-900 text-slate-100 shadow-[0_0_0_1px_rgba(130,167,103,0.28)]"
          }
          {...(!isPublicUserRoute ? { "data-user-comfort": "" } : {})}
        >
          <MemberPlantProvider enabled={!isPublicUserRoute}>
            <NotificationPermissionGate enabled={isMemberApp} />
            <CareNotificationSync enabled={isMemberApp} />
            <WalletNotificationSync enabled={isMemberApp} />
            <div
              aria-hidden={!canRevealApp}
              className={
                dockBottomNav
                  ? "min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))]"
                  : "min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden"
              }
              style={
                canRevealApp
                  ? undefined
                  : { visibility: "hidden", pointerEvents: "none" }
              }
            >
              {children}
            </div>
            {dockBottomNav ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30">
                <div className="pointer-events-auto">
                  <UserBottomNav />
                </div>
              </div>
            ) : null}
          </MemberPlantProvider>
          {isMemberApp ? <HowItWorks /> : null}
          <Toaster
            theme="light"
            position="top-center"
            visibleToasts={2}
            offset={10}
            mobileOffset={10}
            className="user-sonner-toaster"
            style={{ zIndex: 200 }}
            toastOptions={{
              duration: 3000,
              classNames: {
                toast:
                  "!w-full !max-w-none !min-h-0 !border !border-slate-700/70 !border-l-2 !bg-slate-950/95 !px-3 !py-2 !shadow-[0_8px_24px_rgba(79,111,65,0.16)] !rounded-xl",
                title:
                  "!text-[15px] !font-medium !leading-5 !text-slate-100",
                description: "!mt-0.5 !text-sm !leading-5 !text-slate-300",
                success: "!border-l-lime-400",
                error: "!border-l-rose-400",
                info: "!border-l-cyan-400",
                warning: "!border-l-amber-400",
                closeButton:
                  "!bg-transparent !border-0 !text-slate-400 hover:!bg-slate-800 hover:!text-slate-100",
              },
            }}
          />
          {!canRevealApp && authState.status === "error" ? (
            <main
              className="absolute inset-0 z-[110] flex items-center justify-center bg-slate-900 px-4 text-center text-sm text-slate-300"
              role="alert"
            >
              {authState.message}
            </main>
          ) : null}
          {!canRevealApp && authState.status !== "error" ? (
            <UserAccessLoading />
          ) : null}
        </div>
      </div>
    </MemberStatusProvider>
  )
}
