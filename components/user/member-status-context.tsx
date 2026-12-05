"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import Link from "next/link"
import { ShieldAlert } from "lucide-react"

import {
  getSupabaseBrowserClient,
  getSupabaseUser,
} from "@/lib/supabase/client"
import {
  APP_DATA_UPDATED_EVENT,
  normalizeMemberStatus,
} from "@/lib/supabase/data"
import type { MemberStatus } from "@/lib/mock/members"

type MemberStatusState = {
  status: MemberStatus | null
  loading: boolean
  error: string | null
}

type MemberStatusContextValue = MemberStatusState & {
  canPerformActions: boolean
}

const MemberStatusContext = createContext<MemberStatusContextValue>({
  status: null,
  loading: true,
  error: null,
  canPerformActions: false,
})

export function MemberStatusProvider({
  children,
  enabled,
}: {
  children: ReactNode
  enabled: boolean
}) {
  const [state, setState] = useState<MemberStatusState>({
    status: null,
    loading: true,
    error: null,
  })
  const revision = useRef(0)

  const refresh = useCallback(async () => {
    const request = ++revision.current
    setState((current) => ({ ...current, loading: true, error: null }))
    try {
      const supabase = getSupabaseBrowserClient()
      const {
        data: { user },
        error: authError,
      } = await getSupabaseUser()
      if (authError) throw authError
      if (request !== revision.current) return
      if (!user) {
        setState({ status: null, loading: false, error: null })
        return
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("status")
        .eq("id", user.id)
        .maybeSingle()
      if (error) throw error
      if (request !== revision.current) return
      if (!data) throw new Error("Member account status could not be found.")

      const status = normalizeMemberStatus(data.status)

      setState({
        status,
        loading: false,
        error: null,
      })
    } catch (error) {
      if (request !== revision.current) return
      setState({
        status: null,
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to verify your account status.",
      })
    }
  }, [])

  useEffect(() => {
    if (!enabled) return

    let active = true
    let scheduledRefresh: number | undefined
    const runRefresh = () => {
      if (active) void refresh()
    }

    let subscription: ReturnType<
      ReturnType<typeof getSupabaseBrowserClient>["auth"]["onAuthStateChange"]
    >["data"]["subscription"] | null = null
    try {
      const supabase = getSupabaseBrowserClient()
      const authState = supabase.auth.onAuthStateChange(() => {
        window.clearTimeout(scheduledRefresh)
        scheduledRefresh = window.setTimeout(runRefresh, 0)
      })
      subscription = authState.data.subscription
    } catch {
      scheduledRefresh = window.setTimeout(runRefresh, 0)
    }

    scheduledRefresh = window.setTimeout(runRefresh, 0)
    window.addEventListener(APP_DATA_UPDATED_EVENT, runRefresh)
    window.addEventListener("focus", runRefresh)

    return () => {
      active = false
      revision.current += 1
      window.clearTimeout(scheduledRefresh)
      subscription?.unsubscribe()
      window.removeEventListener(APP_DATA_UPDATED_EVENT, runRefresh)
      window.removeEventListener("focus", runRefresh)
    }
  }, [enabled, refresh])

  const canPerformActions =
    enabled && !state.loading && !state.error && state.status !== "suspended"
  const value = { ...state, canPerformActions }

  return (
    <MemberStatusContext.Provider value={value}>
      {enabled && state.status === "suspended" ? (
        <aside
          role="alert"
          aria-live="assertive"
          className="fixed inset-x-0 top-0 z-[100] mx-auto flex w-full max-w-[430px] items-start gap-3 border-b border-rose-300/30 bg-rose-950 px-4 py-3 text-rose-50 shadow-lg"
        >
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-rose-300" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-wide">Account suspended</p>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-100/90">
              Deposits, withdrawals, purchases, and other account actions are
              disabled. You can still browse and view your account.{" "}
              <Link
                href="/user/service-center"
                className="font-semibold text-white underline underline-offset-2"
              >
                Contact support
              </Link>
            </p>
          </div>
        </aside>
      ) : enabled && state.error ? (
        <aside
          role="alert"
          className="fixed inset-x-0 top-0 z-[100] mx-auto w-full max-w-[430px] border-b border-amber-300/30 bg-amber-950 px-4 py-3 text-xs leading-relaxed text-amber-50 shadow-lg"
        >
          Account status could not be verified. Account actions are temporarily
          disabled; please try again shortly.
        </aside>
      ) : null}
      {children}
    </MemberStatusContext.Provider>
  )
}

export function useMemberStatus() {
  return useContext(MemberStatusContext)
}