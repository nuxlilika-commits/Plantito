"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { APP_DATA_UPDATED_EVENT } from "@/lib/supabase/data"
import {
  clearAllMemberResources,
  type createMemberResource,
  type ResourceSnapshot,
} from "@/lib/member-resource-cache"

type Resource<T> = ReturnType<typeof createMemberResource<T>>

/**
 * Subscribe to a shared member resource with stale-while-revalidate behavior.
 * Realtime / focus updates refresh in the background without blanking the UI.
 */
export function useSharedResource<T>(
  resource: Resource<T>,
  enabled = true,
): ResourceSnapshot<T> & {
  refresh: (options?: { force?: boolean }) => Promise<void>
} {
  const [snapshot, setSnapshot] = useState<ResourceSnapshot<T>>(() =>
    resource.getSnapshot(),
  )
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  useEffect(() => {
    if (!enabled) {
      setSnapshot({ data: null, error: null, loading: false })
      return
    }

    let accountId: string | null = null
    let scheduled: number | undefined

    const sync = () => setSnapshot(resource.getSnapshot())
    const unsubscribe = resource.subscribe(sync)
    sync()

    let client
    try {
      client = getSupabaseBrowserClient()
    } catch (error) {
      setSnapshot({
        data: null,
        error:
          error instanceof Error
            ? error.message
            : "Unable to connect to Supabase.",
        loading: false,
      })
      return () => unsubscribe()
    }

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      const nextId = session?.user.id ?? null
      if (nextId === accountId && nextId !== null) return

      const previousId = accountId
      accountId = nextId
      window.clearTimeout(scheduled)

      if (!nextId) {
        clearAllMemberResources()
        sync()
        return
      }

      if (previousId && previousId !== nextId) {
        clearAllMemberResources()
      }

      scheduled = window.setTimeout(() => {
        if (!enabledRef.current) return
        void resource.refresh()
      }, 0)
    })

    const onDataUpdated = () => {
      if (!enabledRef.current || !accountId) return
      void resource.refresh()
    }

    window.addEventListener(APP_DATA_UPDATED_EVENT, onDataUpdated)

    return () => {
      window.clearTimeout(scheduled)
      subscription.unsubscribe()
      window.removeEventListener(APP_DATA_UPDATED_EVENT, onDataUpdated)
      unsubscribe()
    }
  }, [enabled, resource])

  const refresh = useCallback(
    (options?: { force?: boolean }) => {
      if (!enabledRef.current) return Promise.resolve()
      return resource.refresh(options)
    },
    [resource],
  )

  return { ...snapshot, refresh }
}
