"use client"

import { useEffect } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { APP_DATA_UPDATED_EVENT } from "@/lib/supabase/data"

const APP_DATA_CHANNEL_NAME = "plantito-app-data"
const LIVE_CHANNEL_NAME = "plantito-live-app-data"
const REFRESH_DEBOUNCE_MS = 180

const LIVE_TABLES = [
  "plant_species",
  "investment_packages",
  "growth_offers",
  "plant_progress",
  "plant_purchases",
  "profiles",
  "wallet_accounts",
  "wallet_transactions",
  "payment_methods",
  "deposit_requests",
  "withdrawal_requests",
  "withdrawal_schedule_settings",
  "user_payout_methods",
  "referral_commissions",
  "landing_page_drafts",
  "landing_page_published",
] as const

export function useLiveAppData(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return

    let debounceTimer: number | undefined

    function notify() {
      window.clearTimeout(debounceTimer)
      debounceTimer = window.setTimeout(() => {
        window.dispatchEvent(new Event(APP_DATA_UPDATED_EVENT))
      }, REFRESH_DEBOUNCE_MS)
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") notify()
    }

    let broadcastChannel: BroadcastChannel | null = null
    if ("BroadcastChannel" in window) {
      broadcastChannel = new BroadcastChannel(APP_DATA_CHANNEL_NAME)
      broadcastChannel.addEventListener("message", notify)
    }

    window.addEventListener("focus", notify)
    document.addEventListener("visibilitychange", onVisibilityChange)

    let channel: ReturnType<
      ReturnType<typeof getSupabaseBrowserClient>["channel"]
    > | null = null
    try {
      const supabase = getSupabaseBrowserClient()
      let live = supabase.channel(LIVE_CHANNEL_NAME)
      for (const table of LIVE_TABLES) {
        live = live.on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          notify,
        )
      }
      channel = live
      channel.subscribe()
    } catch {
      // BroadcastChannel / focus / visibility remain as fallbacks.
    }

    return () => {
      window.clearTimeout(debounceTimer)
      broadcastChannel?.close()
      window.removeEventListener("focus", notify)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      if (channel) {
        void getSupabaseBrowserClient().removeChannel(channel)
      }
    }
  }, [enabled])
}
