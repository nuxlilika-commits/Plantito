"use client"

import { Suspense, useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AtSign,
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
  Ticket,
  UserRound,
} from "lucide-react"

import { queueHowItWorksAfterLogin } from "@/components/advertisment/how-it-works-state"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { GoogleAuthButton } from "@/components/user/google-auth-button"
import {
  UserAuthFrame,
  userAuthErrorClassName,
  userAuthFieldClassName,
  userAuthIconWrapClassName,
  userAuthLabelClassName,
  userAuthLinkClassName,
  userAuthSubmitClassName,
} from "@/components/user/user-auth-frame"
import {
  getSupabaseBrowserClient,
  setRememberSession,
  signInWithGoogle,
} from "@/lib/supabase/client"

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
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false)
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
          emailRedirectTo: `${window.location.origin}/user/auth/callback?next=/user/home`,
        },
      })
      if (error) throw error

      if (data.session) {
        queueHowItWorksAfterLogin()
        router.replace("/user/home")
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

  async function handleGoogleSignIn() {
    setFormMessage("")
    setRegistrationComplete(false)
    setIsSubmitting(true)
    setIsGoogleSubmitting(true)

    try {
      await signInWithGoogle(null, true)
    } catch (error) {
      setFormMessage(
        error instanceof Error
          ? error.message
          : "Unable to register with Google. Try again.",
      )
    } finally {
      setIsSubmitting(false)
      setIsGoogleSubmitting(false)
    }
  }

  return (
    <UserAuthFrame
      title="Register"
      subtitle="Create your new account"
      headerSrc="/user-auth/register-header.jpg"
      headerAlt="Hands tending a young plant beside coins"
      headerObjectPosition="center 32%"
      alert={
        formMessage ? (
          <div className="fixed right-4 top-4 z-50 w-[calc(100%-2rem)] max-w-sm">
            <Alert
              variant="default"
              className={`overflow-hidden bg-white pb-4 text-[#1a1a1a] shadow-xl ${
                registrationComplete
                  ? "border-[#82A767]/50"
                  : "border-rose-300/50"
              }`}
            >
              <CircleAlert
                aria-hidden="true"
                className={
                  registrationComplete ? "text-[#82A767]" : "text-rose-500"
                }
              />
              <AlertTitle>
                {registrationComplete ? "Check your email" : "Unable to register"}
              </AlertTitle>
              <AlertDescription
                className="text-[#5f6368]"
                id="register-alert-description"
              >
                {formMessage}
              </AlertDescription>
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-1.5 bg-[#ecefec]"
              >
                <div className="alert-progress-fill h-full origin-left bg-gradient-to-r from-[#82A767] via-[#a3c48a] to-[#82A767]" />
              </div>
            </Alert>
          </div>
        ) : null
      }
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/user/auth/login" className={userAuthLinkClassName}>
            Sign In
          </Link>
        </p>
      }
    >
      <form className="space-y-3.5" noValidate onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="register-full-name" className={userAuthLabelClassName}>
            Full name
          </Label>
          <div className="relative">
            <UserRound className={userAuthIconWrapClassName} aria-hidden />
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
              placeholder="Full Name"
              value={fullName}
            />
          </div>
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
          <div className="relative">
            <Mail className={userAuthIconWrapClassName} aria-hidden />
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
              placeholder="Email"
              type="email"
              value={email}
            />
          </div>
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
          <div className="relative">
            <AtSign className={userAuthIconWrapClassName} aria-hidden />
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
              placeholder="Username"
              value={username}
            />
          </div>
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
            Referral code
          </Label>
          <div className="relative">
            <Ticket className={userAuthIconWrapClassName} aria-hidden />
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
              placeholder="Referral code (optional)"
              value={referralCode}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="register-password" className={userAuthLabelClassName}>
            Password
          </Label>
          <div className="relative">
            <Lock className={userAuthIconWrapClassName} aria-hidden />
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
              placeholder="Password"
              type={showPassword ? "text" : "password"}
              value={password}
            />
            <button
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-[#9aa0a6] transition-colors hover:text-[#5f6368] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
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
          className={`mt-1 ${userAuthSubmitClassName}`}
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
            "Sign Up"
          )}
        </Button>
      </form>

      <div className="mt-4 space-y-4">
        <div
          aria-label="or continue with Google"
          className="flex items-center gap-3"
          role="separator"
        >
          <span aria-hidden="true" className="h-px flex-1 bg-[#e5e7eb]" />
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#9aa0a6]">
            Or continue with Google
          </span>
          <span aria-hidden="true" className="h-px flex-1 bg-[#e5e7eb]" />
        </div>
        <GoogleAuthButton
          disabled={isSubmitting}
          loading={isGoogleSubmitting}
          onClick={handleGoogleSignIn}
        />
      </div>
    </UserAuthFrame>
  )
}

export default function UserRegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-full items-center justify-center bg-white text-[#5f6368]">
          Loading…
        </main>
      }
    >
      <UserRegisterPageInner />
    </Suspense>
  )
}
