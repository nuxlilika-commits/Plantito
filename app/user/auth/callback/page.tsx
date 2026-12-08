"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { queueHowItWorksAfterLogin } from "@/components/advertisment/how-it-works-state"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { getSafeUserRedirect } from "@/lib/supabase/redirect"
import { getCurrentAppRole } from "@/lib/supabase/role"

export default function AuthCallbackPage() {
  const router = useRouter()
  const [message, setMessage] = useState("Verifying your email…")

  useEffect(() => {
    let active = true

    async function verifyEmail() {
      try {
        const supabase = getSupabaseBrowserClient()
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error

        if (data.session) {
          const role = await getCurrentAppRole()
          if (role === "admin") {
            router.replace("/admin/overview")
          } else if (role === "member") {
            queueHowItWorksAfterLogin()
            router.replace(
              getSafeUserRedirect(
                new URLSearchParams(window.location.search).get("next"),
              ),
            )
          } else {
            setMessage("This account does not have an authorized role.")
            return
          }
          router.refresh()
          return
        }

        const callbackError = new URLSearchParams(window.location.search)
          .get("error_description")
          ?.replace(/\+/g, " ")
        if (active) {
          setMessage(
            callbackError ||
              "The confirmation link may have expired. Sign in or request a new confirmation email.",
          )
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to verify your email. Try again.",
          )
        }
      }
    }

    void verifyEmail()
    return () => {
      active = false
    }
  }, [router])

  return (
    <main className="pay-yaman-grid flex min-h-full items-center justify-center px-4 py-10 text-slate-100">
      <div className="relative z-10 w-full max-w-[22rem] space-y-4 rounded-2xl border border-slate-700/55 bg-slate-950 px-5 py-6 text-center shadow-[0_18px_40px_rgba(63,95,52,0.12)]">
        <h1 className="text-lg font-semibold text-slate-50">Email confirmation</h1>
        <p aria-live="polite" className="text-sm leading-relaxed text-slate-400">
          {message}
        </p>
        <Link
          href="/user/auth/login"
          className="inline-flex text-sm font-semibold text-cyan-400 underline underline-offset-4 hover:text-cyan-300"
        >
          Return to sign in
        </Link>
      </div>
    </main>
  )
}
