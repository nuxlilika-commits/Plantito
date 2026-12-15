import type { LandingSocialAccount } from "@/lib/landing-social"
import { getLandingSocialAccounts } from "@/lib/landing-social"
import { cn } from "cn"

/** Official Simple Icons brand marks (viewBox 0 0 24 24). */
const SOCIAL_ICONS: Record<
  LandingSocialAccount["id"],
  { path: string; bg: string; color: string }
> = {
  facebook: {
    path: "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z",
    bg: "bg-[#1877F2] hover:bg-[#166FE5]",
    color: "text-white",
  },
  instagram: {
    path: "M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.415 2.227-.21.562-.479.96-.896 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.645.07-4.85.07-3.204 0-3.585-.015-4.85-.074-1.17-.061-1.804-.256-2.226-.415-.562-.21-.96-.479-1.382-.896-.419-.419-.68-.824-.896-1.38-.165-.42-.359-1.065-.414-2.235-.057-1.274-.07-1.645-.07-4.85s.015-3.585.074-4.85c.061-1.17.256-1.804.415-2.226.21-.562.479-.96.896-1.382.419-.419.824-.68 1.38-.896.42-.165 1.065-.359 2.235-.414 1.274-.057 1.645-.07 4.85-.07zm0 3.648a6.192 6.192 0 1 0 0 12.384 6.192 6.192 0 0 0 0-12.384zM12 16c-2.211 0-4-1.791-4-4s1.789-4 4-4 4 1.791 4 4-1.789 4-4 4zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z",
    bg: "bg-[linear-gradient(45deg,#f09433_0%,#e6683c_25%,#dc2743_50%,#cc2366_75%,#bc1888_100%)] hover:brightness-110",
    color: "text-white",
  },
  tiktok: {
    path: "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.8-1.6.5-.71.75-1.55.73-2.39.03-5.52-.01-11.02.02-16.54z",
    bg: "bg-black hover:bg-neutral-900",
    color: "text-white",
  },
  telegram: {
    path: "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z",
    bg: "bg-[#26A5E4] hover:bg-[#1E96D1]",
    color: "text-white",
  },
  youtube: {
    path: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
    bg: "bg-[#FF0000] hover:bg-[#E60000]",
    color: "text-white",
  },
}

function SocialIcon({
  id,
  className,
}: {
  id: LandingSocialAccount["id"]
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("size-[1.15rem]", className)}
      fill="currentColor"
    >
      <path d={SOCIAL_ICONS[id].path} />
    </svg>
  )
}

function SocialAccountList({
  layout,
  className,
}: {
  layout: "stack" | "row"
  className?: string
}) {
  const accounts = getLandingSocialAccounts()
  if (accounts.length === 0) return null

  return (
    <ul
      className={cn(
        layout === "stack" ? "flex flex-col gap-2" : "flex flex-wrap gap-2",
        className,
      )}
    >
      {accounts.map((account) => {
        const brand = SOCIAL_ICONS[account.id]
        return (
          <li key={account.id}>
            <a
              href={account.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={account.label}
              title={account.label}
              className={cn(
                "inline-flex size-10 items-center justify-center shadow-[0_10px_24px_rgba(15,23,42,0.18)] transition-[filter,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400",
                brand.bg,
                brand.color,
              )}
            >
              <SocialIcon id={account.id} />
            </a>
          </li>
        )
      })}
    </ul>
  )
}

/** Desktop: fixed right-side stack. Hidden on mobile (footer hosts them). */
export function LandingSocialFloat({
  className,
}: {
  className?: string
}) {
  const accounts = getLandingSocialAccounts()
  if (accounts.length === 0) return null

  return (
    <aside
      aria-label="Social accounts"
      className={cn(
        "pointer-events-none fixed top-1/2 right-3 z-[35] hidden -translate-y-1/2 sm:flex",
        className,
      )}
    >
      <div className="pointer-events-auto">
        <SocialAccountList layout="stack" />
      </div>
    </aside>
  )
}

/** Footer social row — mobile only (desktop keeps the side float). */
export function LandingSocialFooter({
  className,
}: {
  className?: string
}) {
  const accounts = getLandingSocialAccounts()
  if (accounts.length === 0) return null

  return (
    <nav aria-label="Social accounts" className={cn("sm:hidden", className)}>
      <p className="mb-2.5 text-[11px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
        Follow Plantito
      </p>
      <SocialAccountList layout="row" />
    </nav>
  )
}
