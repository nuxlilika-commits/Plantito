"use client"

type Listener = () => void

export type ResourceSnapshot<T> = {
  data: T | null
  error: string | null
  /** True only when there is no cached value yet and a load is in flight. */
  loading: boolean
}

type ResourceEntry<T> = {
  data: T | null
  error: string | null
  revision: number
  inflight: Promise<void> | null
  listeners: Set<Listener>
}

const entries = new Map<string, ResourceEntry<unknown>>()

function getEntry<T>(key: string): ResourceEntry<T> {
  let entry = entries.get(key) as ResourceEntry<T> | undefined
  if (!entry) {
    entry = {
      data: null,
      error: null,
      revision: 0,
      inflight: null,
      listeners: new Set(),
    }
    entries.set(key, entry as ResourceEntry<unknown>)
  }
  return entry
}

function emit<T>(entry: ResourceEntry<T>) {
  for (const listener of entry.listeners) listener()
}

/**
 * Shared stale-while-revalidate cache for member app data.
 * Keeps the last good value on screen while Realtime-triggered refreshes run.
 */
export function createMemberResource<T>(key: string, load: () => Promise<T>) {
  function getSnapshot(): ResourceSnapshot<T> {
    const entry = getEntry<T>(key)
    return {
      data: entry.data,
      error: entry.error,
      // No cached value yet: treat as loading whether a request has started
      // (avoids SSR "Could not load" vs client "Loading…" hydration mismatch).
      loading:
        entry.data === null &&
        (entry.inflight !== null || entry.error === null),
    }
  }

  function subscribe(listener: Listener) {
    const entry = getEntry<T>(key)
    entry.listeners.add(listener)
    return () => {
      entry.listeners.delete(listener)
    }
  }

  function refresh(options?: { force?: boolean }): Promise<void> {
    const entry = getEntry<T>(key)
    if (entry.inflight && !options?.force) return entry.inflight

    const revision = ++entry.revision
    const request = load()
      .then((data) => {
        if (entry.revision !== revision) return
        entry.data = data
        entry.error = null
        emit(entry)
      })
      .catch((error) => {
        if (entry.revision !== revision) return
        entry.error =
          error instanceof Error ? error.message : "Unable to load account data."
        // Keep stale data when a background refresh fails.
        if (entry.data === null) emit(entry)
        else emit(entry)
      })
      .finally(() => {
        if (entry.inflight === request) entry.inflight = null
        emit(entry)
      })

    entry.inflight = request
    emit(entry)
    return request
  }

  function clear() {
    const entry = getEntry<T>(key)
    entry.revision += 1
    entry.data = null
    entry.error = null
    entry.inflight = null
    emit(entry)
  }

  return { key, getSnapshot, subscribe, refresh, clear }
}

export function clearAllMemberResources() {
  for (const entry of entries.values()) {
    entry.revision += 1
    entry.data = null
    entry.error = null
    entry.inflight = null
    for (const listener of entry.listeners) listener()
  }
}
