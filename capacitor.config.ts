import type { CapacitorConfig } from "@capacitor/cli"

const serverBase = (
  process.env.CAPACITOR_SERVER_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://plantito-beta.vercel.app"
).trim()

const serverUrl = new URL(serverBase)
serverUrl.pathname = "/user"
serverUrl.search = ""
serverUrl.hash = ""

const usesCleartext = serverUrl.protocol === "http:"

const config: CapacitorConfig = {
  appId: "com.plantito.app",
  appName: "Plantito",
  webDir: "mobile/www",
  server: {
    url: serverUrl.toString(),
    cleartext: usesCleartext,
  },
  android: {
    allowMixedContent: usesCleartext,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      launchShowDuration: 0,
      backgroundColor: "#1c2418",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    LocalNotifications: {
      smallIcon: "ic_stat_plantito",
      iconColor: "#3f5f34",
    },
  },
}

export default config
