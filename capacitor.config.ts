import type { CapacitorConfig } from "@capacitor/cli"

/**
 * Plantito Capacitor shell
 *
 * Mode: WebView loads the hosted Next.js app (Vercel), not a static export.
 *
 * Production (default): https://plantito-beta.vercel.app
 * Override with CAPACITOR_SERVER_URL or NEXT_PUBLIC_APP_URL when needed.
 *
 * Local device against `next dev` (LAN):
 * - CAPACITOR_SERVER_URL=http://192.168.x.x:3000
 * - cleartext is enabled automatically for http://
 *
 * Android cleartext / network security:
 * - https production: no extra allowlist needed
 * - http LAN debug: Capacitor sets cleartext; also allow your LAN IP in
 *   Android Studio network security if the WebView still blocks the request
 * - After URL changes: `npm run cap:sync`
 *
 * APK output: Android Studio → Build → Build APK(s)
 * Then copy to public/downloads/plantito.apk (or set NEXT_PUBLIC_APK_URL)
 */
const serverUrl = (
  process.env.CAPACITOR_SERVER_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://plantito-beta.vercel.app"
).trim()

const usesCleartext = serverUrl.startsWith("http://")

const config: CapacitorConfig = {
  appId: "com.plantito.app",
  appName: "Plantito",
  webDir: "mobile/www",
  server: serverUrl
    ? {
        url: serverUrl,
        cleartext: usesCleartext,
      }
    : undefined,
  android: {
    allowMixedContent: usesCleartext,
  },
}

export default config
