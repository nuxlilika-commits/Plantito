"use client"

import { useCallback, useEffect, useState } from "react"
import { Monitor, ShieldCheck } from "lucide-react"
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
  loadMyAuthSessions,
  revokeMyAuthSession,
  type UserAuthSession,
} from "@/lib/supabase/data"

const sessionDateFormatter = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
})

function formatSessionDate(value: string | null) {
  return value ? sessionDateFormatter.format(new Date(value)) : "Not available"
}

export function UserSessionManager() {
  const [sessions, setSessions] = useState<UserAuthSession[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedSession, setSelectedSession] =
    useState<UserAuthSession | null>(null)
  const [revoking, setRevoking] = useState(false)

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
        description: "That device will need to sign in again.",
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

  return (
    <>
      <section
        aria-labelledby="active-sessions-title"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-800/90 via-slate-900 to-cyan-950/30 p-5 ring-1 ring-cyan-300/20"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -left-12 -top-14 size-44 rounded-full bg-cyan-400/10 blur-3xl"
        />
        <div className="relative space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-200 ring-1 ring-cyan-300/20">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2
                id="active-sessions-title"
                className="text-base font-semibold text-slate-100"
              >
                Active sessions
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Review devices signed in to your account.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={() => void refreshSessions()}
              className="text-slate-300 hover:bg-slate-700/70 hover:text-slate-50"
            >
              Refresh
            </Button>
          </div>

          {loadError ? (
            <p className="text-sm text-rose-300" role="alert">
              Could not load sessions: {loadError}
            </p>
          ) : loading ? (
            <p className="text-sm text-slate-400" role="status">
              Loading active sessions…
            </p>
          ) : sessions.length === 0 ? (
            <p className="rounded-xl bg-slate-950/40 p-4 text-sm text-slate-400 ring-1 ring-slate-800/80">
              No active sessions were found.
            </p>
          ) : (
            <ul className="space-y-2">
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className="flex min-w-0 items-start gap-3 rounded-2xl bg-slate-950/45 p-4 ring-1 ring-slate-700/70"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-cyan-200 ring-1 ring-slate-700">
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
                  ) : null}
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
        </div>
      </section>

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
    </>
  )
}
