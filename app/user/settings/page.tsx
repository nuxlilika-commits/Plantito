"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Power } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { UserSessionManager } from "@/components/user/user-session-manager"
import { signOutCurrentBrowserAccount } from "@/lib/supabase/client"

export default function UserSettingsPage() {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  async function onSignOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      await signOutCurrentBrowserAccount()
      setConfirmOpen(false)
      router.replace("/user")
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
    <>
      <UserPageFrame
        gap="lg"
        withBottomNav={false}
        header={
          <UserPageHeader
            hideAvatar
            flush
            showBottomRule
            showServiceCenter={false}
            backHref="/user/profile"
            backLabel="Back to profile"
            title="Settings"
          />
        }
      >
        <UserSessionManager />
        <section
          aria-labelledby="session-settings-title"
          className="space-y-4 border-t border-slate-700/70 pt-5"
        >
          <div>
            <h2
              id="session-settings-title"
              className="text-base font-semibold text-slate-50"
            >
              Account access
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Signing out ends this session on this device.
            </p>
          </div>
          <Button
            type="button"
            disabled={signingOut}
            onClick={() => setConfirmOpen(true)}
            className="h-11 w-full bg-rose-500 text-base font-semibold text-white hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Power className="mr-2 size-4" aria-hidden />
            Sign out
          </Button>
        </section>
      </UserPageFrame>

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!signingOut) setConfirmOpen(open)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              This device will be signed out and returned to the login page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-950/50">
            <AlertDialogCancel
              disabled={signingOut}
              className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={signingOut}
              className="bg-rose-500 text-white hover:bg-rose-400"
              onClick={(event) => {
                event.preventDefault()
                void onSignOut()
              }}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
