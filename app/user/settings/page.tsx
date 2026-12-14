"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { BellRing, Power } from "lucide-react"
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
import { isCapacitorNative } from "@/lib/capacitor"
import {
  ensureNotificationPermission,
  presentNativeNotifications,
} from "@/lib/native-notifications"
import { signOutCurrentBrowserAccount } from "@/lib/supabase/client"

const TEST_CHANNEL = {
  id: "plantito-wallet",
  name: "Wallet alerts",
  description: "Deposit and withdrawal updates for your wallet",
} as const

export default function UserSettingsPage() {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [testingNotif, setTestingNotif] = useState(false)

  async function onSendTestNotification() {
    if (testingNotif) return
    setTestingNotif(true)
    try {
      const granted = await ensureNotificationPermission(TEST_CHANNEL)
      if (!granted) {
        toast.error("Notifications are blocked", {
          description:
            "Allow notifications for Plantito in system settings, then try again.",
        })
        return
      }

      const ok = await presentNativeNotifications(TEST_CHANNEL, [
        {
          id: 9_001_001,
          title: "Plantito test",
          body: "If you see this in the notification panel, tray delivery works.",
          channelId: TEST_CHANNEL.id,
          extra: { source: "settings-test", route: "/user/settings" },
        },
      ])

      if (ok) {
        toast.success("Test notification sent", {
          description: isCapacitorNative()
            ? "Check the phone notification panel / shade."
            : "Check the browser notification toast.",
        })
        return
      }

      toast.error("Could not post notification", {
        description: isCapacitorNative()
          ? "Native plugin failed and web fallback is disabled inside the APK."
          : "Browser notifications failed. Check permission and HTTPS.",
      })
    } catch (error) {
      toast.error("Test notification failed", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setTestingNotif(false)
    }
  }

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
          aria-labelledby="notification-settings-title"
          className="space-y-4 border-t border-slate-700/70 pt-5"
        >
          <div>
            <h2
              id="notification-settings-title"
              className="text-base font-semibold text-slate-50"
            >
              Notifications
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Send a one-off system tray alert to verify permission and delivery
              on this device.
            </p>
          </div>
          <Button
            type="button"
            disabled={testingNotif}
            onClick={() => {
              void onSendTestNotification()
            }}
            className="h-11 w-full border border-emerald-500/40 bg-emerald-500/15 text-base font-semibold text-emerald-100 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <BellRing className="mr-2 size-4" aria-hidden />
            {testingNotif ? "Sending…" : "Send test notification"}
          </Button>
        </section>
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
