type CapacitorBridge = {
  isNativePlatform?: () => boolean
}

type CapacitorWindow = Window & { Capacitor?: CapacitorBridge }

function getCapacitorBridge() {
  if (typeof window === "undefined") return undefined
  return (window as CapacitorWindow).Capacitor
}

/** True when running inside a Capacitor native shell (Android/iOS). */
export function isCapacitorNative(): boolean {
  return Boolean(getCapacitorBridge()?.isNativePlatform?.())
}

/**
 * Wait briefly for the native bridge when the remote WebView injects Capacitor
 * after first JS runs. Avoids silently skipping notification scheduling.
 */
export function whenCapacitorNative(timeoutMs = 2_500): Promise<boolean> {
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
