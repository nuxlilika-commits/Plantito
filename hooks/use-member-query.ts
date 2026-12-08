"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { APP_DATA_UPDATED_EVENT } from "@/lib/supabase/data"

type MemberQueryResult<T> = {
  data: T | null
  error: string | null
  refresh: (options?: { sync?: boolean }) => Promise<void>
}

export function useMemberQuery<T>(
  load: () => Promise<T>,
  enabled = true,
): MemberQueryResult<T> {
  const [result, setResult] = useState<{ data: T | null; error: string | null }>({
    data: null,
    error: null,
  })
  const refreshImplRef = useRef<
    ((options?: { sync?: boolean }) => Promise<void>) | null
  >(null)

  useEffect(() => {
    if (!enabled) {
      refreshImplRef.current = null
      return
    }
    let revision = 0
    let accountId: string | null = null
    let scheduled: number | undefined

    function refresh(options?: { sync?: boolean }): Promise<void> {
      if (!accountId) return Promise.resolve()
      const request = ++revision
      return load()
        .then((data) => {
          if (revision !== request) return
          const apply = () => setResult({ data, error: null })
          if (options?.sync) flushSync(apply)
          else apply()
        })
        .catch((error) => {
          if (revision !== request) return
          const message =
            error instanceof Error
              ? error.message
              : "Unable to load account data."
          const apply = () => setResult({ data: null, error: message })
          if (options?.sync) flushSync(apply)
          else apply()
        })
    }

    refreshImplRef.current = refresh

    let client
    try {
      client = getSupabaseBrowserClient()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to connect to Supabase."
      const timer = window.setTimeout(
        () => setResult({ data: null, error: message }),
        0,
      )
      return () => window.clearTimeout(timer)
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      const nextId = session?.user.id ?? null
      if (nextId === accountId && nextId !== null) return
      accountId = nextId
      revision++
      setResult({ data: null, error: null })
      window.clearTimeout(scheduled)
      // Supabase queries must start after the auth callback releases its lock.
      scheduled = window.setTimeout(() => {
        void refresh()
      }, 0)
    })
    const onDataUpdated = () => {
      void refresh()
    }
    window.addEventListener(APP_DATA_UPDATED_EVENT, onDataUpdated)
    window.addEventListener("focus", onDataUpdated)
    return () => {
      revision++
      window.clearTimeout(scheduled)
      subscription.unsubscribe()
      window.removeEventListener(APP_DATA_UPDATED_EVENT, onDataUpdated)
      window.removeEventListener("focus", onDataUpdated)
      refreshImplRef.current = null
    }
  }, [enabled, load])

  const refresh = useCallback((options?: { sync?: boolean }) => {
    return refreshImplRef.current?.(options) ?? Promise.resolve()
  }, [])

  return { data: result.data, error: result.error, refresh }
}
