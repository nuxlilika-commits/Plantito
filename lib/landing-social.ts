export type LandingSocialAccount = {
  id: "facebook" | "instagram" | "tiktok" | "telegram" | "youtube"
  label: string
  /** Public profile / page URL. Leave blank to hide that button. */
  href: string
}

/**
 * Landing-page social accounts.
 * Prefer NEXT_PUBLIC_SOCIAL_* env vars; otherwise edit the fallbacks below.
 */
export function getLandingSocialAccounts(): LandingSocialAccount[] {
  const accounts: LandingSocialAccount[] = [
    {
      id: "facebook",
      label: "Facebook",
      href:
        process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK?.trim() ||
        "https://www.facebook.com/",
    },
    {
      id: "instagram",
      label: "Instagram",
      href:
        process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM?.trim() ||
        "https://www.instagram.com/",
    },
    {
      id: "tiktok",
      label: "TikTok",
      href:
        process.env.NEXT_PUBLIC_SOCIAL_TIKTOK?.trim() ||
        "https://www.tiktok.com/",
    },
    {
      id: "telegram",
      label: "Telegram",
      href:
        process.env.NEXT_PUBLIC_SOCIAL_TELEGRAM?.trim() ||
        "https://t.me/",
    },
    {
      id: "youtube",
      label: "YouTube",
      href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE?.trim() || "",
    },
  ]

  return accounts.filter((account) => account.href.length > 0)
}
