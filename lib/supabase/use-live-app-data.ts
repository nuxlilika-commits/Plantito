"use client"

import { useEffect } from "react"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { APP_DATA_UPDATED_EVENT } from "@/lib/supabase/data"

const APP_DATA_CHANNEL_NAME = "plantito-app-data"

export function useLiveAppData(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return

    function notify() {
      window.dispatchEvent(new Event(APP_DATA_UPDATED_EVENT))
    }

    let broadcastChannel: BroadcastChannel | null = null
    if ("BroadcastChannel" in window) {
      broadcastChannel = new BroadcastChannel(APP_DATA_CHANNEL_NAME)
      broadcastChannel.addEventListener("message", notify)
    }

    let channel: ReturnType<
      ReturnType<typeof getSupabaseBrowserClient>["channel"]
    > | null = null
    try {
      const supabase = getSupabaseBrowserClient()
      channel = supabase
        .channel("plantito-live-app-data")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "plant_species" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "investment_packages" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "growth_offers" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "plant_progress" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "plant_purchases" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "profiles" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "wallets" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "payment_methods" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "deposit_requests" },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "withdrawal_requests" },
          notify,
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "withdrawal_schedule_settings",
          },
          notify,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_achievements" },
          notify,
        )
      channel.subscribe()
    } catch {
      // BroadcastChannel remains active when Supabase configuration is unavailable.
    }

    return () => {
      broadcastChannel?.close()
      if (channel) {
        void getSupabaseBrowserClient().removeChannel(channel)
      }
    }
  }, [enabled])
}
