"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react"
import { useRouter } from "next/navigation"
import { Check, Info, Loader2, Plus, WalletCards } from "lucide-react"
import { toast } from "sonner"

import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  PAYMENT_KIND_OPTIONS as EWALLET_KIND_OPTIONS,
  type PaymentKind,
} from "@/lib/mock/payment-modes"
import { useWalletState } from "@/hooks/use-wallet-state"
import {
  APP_DATA_UPDATED_EVENT,
  addUserPayoutMethod,
  loadWithdrawalSchedule,
  loadUserPayoutMethods,
  loadWalletRequestGate,
  requestWithdrawal,
  type WalletRequestGate,
  type WithdrawalSchedule,
} from "@/lib/supabase/data"
import { formatWalletGateMessage } from "@/lib/wallet-request-gate"
import { cn } from "cn"
import { useMemberStatus } from "@/components/user/member-status-context"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 2,
})

const QUICK_AMOUNTS = [
  { label: "25%", fraction: 0.25 },
  { label: "50%", fraction: 0.5 },
  { label: "Max", fraction: 1 },
] as const

function formatAccountNumber(value: string) {
  const digits = value.replace(/\D/g, "")
  if (digits.length <= 4) return digits
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`
  if (digits.length <= 11) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  }
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim()
}

function getManilaDateAndWeekday(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "long",
  }).formatToParts(date)
  const year = parts.find((part) => part.type === "year")?.value ?? ""
  const month = parts.find((part) => part.type === "month")?.value ?? ""
  const day = parts.find((part) => part.type === "day")?.value ?? ""
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? ""

  return {
    date: `${year}-${month}-${day}`,
    weekday: weekday.toLowerCase(),
  }
}

export function WithdrawalForm() {
  const router = useRouter()
  const { canPerformActions } = useMemberStatus()
  const { wallet, loading: walletLoading, error: walletError } = useWalletState()
  const available = wallet?.earnings ?? 0
  const [amount, setAmount] = useState("")
  const [ewallets, setEwallets] = useState<
    Awaited<ReturnType<typeof loadUserPayoutMethods>>
  >([])
  const [ewalletId, setEwalletId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [methodsError, setMethodsError] = useState<string | null>(null)
  const [methodsLoading, setMethodsLoading] = useState(true)
  const [addingWallet, setAddingWallet] = useState(false)
  const [newKind, setNewKind] = useState<PaymentKind>("gcash")
  const [newAccountName, setNewAccountName] = useState("")
  const [newAccountNumber, setNewAccountNumber] = useState("")
  const [withdrawalSchedule, setWithdrawalSchedule] =
    useState<WithdrawalSchedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(true)
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [manilaToday, setManilaToday] = useState<{
    date: string
    weekday: string
  } | null>(null)
  const [requestGate, setRequestGate] = useState<WalletRequestGate | null>(null)

  useEffect(() => {
    const updateDate = () => setManilaToday(getManilaDateAndWeekday(new Date()))
    const initialUpdate = window.setTimeout(updateDate, 0)
    const interval = window.setInterval(updateDate, 60_000)
    return () => {
      window.clearTimeout(initialUpdate)
      window.clearInterval(interval)
    }
  }, [])

  const refreshSchedule = useCallback(async () => {
    setScheduleLoading(true)
    try {
      setWithdrawalSchedule(await loadWithdrawalSchedule())
      setScheduleError(null)
    } catch (error) {
      setScheduleError(
        error instanceof Error
          ? error.message
          : "Unable to load the withdrawal schedule.",
      )
    } finally {
      setScheduleLoading(false)
    }
  }, [])

  const refreshEwallets = useCallback(async () => {
    try {
      const next = await loadUserPayoutMethods()
      setEwallets(next)
      setMethodsError(null)
      setEwalletId((current) => {
        if (current && next.some((item) => item.id === current)) return current
        return next[0]?.id ?? null
      })
    } catch (error) {
      setMethodsError(
        error instanceof Error ? error.message : "Unable to load payout methods.",
      )
    } finally {
      setMethodsLoading(false)
    }
  }, [])

  const refreshGate = useCallback(async () => {
    try {
      setRequestGate(await loadWalletRequestGate("withdrawal"))
    } catch {
      setRequestGate(null)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshEwallets)
    void Promise.resolve().then(refreshSchedule)
    void Promise.resolve().then(refreshGate)
    window.addEventListener("focus", refreshEwallets)
    window.addEventListener("focus", refreshSchedule)
    window.addEventListener("focus", refreshGate)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshEwallets)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshSchedule)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshGate)
    return () => {
      window.removeEventListener("focus", refreshEwallets)
      window.removeEventListener("focus", refreshSchedule)
      window.removeEventListener("focus", refreshGate)
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshEwallets)
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshSchedule)
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshGate)
    }
  }, [refreshEwallets, refreshSchedule, refreshGate])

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

  const selected = useMemo(
    () => ewallets.find((item) => item.id === ewalletId) ?? null,
    [ewallets, ewalletId],
  )

  const isAvailableToday =
    withdrawalSchedule?.isOpen === true &&
    manilaToday !== null &&
    (withdrawalSchedule.mode === "everyday" ||
      (withdrawalSchedule.mode === "specific" &&
        withdrawalSchedule.availableWeekdays.some(
          (day) => day === manilaToday.weekday,
        )) ||
      (withdrawalSchedule.mode === "target" &&
        withdrawalSchedule.targetDate === manilaToday.date))
  const parsed = Number(amount)
  const validAmount = Number.isFinite(parsed) && parsed > 0
  const exceeds = validAmount && parsed > available
  const gateMessage = requestGate ? formatWalletGateMessage(requestGate) : null
  const gateAllowsSubmit = requestGate?.canSubmit !== false
  const canSubmit =
    canPerformActions &&
    gateAllowsSubmit &&
    isAvailableToday &&
    validAmount &&
    !busy &&
    !walletLoading &&
    !methodsLoading &&
    !exceeds &&
    Boolean(selected)

  function setQuickAmount(fraction: number) {
    if (available <= 0) return
    const next = Number((available * fraction).toFixed(2))
    setAmount(String(next))
  }

  async function onAddEwallet(event: FormEvent) {
    event.preventDefault()
    if (!canPerformActions || !isAvailableToday) return
    try {
      const wallet = await addUserPayoutMethod({
        kind: newKind,
        accountName: newAccountName,
        accountNumber: newAccountNumber,
      })
      toast.success("E-wallet saved", {
        description: `${wallet.name} · ${formatAccountNumber(wallet.accountNumber)}`,
      })
      setNewAccountName("")
      setNewAccountNumber("")
      setAddingWallet(false)
      await refreshEwallets()
      setEwalletId(wallet.id)
    } catch (error) {
      toast.error("Check e-wallet details", {
        description:
          error instanceof Error
            ? error.message
            : "Account name and a valid account number are required.",
      })
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canPerformActions) return
    if (scheduleLoading || !isAvailableToday) return
    if (!canSubmit || !selected) {
      if (exceeds) {
        toast.error("Amount too high", {
          description: `You can withdraw up to ${pesoFormatter.format(available)}.`,
        })
      } else if (!selected) {
        toast.error("Choose an e-wallet", {
          description: "Pick where your earnings should be sent.",
        })
      }
      return
    }

    setBusy(true)
    try {
      await requestWithdrawal({
        amount: parsed,
        payoutMethodId: selected.id,
      })
    } catch (error) {
      toast.error("Withdrawal could not be submitted", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      void refreshEwallets()
      void refreshGate()
      return
    } finally {
      setBusy(false)
    }

    void refreshGate()
    toast.success("Withdrawal requested", {
      description: `${pesoFormatter.format(parsed)} to ${selected.name} (${formatAccountNumber(selected.accountNumber)}). Held from earnings until approved.`,
    })
    router.push("/user/wallet")
    router.refresh()
  }

  if (scheduleLoading || !manilaToday) {
    return (
      <div
        className="flex items-center justify-center gap-3 rounded-xl bg-slate-800/90 px-4 py-6 text-center ring-1 ring-lime-400/25"
        role="status"
        aria-live="polite"
      >
        <Loader2
          className="size-5 shrink-0 animate-spin text-lime-300"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-slate-50">
          Checking withdrawal availability…
        </p>
      </div>
    )
  }

  if (scheduleError || !withdrawalSchedule) {
    return (
      <div
        className="rounded-xl bg-rose-400/10 px-4 py-4 text-sm text-rose-200 ring-1 ring-rose-400/25"
        role="alert"
      >
        Could not load withdrawal availability
        {scheduleError ? `: ${scheduleError}` : "."}
      </div>
    )
  }

  const availabilityNotice = !withdrawalSchedule.isOpen
    ? "Withdrawals are currently unavailable. Please check back later."
    : withdrawalSchedule.mode === "specific" && !isAvailableToday
      ? `Withdrawals are only available on ${withdrawalSchedule.availableWeekdays
          .map((day) => day[0].toUpperCase() + day.slice(1))
          .join(", ")}.`
      : withdrawalSchedule.mode === "target" && !isAvailableToday
        ? withdrawalSchedule.targetDate
          ? `Withdrawals are only available on ${new Intl.DateTimeFormat(
              "en-PH",
              { dateStyle: "full", timeZone: "UTC" },
            ).format(new Date(`${withdrawalSchedule.targetDate}T00:00:00Z`))}.`
          : "The withdrawal date has not been configured."
        : null

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {availabilityNotice ? (
        <section
          className="flex gap-3 rounded-xl bg-amber-400/10 px-4 py-4 text-sm text-amber-100 ring-1 ring-amber-300/25"
          role="status"
          aria-label="Withdrawal notice"
        >
          <Info className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden />
          <div>
            <p className="font-semibold">Notice</p>
            <p className="mt-1 text-amber-100/80">{availabilityNotice}</p>
          </div>
        </section>
      ) : null}
      {gateMessage ? (
        <p
          className="rounded-xl bg-amber-400/10 px-3 py-2.5 text-sm text-amber-100 ring-1 ring-amber-400/25"
          role="status"
        >
          {gateMessage}
        </p>
      ) : null}
      <div
        className={cn(
          "space-y-5",
          (!isAvailableToday || !gateAllowsSubmit) && "opacity-50",
        )}
      >
      <fieldset
        disabled={
          !canPerformActions ||
          !isAvailableToday ||
          !gateAllowsSubmit ||
          scheduleLoading
        }
        className="min-w-0 space-y-5 border-0 p-0"
      >
        {walletError || methodsError ? (
          <p className="text-sm text-rose-300" role="alert">
            Could not load withdrawal details:{" "}
            {walletError ?? methodsError}
          </p>
        ) : null}

      <section
        aria-label="Withdrawable earnings"
        className="overflow-hidden rounded-2xl bg-gradient-to-br from-lime-400/20 via-slate-800/80 to-slate-900/90 p-4 ring-1 ring-lime-400/20"
      >
        <p className="text-[11px] font-medium tracking-[0.16em] text-lime-300/90 uppercase">
          Available to withdraw
        </p>
        <p className="mt-2 text-[2rem] font-semibold leading-none tracking-tight text-slate-50 tabular-nums">
          {pesoFormatter.format(available)}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Taken from earnings only. Deposit balance stays for packages.
        </p>
      </section>

      <section className="space-y-3 rounded-2xl bg-slate-800/45 p-4 ring-1 ring-slate-700/50">
        <div className="flex items-end justify-between gap-3">
          <Label htmlFor="withdraw-amount" className="text-sm text-slate-200">
            Amount
          </Label>
          {available > 0 ? (
            <button
              type="button"
              onClick={() => setQuickAmount(1)}
              className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200"
            >
              Use max
            </button>
          ) : null}
        </div>

        <div className="relative">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500">
            ₱
          </span>
          <Input
            id="withdraw-amount"
            inputMode="decimal"
            type="number"
            min={1}
            step="0.01"
            placeholder="0.00"
            value={amount}
            aria-invalid={exceeds || undefined}
            onChange={(event) => setAmount(event.target.value)}
            className={cn(
              "h-12 border-slate-700 bg-slate-950/55 pl-8 text-lg tabular-nums text-slate-50 placeholder:text-slate-600 focus-visible:border-slate-600 focus-visible:ring-0",
              exceeds && "border-rose-400/70 focus-visible:border-rose-400/70",
            )}
          />
        </div>

        {exceeds ? (
          <p className="text-xs text-rose-300" role="alert">
            That amount is higher than your earnings (
            {pesoFormatter.format(available)}).
          </p>
        ) : (
          <div className="flex gap-2">
            {QUICK_AMOUNTS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={available <= 0}
                onClick={() => setQuickAmount(chip.fraction)}
                className="flex-1 rounded-lg bg-slate-950/50 px-2 py-2 text-xs font-medium text-slate-300 ring-1 ring-slate-700/70 transition-colors hover:bg-slate-900 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl bg-slate-800/45 p-4 ring-1 ring-slate-700/50">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-200">Select Wallet</p>
          </div>
          <button
            type="button"
            onClick={() => setAddingWallet((open) => !open)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-950/50 px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 ring-1 ring-slate-700/70 hover:bg-slate-900 hover:text-cyan-200"
          >
            <Plus className="size-3.5" aria-hidden />
            {addingWallet ? "Close" : "Add"}
          </button>
        </div>

        {addingWallet ? (
          <div className="space-y-3 rounded-xl bg-slate-950/55 p-3 ring-1 ring-slate-700/70">
            <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
              New e-wallet
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {EWALLET_KIND_OPTIONS.map((option) => {
                const selectedKind = newKind === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setNewKind(option.value)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-medium ring-1 transition-colors",
                      selectedKind
                        ? "bg-lime-400 text-slate-950 ring-lime-300/50"
                        : "bg-slate-900/60 text-slate-400 ring-slate-800 hover:text-slate-200",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 items-center justify-center rounded-lg bg-white",
                        !selectedKind && "opacity-90",
                      )}
                    >
                      <PaymentModeIcon kind={option.value} size="sm" />
                    </span>
                    {option.label}
                  </button>
                )
              })}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ew-name" className="text-xs text-slate-500">
                Account name
              </Label>
              <Input
                id="ew-name"
                value={newAccountName}
                onChange={(event) => setNewAccountName(event.target.value)}
                placeholder="Name registered on the e-wallet"
                className="h-10 border-slate-700 bg-slate-900/70 text-slate-50"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ew-number" className="text-xs text-slate-500">
                Mobile / account number
              </Label>
              <Input
                id="ew-number"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="tel"
                value={newAccountNumber}
                onChange={(event) =>
                  setNewAccountNumber(event.target.value.replace(/\D/g, ""))
                }
                placeholder="09175520148"
                className="h-10 border-slate-700 bg-slate-900/70 font-mono text-slate-50"
              />
              <p className="text-[11px] text-slate-500">Numbers only</p>
            </div>
            <Button
              type="button"
              onClick={onAddEwallet}
              className="h-10 w-full bg-cyan-400 font-medium text-slate-950 hover:bg-cyan-300"
            >
              Save e-wallet
            </Button>
          </div>
        ) : null}

        {methodsLoading ? (
          <p className="rounded-xl bg-slate-950/40 px-4 py-6 text-center text-sm text-slate-500 ring-1 ring-slate-800/80">
            Loading payout methods…
          </p>
        ) : ewallets.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-950/40 px-4 py-6 text-center ring-1 ring-slate-800/80">
            <WalletCards className="size-6 text-slate-500" aria-hidden />
            <p className="text-sm font-medium text-slate-300">No e-wallet yet</p>
            <p className="text-xs text-slate-500">
              Add GCash, Maya, or a bank account to receive cash outs.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {ewallets.map((option) => {
              const selectedOption = ewalletId === option.id
              return (
                <li key={option.id}>
                  <button
                    type="button"
                    onClick={() => setEwalletId(option.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left ring-1 transition-colors",
                      selectedOption
                        ? "bg-lime-400/95 text-slate-950 ring-lime-300/60"
                        : "bg-slate-950/45 text-slate-200 ring-slate-700/70 hover:bg-slate-900/70",
                    )}
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)]">
                      <PaymentModeIcon kind={option.kind} size="sm" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {option.name}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 block truncate text-xs",
                          selectedOption ? "text-slate-800" : "text-slate-500",
                        )}
                      >
                        {option.accountName}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 block truncate font-mono text-[11px] tabular-nums",
                          selectedOption ? "text-slate-700" : "text-slate-500",
                        )}
                      >
                        {formatAccountNumber(option.accountNumber)}
                      </span>
                    </span>
                    {selectedOption ? (
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-950/15">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className="flex gap-2.5 rounded-xl bg-slate-900/45 px-3.5 py-3 text-xs leading-relaxed text-slate-400 ring-1 ring-slate-800/80">
        <Info className="mt-0.5 size-3.5 shrink-0 text-cyan-300/90" aria-hidden />
        <p>
          Earnings are held when you submit. Funds release to your e-wallet after
          admin approval. Rejected requests return the amount to earnings.
        </p>
      </div>

      {selected && validAmount && !exceeds ? (
        <p className="text-center text-xs text-slate-500">
          Sending{" "}
          <span className="tabular-nums text-slate-300">
            {pesoFormatter.format(parsed)}
          </span>{" "}
          to {selected.name}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={!canSubmit}
        className="h-12 w-full bg-lime-400 text-base font-semibold text-slate-950 hover:bg-lime-300 disabled:!cursor-not-allowed disabled:!bg-slate-700 disabled:!text-slate-400 disabled:opacity-100"
      >
        {busy ? "Submitting…" : "Request withdrawal"}
      </Button>
      </fieldset>
      </div>
    </form>
  )
}
