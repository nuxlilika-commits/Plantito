import type { CSSProperties, ReactNode } from "react"
import Image from "next/image"

import { cn } from "cn"

type UserAuthFrameProps = {
  title: string
  subtitle: string
  headerSrc: string
  headerAlt?: string
  headerObjectPosition?: CSSProperties["objectPosition"]
  children: ReactNode
  footer: ReactNode
  alert?: ReactNode
}

/** Light curved-header chrome for member login / register. */
export function UserAuthFrame({
  title,
  subtitle,
  headerSrc,
  headerAlt = "",
  headerObjectPosition = "center 40%",
  children,
  footer,
  alert,
}: UserAuthFrameProps) {
  return (
    <main className="relative flex min-h-full flex-col bg-white text-[#1a1a1a]">
      {alert}

      <div className="login-enter login-enter-brand relative h-[11.5rem] shrink-0 overflow-hidden sm:h-[12.5rem]">
        <Image
          src={headerSrc}
          alt={headerAlt}
          fill
          loading="eager"
          unoptimized
          sizes="430px"
          className="object-cover"
          style={{ objectPosition: headerObjectPosition }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-black/10 to-black/35"
        />
        <div
          aria-hidden
          className="absolute -bottom-10 left-1/2 h-20 w-[140%] -translate-x-1/2 rounded-[100%] bg-white"
        />
      </div>

      <div className="login-compose relative z-10 mx-auto flex w-full max-w-[22rem] flex-1 flex-col px-5 pb-8 pt-1">
        <header className="login-enter login-enter-brand mb-5 text-center">
          <h1 className="text-[1.75rem] font-bold tracking-tight text-[#82A767]">
            {title}
          </h1>
          <p className="mt-1 text-sm text-[#1c1c1c]">{subtitle}</p>
        </header>

        <div className="login-enter login-enter-form user-auth-form flex flex-1 flex-col">
          {children}
        </div>

        <footer className="login-enter login-enter-footer mt-6 text-center text-sm text-[#5f6368]">
          {footer}
        </footer>
      </div>
    </main>
  )
}

export const userAuthFieldClassName = cn(
  "h-12 rounded-2xl border border-[#e5e7eb] bg-white pl-11 pr-3.5 text-[15px] text-[#1a1a1a] shadow-none",
  "placeholder:text-[#9aa0a6]",
  "focus-visible:border-[#82A767] focus-visible:ring-2 focus-visible:ring-[#82A767]/35",
  "aria-invalid:border-rose-400 aria-invalid:ring-2 aria-invalid:ring-rose-400/40",
)

export const userAuthIconWrapClassName =
  "pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#9aa0a6]"

export const userAuthLabelClassName = "sr-only"

export const userAuthErrorClassName = "text-xs font-medium text-rose-600"

export const userAuthSubmitClassName = cn(
  "login-submit h-12 w-full rounded-full bg-[#82A767] text-[15px] font-semibold text-white",
  "transition-[background-color,transform] hover:bg-[#73965c]",
  "focus-visible:ring-[#82A767]/40 active:scale-[0.98]",
)

export const userAuthLinkClassName =
  "font-semibold text-[#82A767] transition-colors hover:text-[#6f9158]"
