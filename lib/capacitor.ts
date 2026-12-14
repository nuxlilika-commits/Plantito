type CapacitorBridge = {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
  isPluginAvailable?: (name: string) => boolean
}

type CapacitorWindow = Window & {
  Capacitor?: CapacitorBridge
  androidBridge?: unknown
  webkit?: { messageHandlers?: { bridge?: unknown } }
}

function getCapacitorWindow(): CapacitorWindow | undefined {
  if (typeof window === "undefined") return undefined
  return window as CapacitorWindow
}

function getCapacitorBridge() {
  return getCapacitorWindow()?.Capacitor
}

/** True when running inside a Capacitor native shell (Android/iOS). */
export function isCapacitorNative(): boolean {
  const win = getCapacitorWindow()
  if (!win) return false
  if (win.Capacitor?.isNativePlatform?.()) return true
  // Remote WebView can expose the bridge before Capacitor JS finishes merging.
  if (win.androidBridge) return true
  if (win.webkit?.messageHandlers?.bridge) return true
  const platform = win.Capacitor?.getPlatform?.()
  return platform === "android" || platform === "ios"
}

/**
 * Wait briefly for the native bridge when the remote WebView injects Capacitor
 * after first JS runs. Avoids silently skipping notification scheduling.
 */
export function whenCapacitorNative(timeoutMs = 5_000): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false)
  if (isCapacitorNative()) return Promise.resolve(true)

  return new Promise((resolve) => {
    const started = Date.now()
    const timer = window.setInterval(() => {
      if (isCapacitorNative()) {
        window.clearInterval(timer)
        resolve(true)
        return
      }
      if (Date.now() - started >= timeoutMs) {
        window.clearInterval(timer)
        resolve(false)
      }
    }, 50)
  })
}

/** Public APK URL for the marketing site. Override with NEXT_PUBLIC_APK_URL. */
export function getApkDownloadUrl(): string {
  return process.env.NEXT_PUBLIC_APK_URL?.trim() || "/downloads/plantito.apk"
}
