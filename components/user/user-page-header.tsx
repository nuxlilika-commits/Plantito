import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { UserHeaderLeading } from "@/components/user/user-header-leading"
import { UserHeaderNotifications } from "@/components/user/user-header-notifications"
import { UserHeaderTitleBlock } from "@/components/user/user-header-title-block"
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
  /** Replaces the member identity in the top row (e.g. active watering timer). */
  brand?: ReactNode
  /** Show back control; defaults to /user/wallet when href omitted */
  backHref?: string
  backLabel?: string
  /** Render back as non-interactive (e.g. while watering). */
  backDisabled?: boolean
  /** Hide the leaf plant shortcut next to the identity */
  hideAvatar?: boolean
  /**
   * Notifications bell. Omit for auto (shown on mobile-nav tab pages).
   * Pass `false` to hide on stack pages that still use this header.
   */
  showServiceCenter?: boolean
  /** Sit flush on the page background — no card chrome or outer inset */
  flush?: boolean
  /** Keep a flush header transparent; defaults to true. */
  transparent?: boolean
  /** Draw a hairline under the header; defaults to true for flush headers. */
  showBottomRule?: boolean
  className?: string
}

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
  showServiceCenter,
  flush = false,
  transparent = true,
  showBottomRule,
  className,
}: UserPageHeaderProps) {
  const onLime = flush && !transparent
  const shouldShowBottomRule = showBottomRule ?? flush

  return (
    <header
      className={cn(
        "relative overflow-hidden",
        flush
          ? onLime
            ? "bg-lime-400 text-slate-950"
            : "text-slate-100"
          : "rounded-2xl bg-slate-800/60 shadow-[0_8px_20px_rgba(0,0,0,0.16)] ring-1 ring-slate-700/70",
        className,
      )}
    >
      <div
        className={cn(
          "relative z-10",
          flush ? "px-3 py-2" : "space-y-3.5 px-4 pt-3.5 pb-4",
        )}
      >
        <div className={cn("flex items-center", flush ? "h-10 gap-2" : "gap-3")}>
          {backHref && !backDisabled ? (
            <Link
              href={backHref}
              aria-label={backLabel}
              className={cn(
                "inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors",
                onLime
                  ? "text-slate-950/85 hover:bg-slate-950/10"
                  : "bg-slate-900/70 text-slate-300 ring-1 ring-slate-700/70 hover:bg-slate-700 hover:text-slate-50",
              )}
            >
              <ArrowLeft className="size-4" aria-hidden />
            </Link>
          ) : null}

          {!hideAvatar ? (
            <UserPlantButton size="md" className="shrink-0" />
          ) : null}

          <div className="min-w-0 flex-1">
            <UserHeaderLeading
              title={title}
              brand={brand}
              compact={flush}
              onLime={onLime}
            />
          </div>

          {rightAction !== undefined ? (
            rightAction
          ) : (
            <UserHeaderNotifications
              force={showServiceCenter}
              compact={flush}
              onLime={onLime}
            />
          )}
        </div>

        <UserHeaderTitleBlock
          title={title}
          description={description}
          trailing={trailing}
          onLime={onLime}
        />
      </div>

      {shouldShowBottomRule ? (
        <UserHairline
          className={cn(
            "relative z-10 px-4",
            onLime ? "bg-slate-950/15" : undefined,
          )}
        />
      ) : null}
    </header>
  )
}
