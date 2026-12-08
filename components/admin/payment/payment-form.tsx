"use client"

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react"
import { ImagePlus, X } from "lucide-react"
import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  PAYMENT_KIND_OPTIONS,
  type PaymentKind,
} from "@/lib/mock/payment-modes"

export type PaymentFormState = {
  name: string
  kind: PaymentKind
  accountName: string
  accountNumber: string
  instructions: string
  qrImageUrl: string | null
  qrFile: File | null
}

export const emptyPaymentForm: PaymentFormState = {
  name: "",
  kind: "gcash",
  accountName: "",
  accountNumber: "",
  instructions: "",
  qrImageUrl: null,
  qrFile: null,
}

export function PaymentForm(props: {
  form: PaymentFormState
  setForm: Dispatch<SetStateAction<PaymentFormState>>
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
  mode: "create" | "edit"
  submitting?: boolean
}) {
  const { form, setForm, onSubmit, onCancel, mode, submitting = false } = props
  const isEdit = mode === "edit"
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const labelClass = "text-xs font-medium tracking-wide text-slate-400"
  const fieldClass =
    "h-10 border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15"
  const title = isEdit ? "Edit Payment Mode" : "New Payment Mode"
  const description = isEdit
    ? "Update account details members will use"
    : "Add a deposit or payout channel"

  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!form.qrFile) {
      setLocalPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(form.qrFile)
    setLocalPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [form.qrFile])

  const displayQrUrl = localPreviewUrl || form.qrImageUrl

  function clearQr() {
    setForm((current) => ({
      ...current,
      qrFile: null,
      qrImageUrl: null,
    }))
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  function onQrSelected(file: File | null) {
    setForm((current) => ({
      ...current,
      qrFile: file,
    }))
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-slate-800 px-5 py-4 sm:px-6">
        <h2 className="text-base font-medium text-slate-50">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_13.5rem]">
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="payment-name" className={labelClass}>
                  Display name
                </Label>
                <Input
                  id="payment-name"
                  value={form.name}
                  disabled={submitting}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="e.g. GCash Business"
                  className={fieldClass}
                />
              </div>

              <div className="space-y-2">
                <Label className={labelClass}>Channel type</Label>
                <div className="flex items-center gap-2.5">
                  <PaymentModeIcon kind={form.kind} size="md" />
                  <Select
                    value={form.kind}
                    disabled={submitting}
                    onValueChange={(value) => {
                      if (!value) return
                      setForm((current) => ({
                        ...current,
                        kind: value as PaymentKind,
                      }))
                    }}
                  >
                    <SelectTrigger className="h-10 w-full border-slate-700 bg-slate-900 text-sm text-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent className="border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700">
                      {PAYMENT_KIND_OPTIONS.map((option) => (
                        <SelectItem
                          key={option.value}
                          value={option.value}
                          className="focus:bg-slate-800 focus:text-slate-50"
                        >
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="payment-account-name" className={labelClass}>
                  Account name
                </Label>
                <Input
                  id="payment-account-name"
                  value={form.accountName}
                  disabled={submitting}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      accountName: event.target.value,
                    }))
                  }
                  placeholder="Registered account holder"
                  className={fieldClass}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="payment-account-number" className={labelClass}>
                  Account / mobile number
                </Label>
                <Input
                  id="payment-account-number"
                  value={form.accountNumber}
                  disabled={submitting}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      accountNumber: event.target.value,
                    }))
                  }
                  placeholder="09XX XXX XXXX or bank account"
                  className={fieldClass}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="payment-instructions" className={labelClass}>
                Member instructions
              </Label>
              <Textarea
                id="payment-instructions"
                value={form.instructions}
                disabled={submitting}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    instructions: event.target.value,
                  }))
                }
                placeholder="Short note shown during deposit"
                rows={4}
                className="min-h-24 resize-none border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className={labelClass}>QR code</Label>
            <input
              ref={fileInputRef}
              id="payment-qr-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              disabled={submitting}
              className="sr-only"
              onChange={(event) =>
                onQrSelected(event.target.files?.[0] ?? null)
              }
            />
            {displayQrUrl ? (
              <div className="relative overflow-hidden rounded-xl bg-slate-900/60 ring-1 ring-slate-800/80">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => fileInputRef.current?.click()}
                  className="block w-full bg-white text-left disabled:opacity-60"
                  aria-label="Replace QR image"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={displayQrUrl}
                    alt="Uploaded payment QR"
                    className="mx-auto aspect-square w-full max-w-[13.5rem] object-contain p-3"
                  />
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={clearQr}
                  aria-label="Remove QR image"
                  className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-full bg-slate-950/80 text-slate-200 ring-1 ring-slate-700 hover:bg-slate-900 hover:text-white disabled:opacity-50"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
                <p className="truncate border-t border-slate-800/80 bg-slate-950/80 px-3 py-2 text-xs text-slate-400">
                  {form.qrFile?.name ?? "Click to replace"}
                </p>
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => fileInputRef.current?.click()}
                className="flex aspect-square w-full max-w-[13.5rem] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-4 text-center transition-colors hover:border-slate-500 hover:bg-slate-900/70 disabled:opacity-60"
              >
                <ImagePlus
                  className="size-6 text-slate-400"
                  aria-hidden="true"
                />
                <span className="text-sm font-medium text-slate-200">
                  Upload QR
                </span>
                <span className="text-xs leading-relaxed text-slate-500">
                  JPEG, PNG, WebP
                  <br />
                  up to 5 MB
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-auto grid shrink-0 grid-cols-2 gap-3 border-t border-slate-800 px-5 py-4 sm:px-6">
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          className="h-10 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={submitting}
          className="h-10 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
        >
          {submitting ? "Saving…" : isEdit ? "Save changes" : "Save"}
        </Button>
      </div>
    </form>
  )
}
