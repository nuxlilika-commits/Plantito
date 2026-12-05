import Image from "next/image"

import { cn } from "cn"

/** Package photo when uploaded; otherwise a generic watering SVG. */
export function PackageToolIcon({
  imageSrc,
  className,
}: {
  /** Admin-uploaded package photo (data URL or path). */
  imageSrc?: string | null
  className?: string
}) {
  return (
    <span
      className={cn(
        "relative block size-10 shrink-0 overflow-hidden rounded-[10px] bg-slate-900 ring-1 ring-slate-700/50",
        className,
      )}
      aria-hidden
    >
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt=""
          fill
          unoptimized
          sizes="160px"
          className="object-contain p-[12%]"
        />
      ) : (
        <svg viewBox="0 0 40 40" className="size-full">
          <defs>
            <linearGradient id="pkg-fallback-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="pkg-fallback-water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a5f3fc" />
              <stop offset="55%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#0891b2" />
            </linearGradient>
            <linearGradient id="pkg-fallback-metal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="45%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          <rect width="40" height="40" fill="url(#pkg-fallback-bg)" />
          <path
            d="M11 18h14.5l1.1 10.8c.1.8-.5 1.4-1.2 1.4H12.1c-.8 0-1.3-.6-1.2-1.4L12.1 18Z"
            fill="#10b981"
          />
          <path d="M13.8 13.5h9v4.2h-9z" fill="#059669" />
          <path
            d="M25.2 16c4 .2 7 2.3 8 5.2"
            fill="none"
            stroke="url(#pkg-fallback-metal)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="33.2" cy="21.8" r="2.3" fill="url(#pkg-fallback-metal)" />
          <path
            d="M30.2 25.2v3M33.2 24.6v3.6M36.1 25.2v3"
            stroke="url(#pkg-fallback-water)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      )}
    </span>
  )
}
