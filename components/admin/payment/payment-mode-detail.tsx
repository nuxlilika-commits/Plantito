"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import {
  paymentKindLabel,
  type PaymentKind,
} from "@/lib/mock/payment-modes"

function CopyValueButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  const trimmed = value.trim()
  if (!trimmed) return null

  async function copy() {
    try {
      await navigator.clipboard.writeText(trimmed)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={() => void copy()}
      aria-label={copied ? "Copied" : "Copy"}
      className="shrink-0 text-slate-500 hover:bg-transparent hover:text-slate-200"
    >
      {copied ? (
        <Check aria-hidden="true" className="size-3.5 text-lime-300" />
      ) : (
        <Copy aria-hidden="true" className="size-3.5" />
      )}
    </Button>
  )
}

export function PaymentModeDetail(props: {
  name: string
  kind: PaymentKind
  accountName: string
  accountNumber: string
  instructions: string
  qrImageUrl: string | null
  onClose: () => void
}) {
  const {
    name,
    kind,
    accountName,
    accountNumber,
    instructions,
    qrImageUrl,
    onClose,
  } = props

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-slate-800 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <PaymentModeIcon kind={kind} size="md" />
          <div className="min-w-0">
            <h2 className="truncate text-base font-medium text-slate-50">
              {name.trim() || "Payment mode"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {paymentKindLabel(kind)}
            </p>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
        {qrImageUrl ? (
          <div className="overflow-hidden rounded-2xl bg-white p-4 sm:p-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrImageUrl}
              alt={`QR code for ${name}`}
              className="mx-auto h-auto w-full max-h-[min(58svh,28rem)] object-contain"
            />
          </div>
        ) : (
          <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-950/80 px-4 py-12 text-center text-sm text-slate-500">
            No QR uploaded
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Account name</p>
              <p className="truncate text-sm text-slate-100">
                {accountName.trim() || "—"}
              </p>
            </div>
            {accountName.trim() ? (
              <CopyValueButton value={accountName} />
            ) : null}
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Account / mobile number</p>
              <p className="truncate text-sm text-slate-100 tabular-nums">
                {accountNumber.trim() || "—"}
              </p>
            </div>
            {accountNumber.trim() ? (
              <CopyValueButton value={accountNumber} />
            ) : null}
          </div>
          {instructions.trim() ? (
            <p className="text-sm leading-relaxed text-slate-400">
              {instructions.trim()}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-auto shrink-0 border-t border-slate-800 px-5 py-4 sm:px-6">
        <Button
          type="button"
          variant="outline"
          className="h-10 w-full border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
          onClick={onClose}
        >
          Close
        </Button>
      </div>
    </div>
  )
}
