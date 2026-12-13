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
import { UserFlowSteps } from "@/components/user/user-flow-steps"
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

  const flowStep = !validAmount
    ? 1
    : selected?.status !== "active"
      ? 2
      : receiptFile == null
        ? 3
        : 4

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
      <header className="space-y-1">
        <h1 className="user-page-title text-slate-50">Add money</h1>
        <p className="user-page-lead">
          Send payment, then upload your receipt so we can credit your wallet.
        </p>
      </header>

      <UserFlowSteps
        current={flowStep}
        steps={[
          { label: "Amount" },
          { label: "Pay via" },
          { label: "Receipt" },
          { label: "Submit" },
        ]}
      />

      {gateMessage ? (
        <p
          className="rounded-xl bg-amber-400/10 px-3 py-3 text-base text-amber-100 ring-1 ring-amber-400/25"
          role="status"
        >
          {gateMessage}
        </p>
      ) : null}

      <fieldset
        disabled={!canPerformActions || !gateAllowsSubmit}
        className={cn(
          "min-w-0 space-y-5 border-0 p-0",
          !gateAllowsSubmit && "opacity-50",
        )}
      >
        <div className="overflow-hidden rounded-2xl bg-slate-800/70 px-4 py-4">
          <label
            htmlFor="fund-amount"
            className="text-sm font-semibold text-slate-200"
          >
            Step 1 · How much to add?
          </label>
          <div className="relative mt-2">
            <span className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 text-lg font-medium text-slate-400">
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
              className="h-14 border-0 bg-transparent px-0 pl-6 text-2xl font-semibold tabular-nums text-slate-50 shadow-none placeholder:text-slate-600 focus-visible:ring-0"
            />
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Wallet balance{" "}
            <span className="tabular-nums text-slate-200">
              {pesoFormatter.format(available)}
            </span>
            <span className="mx-1.5 text-slate-600" aria-hidden>
              ·
            </span>
            Minimum {pesoFormatter.format(MINIMUM_DEPOSIT_AMOUNT)}
          </p>
          {amount.trim() !== "" &&
          Number.isFinite(parsed) &&
          parsed < MINIMUM_DEPOSIT_AMOUNT ? (
            <p
              className="mt-1.5 text-sm text-amber-300"
              role="status"
              aria-live="polite"
            >
              Enter at least {pesoFormatter.format(MINIMUM_DEPOSIT_AMOUNT)}.
            </p>
          ) : null}
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-slate-200">
            Step 2 · Choose how to pay
          </p>
          {methods.length === 0 ? (
            <p className="rounded-2xl bg-slate-800/50 px-3 py-5 text-center text-sm text-slate-500">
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
                    title={
                      active ? option.name : `${option.name} (unavailable)`
                    }
                    onClick={() => {
                      if (!active) return
                      setMethodId(option.id)
                      clearReceipt()
                    }}
                    className={cn(
                      "flex min-h-14 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors",
                      !active &&
                        "cursor-not-allowed bg-slate-800/40 text-slate-600 opacity-55",
                      active &&
                        selectedOption &&
                        "bg-lime-400 text-slate-950",
                      active &&
                        !selectedOption &&
                        "bg-slate-800/70 text-slate-200 hover:bg-slate-800",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-12 shrink-0 items-center justify-center rounded-xl bg-white",
                        !active && "bg-slate-200/80",
                      )}
                    >
                      <PaymentModeIcon
                        kind={option.kind}
                        size="md"
                        className={cn(!active && "grayscale")}
                      />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{option.name}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {selected?.status === "active" ? (
          <div className="space-y-3">
            <div className="space-y-3 rounded-2xl bg-slate-800/70 p-3.5">
              {selected.qrImageUrl ? (
                <div className="overflow-hidden rounded-xl bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selected.qrImageUrl}
                    alt={`${selected.name} payment QR`}
                    className="mx-auto h-auto w-full max-h-[min(40svh,16rem)] object-contain"
                  />
                </div>
              ) : null}
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-slate-100">
                  {selected.accountName}
                </p>
                <p className="font-mono text-sm tabular-nums text-slate-300">
                  {selected.accountNumber}
                </p>
                {selected.instructions.trim() ? (
                  <p className="pt-1 text-xs leading-relaxed text-slate-500">
                    {selected.instructions}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="deposit-receipt"
                className="text-sm font-semibold text-slate-200"
              >
                Step 3 · Upload your payment receipt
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
                <div className="relative overflow-hidden rounded-2xl bg-slate-800/70">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={receiptPreview}
                    alt="Selected payment receipt"
                    className="max-h-44 w-full bg-slate-950/40 object-contain"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={clearReceipt}
                    aria-label="Remove receipt image"
                    className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-full bg-slate-950/80 text-slate-200 hover:bg-slate-900 hover:text-white disabled:opacity-50"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!validAmount || busy}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "flex min-h-16 w-full items-center justify-center gap-2.5 rounded-2xl border border-dashed border-slate-700 bg-slate-800/40 px-4 py-5 text-center transition-colors",
                    validAmount
                      ? "hover:border-slate-500 hover:bg-slate-800/70"
                      : "cursor-not-allowed opacity-60",
                  )}
                >
                  <ImagePlus className="size-6 text-slate-400" aria-hidden />
                  <span className="text-base font-semibold text-slate-100">
                    {validAmount
                      ? "Upload receipt photo"
                      : `Enter ₱${MINIMUM_DEPOSIT_AMOUNT}+ first`}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : null}

        <Button
          type="submit"
          disabled={!canSubmit}
          className="h-14 w-full bg-lime-400 text-base font-semibold text-slate-950 hover:bg-lime-300 disabled:!cursor-not-allowed disabled:!bg-slate-700 disabled:!text-slate-400 disabled:opacity-100"
        >
          {busy ? "Submitting…" : "Step 4 · Submit for review"}
        </Button>
      </fieldset>
    </form>
  )
}
