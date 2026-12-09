"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
} from "lucide-react"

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
import { getSafeUserRedirect } from "@/lib/supabase/redirect"
import { getCurrentAppRole } from "@/lib/supabase/role"

type FieldErrors = {
  identifier?: string
  password?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_PATTERN = /^@?[a-zA-Z0-9_-]{2,40}$/

async function resolveLoginEmail(identifier: string) {
  const trimmed = identifier.trim()
  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc("resolve_login_email", {
    p_identifier: trimmed,
  })
  if (error) throw error
  if (typeof data !== "string" || !data) {
    throw new Error("Invalid email/username or password.")
  }
  return data
}

export default function UserLoginPage() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false)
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
    const trimmedIdentifier = identifier.trim()

    if (
      !trimmedIdentifier ||
      !(
        EMAIL_PATTERN.test(trimmedIdentifier) ||
        USERNAME_PATTERN.test(trimmedIdentifier)
      )
    ) {
      errors.identifier = "Enter your email or username."
    }

    if (!password) {
      errors.password = "Enter your password."
    }

    setFieldErrors(errors)

    if (Object.keys(errors).length > 0) {
      setFormMessage(
        errors.identifier && errors.password
          ? "Enter your email/username and password."
          : (errors.identifier ?? errors.password ?? ""),
      )
      return
    }

    setFormMessage("")
    setIsSubmitting(true)

    try {
      setRememberSession(rememberMe)
      const email = await resolveLoginEmail(trimmedIdentifier)
      const supabase = getSupabaseBrowserClient()
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (error) throw new Error("Invalid email/username or password.")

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

  async function handleGoogleSignIn() {
    setFormMessage("")
    setFieldErrors({})
    setIsSubmitting(true)
    setIsGoogleSubmitting(true)

    try {
      await signInWithGoogle(
        new URLSearchParams(window.location.search).get("next"),
        rememberMe,
      )
    } catch (error) {
      setFormMessage(
        error instanceof Error
          ? error.message
          : "Unable to sign in with Google. Try again.",
      )
    } finally {
      setIsSubmitting(false)
      setIsGoogleSubmitting(false)
    }
  }

  return (
    <UserAuthFrame
      title="Log In"
      subtitle="Log in to your account"
      headerSrc="/user-auth/login-header.jpg"
      headerAlt="Group of potted plants"
      alert={
        formMessage ? (
          <div className="fixed right-4 top-4 z-50 w-[calc(100%-2rem)] max-w-sm">
            <Alert
              variant="default"
              className="overflow-hidden border-rose-300/50 bg-white pb-4 text-[#1a1a1a] shadow-xl"
            >
              <CircleAlert aria-hidden="true" className="text-rose-500" />
              <AlertTitle>Unable to sign in</AlertTitle>
              <AlertDescription
                className="text-[#5f6368]"
                id="login-alert-description"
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
          Don&apos;t have an account?{" "}
          <Link href="/user/auth/register" className={userAuthLinkClassName}>
            Sign Up
          </Link>
        </p>
      }
    >
      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="user-identifier" className={userAuthLabelClassName}>
            Email or username
          </Label>
          <div className="relative">
            <Mail className={userAuthIconWrapClassName} aria-hidden />
            <Input
              autoComplete="username"
              aria-describedby={
                fieldErrors.identifier ? "user-identifier-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.identifier)}
              className={userAuthFieldClassName}
              disabled={isSubmitting}
              id="user-identifier"
              name="identifier"
              onChange={(event) => {
                setIdentifier(event.target.value)
                setFieldErrors((current) => ({
                  ...current,
                  identifier: undefined,
                }))
                setFormMessage("")
              }}
              placeholder="Email or username"
              type="text"
              value={identifier}
            />
          </div>
          {fieldErrors.identifier ? (
            <p
              className={userAuthErrorClassName}
              id="user-identifier-error"
              role="alert"
            >
              {fieldErrors.identifier}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="user-password" className={userAuthLabelClassName}>
            Password
          </Label>
          <div className="relative">
            <Lock className={userAuthIconWrapClassName} aria-hidden />
            <Input
              autoComplete="current-password"
              aria-describedby={
                fieldErrors.password ? "user-password-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.password)}
              className={`${userAuthFieldClassName} pr-11`}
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
            <p
              className={userAuthErrorClassName}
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
            className="border-[#cfd4d0] data-checked:border-[#82A767] data-checked:bg-[#82A767] data-checked:text-white"
            disabled={isSubmitting}
            id="user-remember-me"
            onCheckedChange={(checked) => setRememberMe(checked === true)}
          />
          <Label
            className="cursor-pointer text-sm font-normal text-[#5f6368]"
            htmlFor="user-remember-me"
          >
            Remember me
          </Label>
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
              Signing in…
            </>
          ) : (
            "Log In"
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
