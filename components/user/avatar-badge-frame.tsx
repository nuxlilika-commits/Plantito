import type { ReactNode } from "react"

import type { AchievementBadgeId } from "@/lib/mock/achievements"
import { cn } from "cn"

import "./avatar-badge-frame.css"

type AvatarBadgeFrameProps = {
  badgeId: AchievementBadgeId | null
  children: ReactNode
  className?: string
  /** Outer frame size in rem-friendly Tailwind classes (e.g. size-24). */
  sizeClassName?: string
}

/** One SVG file per achievement frame under /public/frames. */
export const FRAME_SVG_SRC: Record<AchievementBadgeId, string> = {
  sprout: "/frames/sprout.svg",
  leaf: "/frames/leaf.svg",
  bloom: "/frames/bloom.svg",
  canopy: "/frames/canopy.svg",
  ancient: "/frames/ancient.svg",
}

export function AvatarBadgeFrame({
  badgeId,
  children,
  className,
  sizeClassName = "size-[5.5rem]",
}: AvatarBadgeFrameProps) {
  return (
    <div
      className={cn(
        "avatar-badge-frame",
        badgeId && `avatar-badge-frame--${badgeId}`,
        sizeClassName,
        className,
      )}
    >
      {badgeId ? (
        // eslint-disable-next-line @next/next/no-img-element -- decorative frame asset; SVG animations live inside the file
        <img
          src={FRAME_SVG_SRC[badgeId]}
          alt=""
          aria-hidden
          draggable={false}
          className="avatar-badge-frame__svg"
        />
      ) : null}
      <div className="relative z-[1] flex size-[72%] items-center justify-center">
        {children}
      </div>
    </div>
  )
}
