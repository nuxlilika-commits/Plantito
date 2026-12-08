"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react"

import { PayYamanLogo } from "@/components/admin/pay-yaman-logo"
import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { queueHowItWorksAfterLogin } from "@/components/advertisment/how-it-works-state"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getSupabaseBrowserClient, setRememberSession } from "@/lib/supabase/client"
import { getSafeUserRedirect } from "@/lib/supabase/redirect"
import { getCurrentAppRole } from "@/lib/supabase/role"

type FieldErrors = {
  email?: string
  password?: string
}

export default function UserLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formMessage, setFormMessage] = useState("")

  useEffect(() => {
    if (!formMessage) return

    const timeoutId = window.setTimeout(() => setFormMessage(""), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [formMessage])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const errors: FieldErrors = {}

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address."
    }

    if (!password) {
      errors.password = "Enter your password."
    }

    setFieldErrors(errors)

    if (Object.keys(errors).length > 0) {
      setFormMessage(
        errors.email && errors.password
          ? "Enter your email address and password."
          : (errors.email ?? errors.password ?? ""),
      )
      return
    }

    setFormMessage("")
    setIsSubmitting(true)

    try {
      setRememberSession(rememberMe)
      const supabase = getSupabaseBrowserClient()
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) throw error

      const role = await getCurrentAppRole()
      if (role === "admin") {
        router.replace("/admin/overview")
        router.refresh()
        return
      }
      if (role !== "member") {
        throw new Error("This account does not have member access.")
      }

      queueHowItWorksAfterLogin()
      router.replace(
        getSafeUserRedirect(
          new URLSearchParams(window.location.search).get("next"),
        ),
      )
      router.refresh()
    } catch (error) {
      setFormMessage(
        error instanceof Error ? error.message : "Unable to sign in. Try again.",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="pay-yaman-grid flex min-h-full items-center justify-center px-4 py-10 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/70"
      />

      <div className="login-compose relative z-10 w-full max-w-[22rem]">
        {formMessage ? (
          <div className="fixed right-4 top-4 z-50 w-[calc(100%-2rem)] max-w-sm">
            <Alert
              variant="default"
              className="overflow-hidden border-sky-400/20 bg-slate-900/95 pb-4 text-slate-100 shadow-xl backdrop-blur"
            >
              <CircleAlert aria-hidden="true" className="text-sky-300" />
              <AlertTitle className="text-slate-100">Unable to sign in</AlertTitle>
              <AlertDescription
                className="text-slate-300"
                id="login-alert-description"
              >
                {formMessage}
              </AlertDescription>
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-1.5 bg-slate-700/80"
              >
                <div className="alert-progress-fill h-full origin-left bg-gradient-to-r from-sky-300 via-cyan-300 to-lime-400 shadow-[0_0_8px_rgba(34,211,238,0.45)]" />
              </div>
            </Alert>
          </div>
        ) : null}

        <header className="login-enter login-enter-brand mb-7 text-center">
          <PayYamanLogo className="mx-auto size-28 sm:size-32" />
          <div className="mt-5 space-y-1.5">
            <PlantitoBrand size="lg" />
            <p className="text-sm tracking-wide text-slate-400">
              Member sign in
            </p>
          </div>
        </header>

        <div className="login-enter login-enter-form rounded-xl border border-slate-700 bg-slate-950 px-5 py-6 shadow-sm sm:px-6 sm:py-7">
          <form className="space-y-5" noValidate onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label
                htmlFor="user-email"
                className="text-[0.82rem] text-slate-300"
              >
                Email
              </Label>

              <Input
                autoComplete="email"
                aria-describedby={
                  fieldErrors.email ? "user-email-error" : undefined
                }
                aria-invalid={Boolean(fieldErrors.email)}
                className="h-11 rounded-lg border-slate-700 bg-slate-950/80 px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400/60 focus-visible:ring-sky-400/15 aria-invalid:border-sky-400/60 aria-invalid:ring-2 aria-invalid:ring-sky-400/15"
                disabled={isSubmitting}
                id="user-email"
                name="email"
                onChange={(event) => {
                  setEmail(event.target.value)
                  setFieldErrors((current) => ({
                    ...current,
                    email: undefined,
                  }))
                  setFormMessage("")
                }}
                placeholder="you@example.com"
                type="email"
                value={email}
              />

              {fieldErrors.email ? (
                <p
                  className="text-xs text-sky-300"
                  id="user-email-error"
                  role="alert"
                >
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="user-password"
                className="text-[0.82rem] text-slate-300"
              >
                Password
              </Label>

              <div className="relative">
                <Input
                  autoComplete="current-password"
                  aria-describedby={
                    fieldErrors.password ? "user-password-error" : undefined
                  }
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="h-11 rounded-lg border-slate-700 bg-slate-950/80 px-3.5 pr-11 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400/60 focus-visible:ring-sky-400/15 aria-invalid:border-sky-400/60 aria-invalid:ring-2 aria-invalid:ring-sky-400/15"
                  disabled={isSubmitting}
                  id="user-password"
                  name="password"
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setFieldErrors((current) => ({
                      ...current,
                      password: undefined,
                    }))
                    setFormMessage("")
                  }}
                  placeholder="Enter your password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                />

                <button
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 transition-colors hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40 disabled:pointer-events-none disabled:opacity-50"
                  disabled={isSubmitting}
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="size-4" />
                  ) : (
                    <Eye aria-hidden="true" className="size-4" />
                  )}
                </button>
              </div>

              {fieldErrors.password ? (
                <p
                  className="text-xs text-sky-300"
                  id="user-password-error"
                  role="alert"
                >
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <div className="flex items-center gap-2.5">
              <Checkbox
                checked={rememberMe}
                className="border-slate-600 data-checked:border-lime-400 data-checked:bg-lime-400 data-checked:text-slate-950"
                disabled={isSubmitting}
                id="user-remember-me"
                onCheckedChange={(checked) => setRememberMe(checked === true)}
              />

              <Label
                className="cursor-pointer text-sm font-normal text-slate-400"
                htmlFor="user-remember-me"
              >
                Remember me
              </Label>
            </div>

            <Button
              className="login-submit h-11 w-full rounded-lg bg-lime-400 font-medium text-slate-950 transition-[background-color,transform] hover:bg-lime-300 focus-visible:ring-lime-300/40 active:scale-[0.98]"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </div>

        <footer className="login-enter login-enter-footer mt-6 space-y-4 text-center text-sm text-slate-500">
          <p>
            New here?{" "}
            <Link
              href="/user/auth/register"
              className="font-medium text-cyan-300 transition-colors hover:text-cyan-200"
            >
              Create an account
            </Link>
          </p>
          <Button
            asChild
            variant="outline"
            className="h-11 w-full rounded-lg border-slate-600 bg-transparent text-slate-200 hover:bg-slate-900 hover:text-white"
          >
            <Link href="/">Back to landing page</Link>
          </Button>
        </footer>
      </div>
    </main>
  )
}
