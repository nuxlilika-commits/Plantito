export type SessionDeviceInfo = {
  device: string
  browser: string
  kind: "phone" | "tablet" | "desktop" | "unknown"
}

export function parseSessionUserAgent(
  userAgent: string | null | undefined,
): SessionDeviceInfo {
  if (!userAgent?.trim()) {
    return { device: "Unknown device", browser: "Unknown browser", kind: "unknown" }
  }

  const ua = userAgent
  const kind = detectKind(ua)
  const device = detectDevice(ua, kind)
  const browser = detectBrowser(ua)

  return { device, browser, kind }
}

function detectKind(ua: string): SessionDeviceInfo["kind"] {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    return "tablet"
  }
  if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile/i.test(ua)) {
    return "phone"
  }
  return "desktop"
}

function detectDevice(ua: string, kind: SessionDeviceInfo["kind"]) {
  if (/iPhone/i.test(ua)) return "iPhone"
  if (/iPad/i.test(ua)) return "iPad"
  if (/iPod/i.test(ua)) return "iPod"
  if (/Android/i.test(ua)) {
    return kind === "tablet" ? "Android tablet" : "Android phone"
  }
  if (/Windows Phone|IEMobile/i.test(ua)) return "Windows phone"
  if (/Macintosh|Mac OS X/i.test(ua)) return "Mac"
  if (/Windows NT/i.test(ua)) return "Windows PC"
  if (/CrOS/i.test(ua)) return "Chromebook"
  if (/Linux/i.test(ua)) return "Linux PC"
  if (kind === "phone") return "Phone"
  if (kind === "tablet") return "Tablet"
  return "Computer"
}

function detectBrowser(ua: string) {
  if (/Edg\//i.test(ua)) return "Edge"
  if (/OPR\/|Opera/i.test(ua)) return "Opera"
  if (/SamsungBrowser/i.test(ua)) return "Samsung Internet"
  if (/Firefox|FxiOS/i.test(ua)) return "Firefox"
  if (/CriOS/i.test(ua)) return "Chrome"
  if (/Chrome|Chromium/i.test(ua) && !/Edg\//i.test(ua)) return "Chrome"
  if (/Safari/i.test(ua) && !/Chrome|Chromium|CriOS/i.test(ua)) return "Safari"
  return "Browser"
}
