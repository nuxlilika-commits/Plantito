"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react"
import { useRouter } from "next/navigation"
import { ImagePlus, X } from "lucide-react"
import { toast } from "sonner"

import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  APP_DATA_UPDATED_EVENT,
  loadPaymentMethods,
  loadWalletRequestGate,
  requestDeposit,
  uploadDepositReceipt,
  type WalletRequestGate,
} from "@/lib/supabase/data"
import type { PaymentMode } from "@/lib/mock/payment-modes"
import { formatWalletGateMessage } from "@/lib/wallet-request-gate"
import { cn } from "cn"
import { useMemberStatus } from "@/components/user/member-status-context"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 2,
})

const MINIMUM_DEPOSIT_AMOUNT = 500

type WalletFundFormProps = {
  /** Available deposit balance shown for context. */
  available: number
}

/** Deposit form — withdrawals use `WithdrawalForm`. */
export function WalletFundForm({ available }: WalletFundFormProps) {
  const router = useRouter()
  const { canPerformActions } = useMemberStatus()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [amount, setAmount] = useState("")
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null)
  const [methods, setMethods] = useState<PaymentMode[]>([])
  const [methodId, setMethodId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [methodsError, setMethodsError] = useState<string | null>(null)
  const [requestGate, setRequestGate] = useState<WalletRequestGate | null>(null)

  const refreshMethods = useCallback(async () => {
    try {
      const next = await loadPaymentMethods()
      setMethods(next)
      setMethodsError(null)
      setMethodId((current) => {
        const stillActive = next.some(
          (item) => item.id === current && item.status === "active",
        )
        if (stillActive) return current
        return next.find((item) => item.status === "active")?.id ?? null
      })
    } catch (error) {
      setMethodsError(
        error instanceof Error ? error.message : "Unable to load payment methods.",
      )
    }
  }, [])

  const refreshGate = useCallback(async () => {
    try {
      setRequestGate(await loadWalletRequestGate("deposit"))
    } catch {
      setRequestGate(null)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshMethods)
    void Promise.resolve().then(refreshGate)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshMethods)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshGate)
    window.addEventListener("focus", refreshMethods)
    window.addEventListener("focus", refreshGate)
    return () => {
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshMethods)
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshGate)
      window.removeEventListener("focus", refreshMethods)
      window.removeEventListener("focus", refreshGate)
    }
  }, [refreshMethods, refreshGate])

  useEffect(() => {
    if (!requestGate || requestGate.secondsRemaining <= 0) return
    const timer = window.setInterval(() => {
      setRequestGate((current) => {
        if (!current || current.secondsRemaining <= 1) {
          return current
            ? {
                ...current,
                secondsRemaining: 0,
                canSubmit: current.pendingCount < current.maxPending,
              }
            : current
        }
        return {
          ...current,
          secondsRemaining: current.secondsRemaining - 1,
          canSubmit: false,
        }
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [requestGate?.secondsRemaining])

  useEffect(() => {
    if (!receiptFile) {
      setReceiptPreview(null)
      return
    }
    const url = URL.createObjectURL(receiptFile)
    setReceiptPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [receiptFile])

  const selected = useMemo(
    () => methods.find((item) => item.id === methodId) ?? null,
    [methods, methodId],
  )

  const parsed = Number(amount)
  const validAmount =
    Number.isFinite(parsed) && parsed >= MINIMUM_DEPOSIT_AMOUNT
  const gateMessage = requestGate ? formatWalletGateMessage(requestGate) : null
  const gateAllowsSubmit = requestGate?.canSubmit !== false
  const canSubmit =
    canPerformActions &&
    gateAllowsSubmit &&
    validAmount &&
    receiptFile != null &&
    !busy &&
    selected?.status === "active"

  const clearReceipt = useCallback(() => {
    setReceiptFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }, [])

  const resetForm = useCallback(() => {
    setAmount("")
    clearReceipt()
    setBusy(false)
  }, [clearReceipt])

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) resetForm()
    }
    window.addEventListener("pageshow", onPageShow)
    return () => window.removeEventListener("pageshow", onPageShow)
  }, [resetForm])

  function onReceiptSelected(file: File | null) {
    if (!file) {
      clearReceipt()
      return
    }
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/avif",
    ]
    if (!allowed.includes(file.type)) {
      toast.error("Unsupported image", {
        description: "Use JPEG, PNG, WebP, GIF, or AVIF.",
      })
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image too large", {
        description: "Receipt images must be 10 MB or smaller.",
      })
      return
    }
    setReceiptFile(file)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canPerformActions || !canSubmit || !selected || !receiptFile) return

    const submittedAmount = parsed
    const submittedMethodName = selected.name
    setBusy(true)
    try {
      const receiptUrl = await uploadDepositReceipt(receiptFile)
      await requestDeposit({
        amount: submittedAmount,
        paymentMethodId: selected.id,
        receiptUrl,
      })
    } catch (error) {
      const description =
        error instanceof Error ? error.message : "Please try again."
      toast.error("Deposit could not be submitted", {
        description: /failed to fetch/i.test(description)
          ? "Upload was interrupted. Try again on a stronger connection, or use a smaller receipt photo."
          : description,
      })
      void refreshMethods()
      void refreshGate()
      return
    } finally {
      setBusy(false)
    }

    resetForm()
    void refreshGate()
    toast.success("Deposit submitted", {
      description: `${pesoFormatter.format(submittedAmount)} via ${submittedMethodName}. Awaiting admin confirmation.`,
    })
    router.push("/user/wallet")
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {gateMessage ? (
        <p
          className="rounded-xl bg-amber-400/10 px-3 py-2.5 text-sm text-amber-100 ring-1 ring-amber-400/25"
          role="status"
        >
          {gateMessage}
        </p>
      ) : null}
      <div
        className={cn("space-y-5", !gateAllowsSubmit && "opacity-50")}
      >
      <fieldset
        disabled={!canPerformActions || !gateAllowsSubmit}
        className="min-w-0 space-y-5 border-0 p-0"
      >
      <div className="space-y-2">
        <label htmlFor="fund-amount" className="text-sm text-slate-400">
          Amount
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500">
            ₱
          </span>
          <Input
            id="fund-amount"
            inputMode="decimal"
            type="number"
            min={MINIMUM_DEPOSIT_AMOUNT}
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value)
              clearReceipt()
            }}
            className="h-12 border-slate-700 bg-slate-900/60 pl-8 text-base tabular-nums text-slate-50 placeholder:text-slate-600 focus-visible:border-slate-700 focus-visible:ring-0"
          />
        </div>
        <p className="text-xs text-slate-500">
          Deposit balance{" "}
          <span className="tabular-nums text-slate-300">
            {pesoFormatter.format(available)}
          </span>
        </p>
        <p className="text-xs text-slate-500">
          Minimum deposit: {pesoFormatter.format(MINIMUM_DEPOSIT_AMOUNT)}
        </p>
        {amount.trim() !== "" &&
        Number.isFinite(parsed) &&
        parsed < MINIMUM_DEPOSIT_AMOUNT ? (
          <p className="text-xs text-amber-300" role="status" aria-live="polite">
            Enter at least {pesoFormatter.format(MINIMUM_DEPOSIT_AMOUNT)} to
            continue.
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <p className="text-sm text-slate-400">Payment method</p>
        {methods.length === 0 ? (
          <p className="rounded-xl bg-slate-900/40 px-3 py-4 text-center text-sm text-slate-500 ring-1 ring-slate-800/80">
            {methodsError
              ? `Could not load payment methods: ${methodsError}`
              : "No payment modes configured yet."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {methods.map((option) => {
              const active = option.status === "active"
              const selectedOption = methodId === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={!active}
                  aria-disabled={!active}
                  title={active ? option.name : `${option.name} (unavailable)`}
                  onClick={() => {
                    if (!active) return
                    setMethodId(option.id)
                    clearReceipt()
                  }}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs font-medium ring-1 transition-colors",
                    !active &&
                      "cursor-not-allowed bg-slate-950/40 text-slate-600 ring-slate-800/70 opacity-55",
                    active &&
                      selectedOption &&
                      "bg-lime-400 text-slate-950 ring-lime-300/50",
                    active &&
                      !selectedOption &&
                      "bg-slate-900/50 text-slate-300 ring-slate-700/70 hover:bg-slate-800",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg bg-white shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)]",
                      !active && "bg-slate-200/80",
                    )}
                  >
                    <PaymentModeIcon
                      kind={option.kind}
                      size="sm"
                      className={cn(!active && "grayscale")}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{option.name}</span>
                    {!active ? (
                      <span className="mt-0.5 block text-[10px] font-normal tracking-wide text-slate-500 uppercase">
                        Off
                      </span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {selected?.status === "active" ? (
          <div className="space-y-3">
            <div className="space-y-3 rounded-xl bg-slate-900/40 p-3 ring-1 ring-slate-800/80 sm:p-4">
              {selected.qrImageUrl ? (
                <div className="overflow-hidden rounded-xl bg-white p-4 sm:p-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selected.qrImageUrl}
                    alt={`${selected.name} payment QR`}
                    className="mx-auto h-auto w-full max-h-[min(52svh,22rem)] object-contain"
                  />
                </div>
              ) : null}
              <div className="min-w-0 space-y-1.5">
                <p className="text-sm leading-relaxed text-slate-200">
                  {selected.accountName} · {selected.accountNumber}
                </p>
                {selected.instructions.trim() ? (
                  <p className="text-sm leading-relaxed text-slate-400">
                    {selected.instructions}
                  </p>
                ) : null}
                <p className="text-xs leading-relaxed text-slate-500">
                  Send the amount above to this account first. Then upload a
                  clear photo of your payment receipt. Your deposit balance is
                  credited after admin verification.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="deposit-receipt"
                className="text-sm text-slate-400"
              >
                Payment receipt
              </label>
              <input
                ref={fileInputRef}
                id="deposit-receipt"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                disabled={!validAmount || busy}
                className="sr-only"
                onChange={(event) =>
                  onReceiptSelected(event.target.files?.[0] ?? null)
                }
              />
              {receiptPreview ? (
                <div className="relative overflow-hidden rounded-xl bg-slate-900/60 ring-1 ring-slate-800/80">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={receiptPreview}
                    alt="Selected payment receipt"
                    className="max-h-56 w-full object-contain bg-slate-950/40"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={clearReceipt}
                    aria-label="Remove receipt image"
                    className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-full bg-slate-950/80 text-slate-200 ring-1 ring-slate-700 hover:bg-slate-900 hover:text-white disabled:opacity-50"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                  <p className="truncate border-t border-slate-800/80 px-3 py-2 text-xs text-slate-400">
                    {receiptFile?.name}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!validAmount || busy}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-4 py-8 text-center transition-colors",
                    validAmount
                      ? "hover:border-slate-500 hover:bg-slate-900/70"
                      : "cursor-not-allowed opacity-60",
                  )}
                >
                  <ImagePlus
                    className="size-7 text-slate-400"
                    aria-hidden
                  />
                  <span className="text-sm font-medium text-slate-200">
                    Upload receipt image
                  </span>
                  <span className="text-xs text-slate-500">
                    JPEG, PNG, WebP, GIF, or AVIF · up to 10 MB
                  </span>
                </button>
              )}
              <p
                id="deposit-receipt-help"
                className="text-xs text-slate-500"
              >
                {validAmount
                  ? "Required so admin can verify your transfer."
                  : `Enter at least ${pesoFormatter.format(MINIMUM_DEPOSIT_AMOUNT)} above to enable upload.`}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <Button
        type="submit"
        disabled={!canSubmit}
        className="h-11 w-full bg-lime-400 font-medium text-slate-950 hover:bg-lime-300 disabled:!cursor-not-allowed disabled:!bg-slate-700 disabled:!text-slate-400 disabled:opacity-100"
      >
        {busy ? "Submitting…" : "Submit for review"}
      </Button>
      </fieldset>
      </div>
    </form>
  )
}
