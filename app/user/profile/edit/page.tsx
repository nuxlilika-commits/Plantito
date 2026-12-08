"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Check } from "lucide-react"
import { toast } from "sonner"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { useWalletState } from "@/hooks/use-wallet-state"
import { updateMemberProfile } from "@/lib/supabase/data"

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export default function EditProfilePage() {
  const router = useRouter()
  const { wallet: account, loading, error, refresh } = useWalletState()
  const [displayName, setDisplayName] = useState("")
  const [phone, setPhone] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!account) return
    setDisplayName(account.memberName)
    setPhone(account.phone)
  }, [account])

  async function onSave() {
    if (saving || !account) return
    setSaving(true)
    try {
      await updateMemberProfile({ displayName, phone })
      await refresh()
      toast.success("Profile updated")
      router.replace("/user/profile")
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Unable to update profile.",
      )
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center text-sm text-slate-500">
        Loading profile…
      </div>
    )
  }
  if (error || !account) {
    return (
      <div
        className="flex min-h-full items-center justify-center text-sm text-rose-300"
        role="alert"
      >
        Could not load profile: {error ?? "Profile data is unavailable."}
      </div>
    )
  }

  return (
    <UserPageFrame
      gap="none"
      withBottomNav={false}
      bodyClassName="!px-0 !pt-0"
      header={
        <ProfileChromeHeader
          title="Edit Profile"
          backHref="/user/profile"
          backLabel="Back to profile"
          right={
            <button
              type="button"
              onClick={() => void onSave()}
              disabled={saving}
              aria-label={saving ? "Saving profile" : "Save profile"}
              title="Save"
              className="inline-flex size-10 items-center justify-center rounded-full text-slate-950 transition-colors hover:bg-slate-950/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
          }
        />
      }
    >
      <div className="flex flex-1 flex-col gap-8 px-5 pb-8 pt-7">
        <section
          aria-label="Profile photo"
          className="flex flex-col items-center"
        >
          <Avatar className="size-[6.5rem] overflow-hidden bg-slate-800 shadow-[0_14px_36px_rgba(0,0,0,0.3)] ring-2 ring-white/10">
            <AvatarFallback className="bg-gradient-to-br from-slate-700 to-slate-900 text-3xl font-semibold tracking-tight text-lime-300">
              {initials(displayName || account.memberName)}
            </AvatarFallback>
          </Avatar>
        </section>

        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            void onSave()
          }}
        >
          <div className="space-y-2">
            <Label
              htmlFor="profile-name"
              className="text-[13px] font-semibold text-slate-200"
            >
              Name
            </Label>
            <Input
              id="profile-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              autoComplete="name"
              maxLength={100}
              className="h-12 rounded-lg border-0 bg-slate-800/90 px-3.5 text-[15px] text-slate-100 shadow-none focus-visible:ring-2 focus-visible:ring-lime-400/40"
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="profile-email"
              className="text-[13px] font-semibold text-slate-200"
            >
              E-mail address
            </Label>
            <Input
              id="profile-email"
              value={account.email}
              readOnly
              className="h-12 rounded-lg border-0 bg-slate-800/50 px-3.5 text-[15px] text-slate-400 shadow-none"
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="profile-username"
              className="text-[13px] font-semibold text-slate-200"
            >
              Username
            </Label>
            <Input
              id="profile-username"
              value={`@${account.username}`}
              readOnly
              className="h-12 rounded-lg border-0 bg-slate-800/50 px-3.5 font-mono text-[15px] text-slate-400 shadow-none"
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="profile-phone"
              className="text-[13px] font-semibold text-slate-200"
            >
              Phone number
            </Label>
            <Input
              id="profile-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              maxLength={30}
              placeholder="Optional"
              className="h-12 rounded-lg border-0 bg-slate-800/90 px-3.5 text-[15px] text-slate-100 shadow-none focus-visible:ring-2 focus-visible:ring-lime-400/40"
            />
          </div>

          <button type="submit" className="sr-only">
            Save profile
          </button>
        </form>
      </div>
    </UserPageFrame>
  )
}
