"use client"

import Link from "next/link"

import { MemberAvatar } from "@/components/user/member-avatar"
import { useWalletState } from "@/hooks/use-wallet-state"

const avatarClassName =
  "size-10 ring-2 ring-white shadow-[0_1px_3px_rgba(16,23,15,0.28)]"

/** Profile avatar for solid lime member tab headers. */
export function MemberHeaderAvatar({
  srOnlyLabel,
}: {
  srOnlyLabel?: string
}) {
  const { wallet } = useWalletState()

  return (
    <>
      <Link
        href="/user/profile"
        aria-label="Open profile"
        className="inline-flex shrink-0 transition-opacity hover:opacity-90"
      >
        <MemberAvatar
          name={wallet?.memberName?.trim() || "Member"}
          src={wallet?.avatarUrl}
          fallback="icon"
          className={avatarClassName}
        />
      </Link>
      {srOnlyLabel ? <span className="sr-only">{srOnlyLabel}</span> : null}
    </>
  )
}
