"use client"

import { useEffect, useState } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { APP_DATA_UPDATED_EVENT } from "@/lib/supabase/data"

export function useMemberQuery<T>(load: () => Promise<T>, enabled = true) {
  const [result, setResult] = useState<{ data: T | null; error: string | null }>({ data: null, error: null })

  useEffect(() => {
    if (!enabled) return
    let revision = 0
    let accountId: string | null = null
    let scheduled: number | undefined

    function refresh() {
      if (!accountId) return
      const request = ++revision
      void load().then(data => {
        if (revision === request) setResult({ data, error: null })
      }).catch(error => {
        if (revision === request) setResult({ data: null, error: error instanceof Error ? error.message : "Unable to load account data." })
      })
    }

    let client
    try {
      client = getSupabaseBrowserClient()
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to connect to Supabase."
      const timer = window.setTimeout(() => setResult({ data: null, error: message }), 0)
      return () => window.clearTimeout(timer)
    }
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const nextId = session?.user.id ?? null
      if (nextId === accountId && nextId !== null) return
      accountId = nextId
      revision++
      setResult({ data: null, error: null })
      window.clearTimeout(scheduled)
      // Supabase queries must start after the auth callback releases its lock.
      scheduled = window.setTimeout(refresh, 0)
    })
    window.addEventListener(APP_DATA_UPDATED_EVENT, refresh)
    window.addEventListener("focus", refresh)
    return () => {
      revision++
      window.clearTimeout(scheduled)
      subscription.unsubscribe()
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refresh)
      window.removeEventListener("focus", refresh)
    }
  }, [enabled, load])
  return result
}
