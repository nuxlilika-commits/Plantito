"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Camera, Check } from "lucide-react"
import { toast } from "sonner"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MemberAvatar } from "@/components/user/member-avatar"
import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { useWalletState } from "@/hooks/use-wallet-state"
import {
  updateMemberProfile,
  uploadMemberAvatar,
} from "@/lib/supabase/data"

export default function EditProfilePage() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { wallet: account, loading, error, refresh } = useWalletState()
  const [displayName, setDisplayName] = useState("")
  const [phone, setPhone] = useState("")
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!account) return
    setDisplayName(account.memberName)
    setPhone(account.phone)
    setAvatarUrl(account.avatarUrl ?? null)
  }, [account])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function onPickPhoto(file: File | undefined) {
    if (!file) return
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPendingFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  async function onSave() {
    if (saving || !account) return
    setSaving(true)
    try {
      let nextAvatarUrl = avatarUrl
      if (pendingFile) {
        setUploading(true)
        nextAvatarUrl = await uploadMemberAvatar(pendingFile)
        setAvatarUrl(nextAvatarUrl)
        setPendingFile(null)
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl)
          setPreviewUrl(null)
        }
      }
      await updateMemberProfile({
        displayName,
        phone,
        avatarUrl: nextAvatarUrl,
      })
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
      setUploading(false)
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

  const shownAvatar = previewUrl ?? avatarUrl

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
              aria-label={
                saving
                  ? uploading
                    ? "Uploading photo"
                    : "Saving profile"
                  : "Save profile"
              }
              title="Save"
              className="inline-flex size-10 items-center justify-center rounded-full text-slate-950 transition-colors hover:bg-slate-950/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="size-5" strokeWidth={2.5} aria-hidden />
            </button>
          }
        />
      }
    >
      <div className="flex flex-1 flex-col gap-6 px-5 pb-8 pt-6">
        <section
          aria-label="Profile photo"
          className="flex flex-col items-center gap-2.5"
        >
          <div className="relative">
            <MemberAvatar
              name={displayName || account.memberName}
              src={shownAvatar}
              className="size-[5.75rem] ring-2 ring-lime-400/35 ring-offset-2 ring-offset-slate-900"
              fallbackClassName="text-[1.75rem]"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
              aria-label="Change profile photo"
              className="absolute -right-0.5 -bottom-0.5 inline-flex size-8 items-center justify-center rounded-full bg-lime-400 text-slate-950 ring-2 ring-slate-900 transition-colors hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Camera className="size-3.5" aria-hidden strokeWidth={2.25} />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="sr-only"
            onChange={(event) => {
              onPickPhoto(event.target.files?.[0])
              event.target.value = ""
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={saving}
            className="text-[13px] font-semibold text-lime-300 transition-colors hover:text-lime-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pendingFile
              ? "Photo selected"
              : shownAvatar
                ? "Change photo"
                : "Upload photo"}
          </button>
        </section>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            void onSave()
          }}
        >
          <div className="overflow-hidden rounded-2xl bg-slate-800/70">
            <div className="space-y-1.5 border-b border-slate-700/60 px-3.5 py-3">
              <Label
                htmlFor="profile-name"
                className="text-[11px] font-medium tracking-[0.12em] text-slate-500 uppercase"
              >
                Name
              </Label>
              <Input
                id="profile-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="name"
                maxLength={100}
                className="h-10 border-0 bg-transparent px-0 text-[15px] font-medium text-slate-50 shadow-none focus-visible:ring-0"
              />
            </div>

            <div className="space-y-1.5 border-b border-slate-700/60 px-3.5 py-3">
              <Label
                htmlFor="profile-phone"
                className="text-[11px] font-medium tracking-[0.12em] text-slate-500 uppercase"
              >
                Phone
              </Label>
              <Input
                id="profile-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                inputMode="tel"
                autoComplete="tel"
                maxLength={30}
                placeholder="Optional"
                className="h-10 border-0 bg-transparent px-0 text-[15px] font-medium text-slate-50 shadow-none placeholder:text-slate-600 focus-visible:ring-0"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl bg-slate-800/40">
            <div className="space-y-1 border-b border-slate-700/50 px-3.5 py-3">
              <Label
                htmlFor="profile-email"
                className="text-[11px] font-medium tracking-[0.12em] text-slate-600 uppercase"
              >
                Email
              </Label>
              <Input
                id="profile-email"
                value={account.email}
                readOnly
                className="h-9 border-0 bg-transparent px-0 text-[14px] text-slate-400 shadow-none focus-visible:ring-0"
              />
              <p className="text-[11px] text-slate-600">Managed by your account</p>
            </div>

            <div className="space-y-1 px-3.5 py-3">
              <Label
                htmlFor="profile-username"
                className="text-[11px] font-medium tracking-[0.12em] text-slate-600 uppercase"
              >
                Username
              </Label>
              <Input
                id="profile-username"
                value={`@${account.username}`}
                readOnly
                className="h-9 border-0 bg-transparent px-0 font-mono text-[14px] text-slate-400 shadow-none focus-visible:ring-0"
              />
              <p className="text-[11px] text-slate-600">Can’t be changed</p>
            </div>
          </div>

          <button type="submit" className="sr-only">
            Save profile
          </button>
        </form>
      </div>
    </UserPageFrame>
  )
}
