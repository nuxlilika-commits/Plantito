"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Monitor, Power, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  loadMyAuthSessions,
  revokeMyAuthSession,
  type UserAuthSession,
} from "@/lib/supabase/data"
import { signOutCurrentBrowserAccount } from "@/lib/supabase/client"

const sessionDateFormatter = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
})

function formatSessionDate(value: string | null) {
  return value ? sessionDateFormatter.format(new Date(value)) : "Not available"
}

export function SessionsSettings() {
  const router = useRouter()
  const [sessions, setSessions] = useState<UserAuthSession[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedSession, setSelectedSession] =
    useState<UserAuthSession | null>(null)
  const [revoking, setRevoking] = useState(false)
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const refreshSessions = useCallback(async () => {
    setLoading(true)
    try {
      setSessions(await loadMyAuthSessions())
      setLoadError(null)
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load sessions.",
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshSessions)
    window.addEventListener("focus", refreshSessions)
    return () => window.removeEventListener("focus", refreshSessions)
  }, [refreshSessions])

  async function revokeSelectedSession() {
    if (!selectedSession || selectedSession.isCurrent || revoking) return
    setRevoking(true)
    try {
      await revokeMyAuthSession(selectedSession.id)
      toast.success("Session revoked", {
        description: "That admin device will need to sign in again.",
      })
      setSelectedSession(null)
      await refreshSessions()
    } catch (error) {
      toast.error("Could not revoke session", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setRevoking(false)
    }
  }

  async function signOutCurrentSession() {
    if (signingOut) return
    setSigningOut(true)
    try {
      await signOutCurrentBrowserAccount()
      setSignOutConfirmOpen(false)
      router.replace("/admin/auth/login")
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
      <Card className="border-0 bg-slate-950/55 text-slate-100 shadow-none ring-1 ring-slate-800/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Active sessions</CardTitle>
          <CardDescription className="text-slate-400">
            Review devices signed in to this admin account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadError ? (
            <p className="text-sm text-rose-300" role="alert">
              Could not load sessions: {loadError}
            </p>
          ) : loading ? (
            <p className="text-sm text-slate-500" role="status">
              Loading active sessions…
            </p>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-slate-400" role="status">
              No active sessions were found.
            </p>
          ) : (
            <ul className="space-y-2">
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className="flex min-w-0 items-start gap-3 rounded-xl bg-slate-900/60 p-4 ring-1 ring-slate-800/80"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300 ring-1 ring-cyan-400/20">
                    <Monitor className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-slate-100">
                        {session.isCurrent ? "This device" : "Signed-in device"}
                      </p>
                      {session.isCurrent ? (
                        <span className="rounded-full bg-lime-400/10 px-2 py-0.5 text-[10px] font-medium text-lime-300 ring-1 ring-lime-400/20">
                          Current
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 break-all text-xs leading-relaxed text-slate-400">
                      {session.userAgent ?? "Device details unavailable"}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-500">
                      Created {formatSessionDate(session.createdAt)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Last active {formatSessionDate(session.refreshedAt)}
                    </p>
                  </div>
                  {!session.isCurrent ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={revoking}
                      onClick={() => setSelectedSession(session)}
                    >
                      Revoke
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={signingOut}
                      className="border border-rose-300/20 bg-rose-400/10 text-rose-100 hover:bg-rose-400/20"
                      onClick={() => setSignOutConfirmOpen(true)}
                    >
                      <Power className="mr-1.5 size-3.5" aria-hidden />
                      Sign out
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-start gap-3 rounded-xl bg-cyan-400/5 p-3.5 ring-1 ring-cyan-400/15">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-cyan-300"
              aria-hidden
            />
            <p className="text-xs leading-relaxed text-slate-400">
              Revoking a session prevents it from refreshing. Its current
              access token may remain valid until it expires.
            </p>
          </div>

          <div className="flex justify-end border-t border-slate-800/80 pt-4">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={() => void refreshSessions()}
              className="text-slate-300 hover:bg-slate-800 hover:text-slate-50"
            >
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={selectedSession !== null}
        onOpenChange={(open) => {
          if (!open && !revoking) setSelectedSession(null)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke this session?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              This device will need to sign in again. Its current access token
              may remain valid until it expires.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-950/50">
            <AlertDialogCancel
              disabled={revoking}
              className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={revoking || !selectedSession}
              className="bg-rose-500 text-white hover:bg-rose-400"
              onClick={(event) => {
                event.preventDefault()
                void revokeSelectedSession()
              }}
            >
              {revoking ? "Revoking…" : "Revoke session"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={signOutConfirmOpen}
        onOpenChange={(open) => {
          if (!signingOut) setSignOutConfirmOpen(open)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out this admin session?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              This device will be signed out and returned to the admin login
              page.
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
                void signOutCurrentSession()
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
