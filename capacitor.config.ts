import type { CapacitorConfig } from "@capacitor/cli"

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
  server: {
    url: serverUrl,
    cleartext: usesCleartext,
  },
  android: {
    allowMixedContent: usesCleartext,
  },
}

export default config
