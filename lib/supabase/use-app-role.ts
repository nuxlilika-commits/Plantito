"use client"

import { useEffect, useState } from "react"

import {
  AUTH_SIGN_OUT_EVENT_KEY,
  getSupabaseBrowserClient,
} from "@/lib/supabase/client"
import { getCurrentAppRole, type AppRole } from "@/lib/supabase/role"

export type AppRoleState =
  | { status: "checking" }
  | { status: "signed-out" }
  | { status: "signed-in"; role: AppRole }
  | { status: "error"; message: string }

function isDeletedAuthUserError(error: unknown) {
  return (
    error instanceof Error &&
    error.message.toLowerCase().includes("user from sub claim in jwt does not exist")
  )
}

export function useAppRole() {
  const [state, setState] = useState<AppRoleState>({ status: "checking" })

  useEffect(() => {
    let active = true
    let checkId = 0

    async function verifyRole(id: number) {
      try {
        const role = await getCurrentAppRole()
        if (!active || id !== checkId) return
        setState(role ? { status: "signed-in", role } : { status: "signed-out" })
      } catch (error) {
        if (!active || id !== checkId) return
        if (isDeletedAuthUserError(error)) {
          try {
            const { error: signOutError } =
              await getSupabaseBrowserClient().auth.signOut({ scope: "local" })
            if (signOutError) throw signOutError
            return
          } catch (signOutError) {
            if (!active || id !== checkId) return
            setState({
              status: "error",
              message:
                signOutError instanceof Error
                  ? signOutError.message
                  : "Unable to clear the deleted account's session.",
            })
            return
          }
        }
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Unable to verify your account role.",
        })
      }
    }

    try {
      const supabase = getSupabaseBrowserClient()
      async function signOutIfSameUser(userId: string) {
        try {
          const {
            data: { session },
            error: sessionError,
          } = await supabase.auth.getSession()
          if (sessionError) throw sessionError
          if (!session || session.user.id !== userId) return

          const { error: signOutError } = await supabase.auth.signOut({
            scope: "local",
          })
          if (signOutError) throw signOutError
        } catch (error) {
          if (!active) return
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Unable to sign out this browser session.",
          })
        }
      }

      function onStorage(event: StorageEvent) {
        if (event.key !== AUTH_SIGN_OUT_EVENT_KEY || !event.newValue) return
        const userId = event.newValue.split("|", 1)[0]
        if (userId) void signOutIfSameUser(userId)
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!session) {
          checkId += 1
          setState({ status: "signed-out" })
          return
        }

        const scheduledCheckId = ++checkId
        setState({ status: "checking" })
        window.setTimeout(() => {
          if (active && scheduledCheckId === checkId) {
            void verifyRole(scheduledCheckId)
          }
        }, 0)
      })
      window.addEventListener("storage", onStorage)

      const initialCheckId = ++checkId
      void verifyRole(initialCheckId)

      return () => {
        active = false
        checkId += 1
        window.removeEventListener("storage", onStorage)
        subscription.unsubscribe()
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to verify your account role."
      window.setTimeout(() => {
        if (active) setState({ status: "error", message })
      }, 0)
      return () => {
        active = false
        checkId += 1
      }
    }
  }, [])

  return state
}
