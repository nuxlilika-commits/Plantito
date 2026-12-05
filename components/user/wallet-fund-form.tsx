"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  APP_DATA_UPDATED_EVENT,
  loadPaymentMethods,
  requestDeposit,
} from "@/lib/supabase/data"
import type { PaymentMode } from "@/lib/mock/payment-modes"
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
  const [amount, setAmount] = useState("")
  const [reference, setReference] = useState("")
  const [methods, setMethods] = useState<PaymentMode[]>([])
  const [methodId, setMethodId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [methodsError, setMethodsError] = useState<string | null>(null)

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

  useEffect(() => {
    void Promise.resolve().then(refreshMethods)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshMethods)
    window.addEventListener("focus", refreshMethods)
    return () => {
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshMethods)
      window.removeEventListener("focus", refreshMethods)
    }
  }, [refreshMethods])

  const selected = useMemo(
    () => methods.find((item) => item.id === methodId) ?? null,
    [methods, methodId],
  )

  const parsed = Number(amount)
  const validAmount =
    Number.isFinite(parsed) && parsed >= MINIMUM_DEPOSIT_AMOUNT
  const canSubmit =
    canPerformActions &&
    validAmount &&
    reference.trim().length > 0 &&
    !busy &&
    selected?.status === "active"

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canPerformActions || !canSubmit || !selected) return

    setBusy(true)
    try {
      await requestDeposit({
        amount: parsed,
        paymentMethodId: selected.id,
        reference: reference.trim(),
      })
    } catch (error) {
      toast.error("Deposit could not be submitted", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      void refreshMethods()
      return
    } finally {
      setBusy(false)
    }

    toast.success("Deposit submitted", {
      description: `${pesoFormatter.format(parsed)} via ${selected.name}. Awaiting admin confirmation.`,
    })
    router.push("/user/wallet")
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <fieldset
        disabled={!canPerformActions}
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
              setReference("")
            }}
            className="h-12 border-slate-700 bg-slate-900/60 pl-8 font-mono text-base tabular-nums text-slate-50 placeholder:text-slate-600 focus-visible:border-slate-700 focus-visible:ring-0"
          />
        </div>
        <p className="text-xs text-slate-500">
          Deposit balance{" "}
          <span className="font-mono text-slate-300">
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
                    setReference("")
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
            <div className="space-y-1">
              <p className="text-xs leading-relaxed text-slate-300">
                {selected.accountName} · {selected.accountNumber}
              </p>
              <p className="text-xs leading-relaxed text-slate-500">
                Send the amount above to this account first. Then enter the
                transaction reference from your payment provider. Your deposit
                balance is credited after admin verification.
              </p>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="deposit-reference"
                className="text-sm text-slate-400"
              >
                Transaction reference
              </label>
              <Input
                id="deposit-reference"
                name="reference"
                autoComplete="off"
                required
                disabled={!validAmount}
                placeholder="Enter reference number…"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                aria-describedby="deposit-reference-help"
                className="h-11 border-slate-700 bg-slate-900/60 text-slate-50 placeholder:text-slate-600 focus-visible:border-slate-700 focus-visible:ring-0 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-950/40 disabled:text-slate-500 disabled:opacity-60 disabled:placeholder:text-slate-700"
              />
              <p
                id="deposit-reference-help"
                className="text-xs text-slate-500"
              >
                {validAmount
                  ? "Required to help verify your transfer."
                  : `Enter at least ${pesoFormatter.format(MINIMUM_DEPOSIT_AMOUNT)} above to enable this field.`}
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
    </form>
  )
}
