"use client"

import { useCallback, useEffect, useState } from "react"
import { Monitor, Smartphone, Tablet } from "lucide-react"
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
import { parseSessionUserAgent } from "@/lib/session-device"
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
  return value ? sessionDateFormatter.format(new Date(value)) : "—"
}

function DeviceIcon({
  kind,
}: {
  kind: ReturnType<typeof parseSessionUserAgent>["kind"]
}) {
  const Icon =
    kind === "phone" ? Smartphone : kind === "tablet" ? Tablet : Monitor
  return <Icon className="size-5" aria-hidden />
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
        className="space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="active-sessions-title"
              className="text-base font-semibold text-slate-50"
            >
              Active sessions
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Devices signed in to your account.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={loading}
            onClick={() => void refreshSessions()}
            className="shrink-0 text-slate-200 hover:bg-slate-700 hover:text-white"
          >
            Refresh
          </Button>
        </div>

        {loadError ? (
          <p className="text-sm text-rose-300" role="alert">
            {loadError}
          </p>
        ) : loading ? (
          <p className="text-sm text-slate-300" role="status">
            Loading…
          </p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-slate-300">No active sessions.</p>
        ) : (
          <ul className="space-y-3">
            {sessions.map((session) => {
              const info = parseSessionUserAgent(session.userAgent)
              return (
                <li
                  key={session.id}
                  className="flex items-center gap-3"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-200">
                    <DeviceIcon kind={info.kind} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-50">
                        {info.device}
                      </p>
                      {session.isCurrent ? (
                        <span className="shrink-0 text-[11px] font-semibold text-lime-300">
                          This device
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-slate-300">
                      {info.browser}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Active {formatSessionDate(session.refreshedAt)}
                    </p>
                  </div>
                  {!session.isCurrent ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={revoking}
                      onClick={() => setSelectedSession(session)}
                      className="shrink-0 bg-rose-500 text-white hover:bg-rose-400"
                    >
                      Revoke
                    </Button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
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
              {selectedSession
                ? `${parseSessionUserAgent(selectedSession.userAgent).device} will need to sign in again.`
                : "That device will need to sign in again."}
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
              {revoking ? "Revoking…" : "Revoke"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
