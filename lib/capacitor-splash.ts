"use client"

import { isCapacitorNative } from "@/lib/capacitor"

const SAFETY_HIDE_MS = 10_000

let hideRequested = false
let safetyTimer: number | null = null

function clearSafetyTimer() {
  if (safetyTimer == null) return
  window.clearTimeout(safetyTimer)
  safetyTimer = null
}

/** Keep the native splash up until the web app decides login vs plans. */
export function armCapacitorSplashSafetyHide() {
  if (typeof window === "undefined" || !isCapacitorNative()) return
  if (safetyTimer != null || hideRequested) return

  safetyTimer = window.setTimeout(() => {
    safetyTimer = null
    void hideCapacitorSplash()
  }, SAFETY_HIDE_MS)
}

/** Hide the Capacitor splash once (safe to call from multiple places). */
export async function hideCapacitorSplash() {
  if (typeof window === "undefined" || hideRequested) return
  if (!isCapacitorNative()) return

  hideRequested = true
  clearSafetyTimer()

  try {
    const { SplashScreen } = await import("@capacitor/splash-screen")
    await SplashScreen.hide({ fadeOutDuration: 280 })
  } catch {
    // Plugin missing / web preview — ignore.
  }
}
