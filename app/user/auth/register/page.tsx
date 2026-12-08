"use client"

import { Suspense, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react"

import { queueHowItWorksAfterLogin } from "@/components/advertisment/how-it-works-state"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  UserAuthFrame,
  userAuthErrorClassName,
  userAuthFieldClassName,
  userAuthLabelClassName,
  userAuthSubmitClassName,
} from "@/components/user/user-auth-frame"
import { getSupabaseBrowserClient, setRememberSession } from "@/lib/supabase/client"

type FieldErrors = {
  fullName?: string
  email?: string
  username?: string
  password?: string
}

function UserRegisterPageInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [username, setUsername] = useState("")
  const [referralCode, setReferralCode] = useState(
    () => searchParams.get("ref")?.trim().toLowerCase() ?? "",
  )
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formMessage, setFormMessage] = useState("")
  const [registrationComplete, setRegistrationComplete] = useState(false)

  useEffect(() => {
    if (!formMessage || registrationComplete) return

    const timeoutId = window.setTimeout(() => setFormMessage(""), 3000)
    return () => window.clearTimeout(timeoutId)
  }, [formMessage, registrationComplete])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const errors: FieldErrors = {}

    if (!fullName.trim()) {
      errors.fullName = "Enter your full name."
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address."
    }

    if (!/^[a-zA-Z0-9_-]{2,40}$/.test(username.trim())) {
      errors.username = "Use 2–40 letters, numbers, underscores, or hyphens."
    }

    if (!password || password.length < 8) {
      errors.password = "Use at least 8 characters."
    }

    setFieldErrors(errors)

    if (Object.keys(errors).length > 0) {
      setFormMessage("Check the highlighted fields and try again.")
      return
    }

    setFormMessage("")
    setRegistrationComplete(false)
    setIsSubmitting(true)

    try {
      setRememberSession(true)
      const { data, error } = await getSupabaseBrowserClient().auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            name: fullName.trim(),
            username: username.trim().toLowerCase(),
            referral_code: referralCode.trim().toLowerCase() || null,
          },
          emailRedirectTo: `${window.location.origin}/user/auth/callback?next=/user/package`,
        },
      })
      if (error) throw error

      if (data.session) {
        queueHowItWorksAfterLogin()
        router.replace("/user/package")
        router.refresh()
      } else {
        setRegistrationComplete(true)
        setFormMessage(
          "If this email can be registered, check your inbox for a confirmation link before signing in.",
        )
      }
    } catch (error) {
      setFormMessage(
        error instanceof Error ? error.message : "Unable to register. Try again.",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <UserAuthFrame
      title="Create account"
      subtitle="Set up your member profile and start growing."
      alert={
        formMessage ? (
          <div className="fixed right-4 top-4 z-50 w-[calc(100%-2rem)] max-w-sm">
            <Alert
              variant="default"
              className={`overflow-hidden bg-slate-950 pb-4 text-slate-100 shadow-xl ${
                registrationComplete
                  ? "border-lime-400/40"
                  : "border-rose-300/50"
              }`}
            >
              <CircleAlert
                aria-hidden="true"
                className={
                  registrationComplete ? "text-lime-400" : "text-rose-500"
                }
              />
              <AlertTitle className="text-slate-50">
                {registrationComplete ? "Check your email" : "Unable to register"}
              </AlertTitle>
              <AlertDescription
                className="text-slate-400"
                id="register-alert-description"
              >
                {formMessage}
              </AlertDescription>
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-1.5 bg-slate-800"
              >
                <div className="alert-progress-fill h-full origin-left bg-gradient-to-r from-lime-400 via-cyan-300 to-lime-300" />
              </div>
            </Alert>
          </div>
        ) : null
      }
      footer={
        <p>
          Already a member?{" "}
          <Link
            href="/user/auth/login"
            className="font-semibold text-cyan-400 transition-colors hover:text-cyan-300"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="register-full-name" className={userAuthLabelClassName}>
            Full name
          </Label>
          <Input
            autoComplete="name"
            aria-invalid={Boolean(fieldErrors.fullName)}
            className={userAuthFieldClassName}
            disabled={isSubmitting}
            id="register-full-name"
            name="fullName"
            onChange={(event) => {
              setFullName(event.target.value)
              setFieldErrors((current) => ({
                ...current,
                fullName: undefined,
              }))
              setFormMessage("")
              setRegistrationComplete(false)
            }}
            placeholder="Maria Santos"
            value={fullName}
          />
          {fieldErrors.fullName ? (
            <p className={userAuthErrorClassName} role="alert">
              {fieldErrors.fullName}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-email" className={userAuthLabelClassName}>
            Email
          </Label>
          <Input
            autoComplete="email"
            aria-invalid={Boolean(fieldErrors.email)}
            className={userAuthFieldClassName}
            disabled={isSubmitting}
            id="register-email"
            name="email"
            onChange={(event) => {
              setEmail(event.target.value)
              setFieldErrors((current) => ({
                ...current,
                email: undefined,
              }))
              setFormMessage("")
              setRegistrationComplete(false)
            }}
            placeholder="you@example.com"
            type="email"
            value={email}
          />
          {fieldErrors.email ? (
            <p className={userAuthErrorClassName} role="alert">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-username" className={userAuthLabelClassName}>
            Username
          </Label>
          <Input
            autoComplete="username"
            aria-invalid={Boolean(fieldErrors.username)}
            className={userAuthFieldClassName}
            disabled={isSubmitting}
            id="register-username"
            name="username"
            onChange={(event) => {
              setUsername(event.target.value)
              setFieldErrors((current) => ({
                ...current,
                username: undefined,
              }))
              setFormMessage("")
              setRegistrationComplete(false)
            }}
            placeholder="msantos"
            value={username}
          />
          {fieldErrors.username ? (
            <p className={userAuthErrorClassName} role="alert">
              {fieldErrors.username}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="register-referral-code"
            className={userAuthLabelClassName}
          >
            Referral code{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </Label>
          <Input
            autoComplete="off"
            className={userAuthFieldClassName}
            disabled={isSubmitting}
            id="register-referral-code"
            name="referralCode"
            onChange={(event) => {
              setReferralCode(event.target.value)
              setFormMessage("")
              setRegistrationComplete(false)
            }}
            placeholder="Invite code"
            value={referralCode}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-password" className={userAuthLabelClassName}>
            Password
          </Label>
          <div className="relative">
            <Input
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password)}
              className={`${userAuthFieldClassName} pr-11`}
              disabled={isSubmitting}
              id="register-password"
              name="password"
              onChange={(event) => {
                setPassword(event.target.value)
                setFieldErrors((current) => ({
                  ...current,
                  password: undefined,
                }))
                setFormMessage("")
                setRegistrationComplete(false)
              }}
              placeholder="At least 8 characters"
              type={showPassword ? "text" : "password"}
              value={password}
            />
            <button
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 transition-colors hover:text-slate-200 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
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
            <p className={userAuthErrorClassName} role="alert">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <Button
          className={userAuthSubmitClassName}
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? (
            <>
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
              Creating account…
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>
    </UserAuthFrame>
  )
}

export default function UserRegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="pay-yaman-grid flex min-h-full items-center justify-center text-slate-400">
          Loading…
        </main>
      }
    >
      <UserRegisterPageInner />
    </Suspense>
  )
}
