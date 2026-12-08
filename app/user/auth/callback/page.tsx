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
    <main className="flex min-h-full items-center justify-center bg-white px-4 py-10 text-[#1a1a1a]">
      <div className="relative z-10 w-full max-w-[22rem] space-y-4 rounded-2xl border border-[#e5e7eb] bg-white px-5 py-6 text-center shadow-[0_12px_28px_rgba(130,167,103,0.12)]">
        <h1 className="text-lg font-semibold text-[#1a1a1a]">
          Email confirmation
        </h1>
        <p aria-live="polite" className="text-sm leading-relaxed text-[#5f6368]">
          {message}
        </p>
        <Link
          href="/user/auth/login"
          className="inline-flex text-sm font-semibold text-[#82A767] underline underline-offset-4 hover:text-[#6f9158]"
        >
          Return to sign in
        </Link>
      </div>
    </main>
  )
}
