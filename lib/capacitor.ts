type CapacitorBridge = {
  isNativePlatform?: () => boolean
}

/** True when running inside a Capacitor native shell (Android/iOS). */
export function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false
  const capacitor = (window as Window & { Capacitor?: CapacitorBridge }).Capacitor
  return Boolean(capacitor?.isNativePlatform?.())
}

/** Public APK URL for the marketing site. Override with NEXT_PUBLIC_APK_URL. */
export function getApkDownloadUrl(): string {
  return process.env.NEXT_PUBLIC_APK_URL?.trim() || "/downloads/plantito.apk"
}
