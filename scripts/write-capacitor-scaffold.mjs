import fs from "node:fs"

fs.mkdirSync("mobile/www", { recursive: true })

fs.writeFileSync(
  "capacitor.config.ts",
  `import type { CapacitorConfig } from "@capacitor/cli"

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
`,
)

fs.writeFileSync(
  "mobile/www/index.html",
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>Plantito</title>
  </head>
  <body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#1c2418;color:#f4f1ea;font-family:system-ui,sans-serif">
    <p>Loading Plantito…</p>
  </body>
</html>
`,
)

console.log("scaffold written")
