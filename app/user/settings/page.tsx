"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Power } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { UserSessionManager } from "@/components/user/user-session-manager"
import { signOutCurrentBrowserAccount } from "@/lib/supabase/client"

export default function UserSettingsPage() {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)

  async function onSignOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      await signOutCurrentBrowserAccount()
      router.replace("/user/auth/login")
      router.refresh()
    } catch (error) {
      toast.error("Unable to sign out", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <UserPageFrame
      gap="lg"
      header={
        <UserPageHeader
          flush
          showBottomRule
          backHref="/user/profile"
          title="Settings"
        />
      }
    >
      <UserSessionManager />
      <section
        aria-labelledby="session-settings-title"
        className="space-y-4 border-t border-slate-800 pt-5"
      >
        <div>
          <h2
            id="session-settings-title"
            className="text-sm font-semibold text-slate-100"
          >
            Account access
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Signing out ends this session on this device.
          </p>
        </div>
        <Button
          type="button"
          disabled={signingOut}
          onClick={onSignOut}
          className="h-10 w-full border border-rose-300/20 bg-rose-400/10 font-medium text-rose-100 hover:bg-rose-400/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Power className="mr-2 size-4" aria-hidden />
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </section>
    </UserPageFrame>
  )
}
