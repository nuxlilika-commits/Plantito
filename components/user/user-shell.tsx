"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Toaster } from "sonner"

import { HowItWorks } from "@/components/advertisment/how_it-works"
import { MemberPlantProvider } from "@/components/user/member-plant-context"
import { UserBottomNav } from "@/components/user/user-bottom-nav"
import { UserAccessLoading } from "@/components/user/loader/loading"
import { MemberStatusProvider } from "@/components/user/member-status-context"
import { getSafeUserRedirect } from "@/lib/supabase/redirect"
import { useAppRole } from "@/lib/supabase/use-app-role"
import { useLiveAppData } from "@/lib/supabase/use-live-app-data"

const ACCESS_LOADING_MIN_DURATION_MS = 2000

export function UserShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const authState = useAppRole()
  const [accessLoadingMinElapsed, setAccessLoadingMinElapsed] = useState(false)
  const accessLoadingStartedAt = useRef<number | null>(null)
  useLiveAppData(authState.status === "signed-in")
  const isAuthRoute = pathname.startsWith("/user/auth")
  const isAuthCallback = pathname === "/user/auth/callback"

  useEffect(() => {
    if (isAuthRoute || isAuthCallback || accessLoadingMinElapsed) return
    if (accessLoadingStartedAt.current === null) {
      accessLoadingStartedAt.current = Date.now()
    }

    const remaining = Math.max(
      0,
      ACCESS_LOADING_MIN_DURATION_MS -
        (Date.now() - accessLoadingStartedAt.current),
    )
    const timer = window.setTimeout(
      () => setAccessLoadingMinElapsed(true),
      remaining,
    )
    return () => window.clearTimeout(timer)
  }, [accessLoadingMinElapsed, isAuthCallback, isAuthRoute])

  useEffect(() => {
    if (
      authState.status === "checking" ||
      authState.status === "error" ||
      isAuthCallback
    ) {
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
    } else if (!isAuthRoute && authState.status === "signed-out") {
      router.replace(`/user/auth/login?next=${encodeURIComponent(pathname)}`)
    } else if (
      !isAuthRoute &&
      authState.status === "signed-in" &&
      authState.role === "admin"
    ) {
      router.replace("/admin/overview")
    }
  }, [authState, isAuthCallback, isAuthRoute, pathname, router])

  const canRenderChildren = isAuthCallback
    ? authState.status === "signed-in" || authState.status === "signed-out"
    : isAuthRoute
      ? authState.status === "signed-out"
      : accessLoadingMinElapsed &&
        authState.status === "signed-in" &&
        authState.role === "member"
  const isMemberApp =
    !isAuthRoute &&
    authState.status === "signed-in" &&
    authState.role === "member"

  const hideBottomNav =
    isAuthRoute ||
    pathname.startsWith("/user/referral") ||
    pathname.startsWith("/user/payment") ||
    pathname.startsWith("/user/wallet/deposit") ||
    pathname.startsWith("/user/wallet/withdrawal")

  return (
    <>
      <MemberStatusProvider
        enabled={
          authState.status === "signed-in" &&
          authState.role === "member" &&
          !isAuthRoute
        }
      >
      <div
        aria-hidden={!canRenderChildren}
        style={
          canRenderChildren
            ? undefined
            : {
                position: "fixed",
                inset: 0,
                visibility: "hidden",
                pointerEvents: "none",
              }
        }
        className="flex min-h-svh justify-center bg-slate-950"
      >
      <div
        className="relative flex h-svh w-full max-w-[430px] flex-col overflow-hidden bg-slate-900 text-slate-100 shadow-[0_0_0_1px_rgba(148,163,184,0.12)]"
      >
        <MemberPlantProvider enabled={!isAuthRoute}>
        <div
          className={
            hideBottomNav
              ? "min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden"
              : "min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))]"
          }
        >
          {children}
        </div>
        {hideBottomNav ? null : (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30">
            <div className="pointer-events-auto">
              <UserBottomNav />
            </div>
          </div>
        )}
        </MemberPlantProvider>
        {isMemberApp ? <HowItWorks /> : null}
        <Toaster
          theme="dark"
          position="top-center"
          visibleToasts={2}
          offset={10}
          style={{ zIndex: 200 }}
          toastOptions={{
            duration: 3000,
            classNames: {
              toast:
                "!w-[calc(100vw-2rem)] !max-w-sm !min-h-0 !border !border-slate-700/70 !border-l-2 !bg-slate-900/95 !px-3 !py-2 !shadow-[0_6px_20px_rgba(0,0,0,0.28)] !rounded-xl",
              title: "!text-[13px] !font-medium !leading-5 !text-slate-100",
              description: "!mt-0.5 !text-xs !leading-4 !text-slate-400",
              success: "!border-l-lime-400",
              error: "!border-l-rose-400",
              info: "!border-l-cyan-400",
              warning: "!border-l-amber-400",
              closeButton:
                "!bg-transparent !border-0 !text-slate-400 hover:!bg-slate-800 hover:!text-slate-100",
            },
          }}
        />
      </div>
    </div>
    </MemberStatusProvider>
    {!canRenderChildren && authState.status === "error" && (
      <main
        className="flex min-h-svh items-center justify-center bg-slate-950 px-4 text-center text-sm text-slate-300"
        role="alert"
      >
        {authState.message}
      </main>
    )}
    {!canRenderChildren && authState.status !== "error" && (
      <UserAccessLoading />
    )}
    </>
  )
}
