import type { ReactNode } from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"

type ProfileChromeHeaderProps = {
  title: string
  backHref: string
  backLabel: string
  right: ReactNode
}

/** Solid lime top bar used by My Profile / Edit Profile. */
export function ProfileChromeHeader({
  title,
  backHref,
  backLabel,
  right,
}: ProfileChromeHeaderProps) {
  return (
    <header className="bg-lime-400 text-slate-950">
      <div className="flex h-14 items-center gap-1 px-2">
        <Link
          href={backHref}
          aria-label={backLabel}
          className="inline-flex size-10 items-center justify-center rounded-full text-slate-950/85 transition-colors hover:bg-slate-950/10"
        >
          <ChevronRight className="size-5 rotate-180" aria-hidden />
        </Link>
        <h1 className="flex-1 text-center text-[17px] font-semibold tracking-tight">
          {title}
        </h1>
        <div className="flex size-10 items-center justify-center">{right}</div>
      </div>
    </header>
  )
}
