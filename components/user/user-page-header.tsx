import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Headset } from "lucide-react"

import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { UserPlantButton } from "@/components/user/user-plant-button"
import { cn } from "cn"

/** Plain gray hairline used between header sections and lists. */
export function UserHairline({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("h-px w-full scale-y-50 bg-slate-600/40", className)}
    />
  )
}

type UserPageHeaderProps = {
  title?: string
  description?: string
  /** Right-side meta (balance chip, actions) aligned with the title block */
  trailing?: ReactNode
  /** Replaces the Service Center shortcut with a page-specific action. */
  rightAction?: ReactNode
  /** Replaces the Plantito brand in the top row (e.g. active watering timer). */
  brand?: ReactNode
  /** Show back control; defaults to /user/wallet when href omitted */
  backHref?: string
  backLabel?: string
  /** Render back as non-interactive (e.g. while watering). */
  backDisabled?: boolean
  /** Hide the leaf avatar next to the brand */
  hideAvatar?: boolean
  /** Hide the Service Center shortcut on its destination page */
  showServiceCenter?: boolean
  /** Sit flush on the page background — no card chrome or outer inset */
  flush?: boolean
  /** Draw a hairline under the header (useful above scrollable lists) */
  showBottomRule?: boolean
  className?: string
}

const backControlClass =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900/70 text-slate-300 ring-1 ring-slate-700/70 transition-colors"

export function UserPageHeader({
  title,
  description,
  trailing,
  rightAction,
  brand,
  backHref,
  backLabel = "Back",
  backDisabled = false,
  hideAvatar = false,
  showServiceCenter = true,
  flush = false,
  showBottomRule = false,
  className,
}: UserPageHeaderProps) {
  const showTitleBlock = Boolean(title || description || trailing)
  const titleContent =
    title || description ? (
      <div className="min-w-0 space-y-1">
        {title ? (
          <h1 className="text-[1.65rem] font-semibold leading-none tracking-tight text-slate-50">
            {title}
          </h1>
        ) : null}
        {description ? (
          <p className="max-w-[18rem] text-sm leading-snug text-slate-400">
            {description}
          </p>
        ) : null}
      </div>
    ) : null

  return (
    <header
      className={cn(
        "login-enter login-enter-brand relative overflow-hidden",
        flush
          ? null
          : "rounded-2xl bg-slate-800/60 shadow-[0_8px_20px_rgba(0,0,0,0.16)] ring-1 ring-slate-700/70",
        className
      )}
    >
      <div
        className={cn(
          "relative z-10 space-y-3.5 px-4 pb-4",
          flush ? "pt-4" : "pt-3.5"
        )}
      >
        <div className="flex items-center gap-3">
          {backHref && !backDisabled ? (
            <Link
              href={backHref}
              aria-label={backLabel}
              className={cn(
                backControlClass,
                "hover:bg-slate-700 hover:text-slate-50",
              )}
            >
              <ArrowLeft className="size-4" aria-hidden />
            </Link>
          ) : null}

          {!hideAvatar ? (
            <UserPlantButton size="md" className="shrink-0" />
          ) : null}

          <div className="min-w-0 flex-1">
            {brand ?? <PlantitoBrand size="md" />}
          </div>

          {rightAction !== undefined ? rightAction : showServiceCenter ? (
            <Link
              href="/user/service-center"
              aria-label="Service Center"
              title="Service Center"
              className={cn(
                backControlClass,
                "size-8 hover:bg-slate-700 hover:text-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/50",
              )}
            >
              <Headset className="size-4" aria-hidden />
            </Link>
          ) : null}
        </div>

        {showTitleBlock ? (
          <>
            <UserHairline />

            {trailing ? (
              <div
                className={cn(
                  "flex items-end gap-3",
                  title || description ? "justify-between" : "justify-center",
                )}
              >
                {titleContent}
                <div
                  className={cn(
                    "self-center",
                    title || description ? "shrink-0" : "w-full",
                  )}
                >
                  {trailing}
                </div>
              </div>
            ) : (
              titleContent
            )}
          </>
        ) : null}
      </div>

      {showBottomRule ? (
        <UserHairline className="relative z-10 px-4" />
      ) : null}
    </header>
  )
}
