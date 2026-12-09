"use client"

import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { getSafeUserRedirect } from "@/lib/supabase/redirect"

const REMEMBER_SESSION_KEY = "plantito-auth-remember"
const AUTH_STORAGE_KEY = "plantito-supabase-auth-token"
export const AUTH_SIGN_OUT_EVENT_KEY = "plantito-auth-sign-out-event"

type SupabaseWindow = Window & {
  __plantitoSupabaseBrowserClient?: SupabaseClient
  __plantitoSupabaseUserRequest?: ReturnType<SupabaseClient["auth"]["getUser"]>
}

let browserClient: SupabaseClient | null = null

const authStorage: Storage = {
  get length() {
    return this.getItem(AUTH_STORAGE_KEY) === null ? 0 : 1
  },
  clear() {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY)
  },
  getItem(key) {
    return window.localStorage.getItem(REMEMBER_SESSION_KEY) === "false"
      ? window.sessionStorage.getItem(key)
      : window.localStorage.getItem(key)
  },
  key(index) {
    return index === 0 && this.getItem(AUTH_STORAGE_KEY) !== null
      ? AUTH_STORAGE_KEY
      : null
  },
  removeItem(key) {
    window.localStorage.removeItem(key)
    window.sessionStorage.removeItem(key)
  },
  setItem(key, value) {
    const remember = window.localStorage.getItem(REMEMBER_SESSION_KEY) !== "false"
    const target = remember ? window.localStorage : window.sessionStorage
    const other = remember ? window.sessionStorage : window.localStorage
    target.setItem(key, value)
    other.removeItem(key)
  },
}

export function setRememberSession(remember: boolean) {
  window.localStorage.setItem(REMEMBER_SESSION_KEY, String(remember))
}

export function getSupabaseBrowserClient() {
  const browserWindow =
    typeof window === "undefined" ? null : (window as SupabaseWindow)
  if (browserWindow?.__plantitoSupabaseBrowserClient) {
    return browserWindow.__plantitoSupabaseBrowserClient
  }
  if (browserClient) return browserClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the app environment.",
    )
  }

  browserClient = createClient(url, key, {
    auth: {
      storageKey: AUTH_STORAGE_KEY,
      storage: authStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })

  if (browserWindow) {
    browserWindow.__plantitoSupabaseBrowserClient = browserClient
  }

  return browserClient
}

export async function signInWithGoogle(
  next: string | null,
  rememberSession: boolean,
) {
  setRememberSession(rememberSession)

  const callbackUrl = new URL("/user/auth/callback", window.location.origin)
  callbackUrl.searchParams.set("next", getSafeUserRedirect(next))

  const { error } = await getSupabaseBrowserClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl.toString() },
  })
  if (error) throw error
}

export function getSupabaseUser() {
  const supabase = getSupabaseBrowserClient()
  const browserWindow =
    typeof window === "undefined" ? null : (window as SupabaseWindow)
  if (!browserWindow) return supabase.auth.getUser()

  const existingRequest = browserWindow.__plantitoSupabaseUserRequest
  if (existingRequest) return existingRequest

  const request = supabase.auth.getUser()
  browserWindow.__plantitoSupabaseUserRequest = request
  const clearRequest = () => {
    if (browserWindow.__plantitoSupabaseUserRequest === request) {
      delete browserWindow.__plantitoSupabaseUserRequest
    }
  }
  void request.then(clearRequest, clearRequest)
  return request
}

export async function signOutCurrentBrowserAccount() {
  const supabase = getSupabaseBrowserClient()
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()
  if (sessionError) throw sessionError

  const { error: signOutError } = await supabase.auth.signOut({
    scope: "local",
  })
  if (signOutError) throw signOutError

  if (session) {
    window.localStorage.setItem(
      AUTH_SIGN_OUT_EVENT_KEY,
      `${session.user.id}|${Date.now()}|${Math.random()}`,
    )
  }
}
