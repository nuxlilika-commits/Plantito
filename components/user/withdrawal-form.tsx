"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, Info, Loader2, WalletCards } from "lucide-react"
import { toast } from "sonner"

import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { UserFlowSteps } from "@/components/user/user-flow-steps"
import { useWalletState } from "@/hooks/use-wallet-state"
import {
  APP_DATA_UPDATED_EVENT,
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

  const flowStep = !validAmount || exceeds ? 1 : !selected ? 2 : 3

  function setQuickAmount(fraction: number) {
    if (available <= 0) return
    const next = Number((available * fraction).toFixed(2))
    setAmount(String(next))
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
        className="flex items-center justify-center gap-2.5 rounded-2xl bg-slate-800/70 px-4 py-5 text-center"
        role="status"
        aria-live="polite"
      >
        <Loader2
          className="size-4 shrink-0 animate-spin text-lime-300"
          aria-hidden="true"
        />
        <p className="text-sm text-slate-300">Checking availability…</p>
      </div>
    )
  }

  if (scheduleError || !withdrawalSchedule) {
    return (
      <div
        className="rounded-2xl bg-rose-400/10 px-4 py-3.5 text-sm text-rose-200"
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
      <header className="space-y-1">
        <h1 className="user-page-title text-slate-50">Cash out earnings</h1>
        <p className="user-page-lead">
          Withdraw from your earnings only. Choose an amount and where to send
          it.
        </p>
      </header>

      <UserFlowSteps
        current={flowStep}
        steps={[
          { label: "Amount" },
          { label: "E-wallet" },
          { label: "Request" },
        ]}
      />

      {availabilityNotice ? (
        <section
          className="flex gap-2.5 rounded-2xl bg-amber-400/10 px-3.5 py-3.5 text-base text-amber-100"
          role="status"
          aria-label="Withdrawal notice"
        >
          <Info className="mt-0.5 size-5 shrink-0 text-amber-300" aria-hidden />
          <p className="text-amber-100/90">{availabilityNotice}</p>
        </section>
      ) : null}
      {gateMessage ? (
        <p
          className="rounded-2xl bg-amber-400/10 px-3.5 py-3 text-base text-amber-100"
          role="status"
        >
          {gateMessage}
        </p>
      ) : null}

      <fieldset
        disabled={
          !canPerformActions ||
          !isAvailableToday ||
          !gateAllowsSubmit ||
          scheduleLoading
        }
        className={cn(
          "min-w-0 space-y-5 border-0 p-0",
          (!isAvailableToday || !gateAllowsSubmit) && "opacity-50",
        )}
      >
        {walletError || methodsError ? (
          <p className="text-base text-rose-300" role="alert">
            Could not load withdrawal details: {walletError ?? methodsError}
          </p>
        ) : null}

        <section
          aria-label="Withdrawable earnings"
          className="overflow-hidden rounded-2xl bg-slate-800/70 px-4 py-4"
        >
          <p className="text-sm font-semibold text-slate-200">
            Available to withdraw
          </p>
          <p className="mt-1.5 text-3xl font-semibold tracking-tight text-lime-300 tabular-nums">
            {pesoFormatter.format(available)}
          </p>
          <p className="mt-1.5 text-sm text-slate-400">
            From earnings only — not from your deposit balance
          </p>
        </section>

        <section className="overflow-hidden rounded-2xl bg-slate-800/70 px-4 py-4">
          <div className="flex items-end justify-between gap-3">
            <Label
              htmlFor="withdraw-amount"
              className="text-sm font-semibold text-slate-200"
            >
              Step 1 · How much to withdraw?
            </Label>
            {available > 0 ? (
              <button
                type="button"
                onClick={() => setQuickAmount(1)}
                className="min-h-10 px-2 text-sm font-semibold text-lime-300 hover:text-lime-200"
              >
                Use max
              </button>
            ) : null}
          </div>

          <div className="relative mt-2">
            <span className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 text-lg font-medium text-slate-400">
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
                "h-14 border-0 bg-transparent px-0 pl-6 text-2xl font-semibold tabular-nums text-slate-50 shadow-none placeholder:text-slate-600 focus-visible:ring-0",
                exceeds && "text-rose-300",
              )}
            />
          </div>

          {exceeds ? (
            <p className="mt-1.5 text-sm text-rose-300" role="alert">
              Maximum is {pesoFormatter.format(available)}
            </p>
          ) : (
            <div className="mt-3 flex gap-2">
              {QUICK_AMOUNTS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={available <= 0}
                  onClick={() => setQuickAmount(chip.fraction)}
                  className="min-h-11 flex-1 rounded-xl bg-slate-950/40 px-2 py-2 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-950/70 hover:text-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 overflow-hidden rounded-2xl bg-slate-800/70 px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-200">
              Step 2 · Where should we send it?
            </p>
            <Link
              href="/user/e-wallets"
              className="min-h-10 inline-flex items-center text-sm font-semibold text-lime-300 hover:text-lime-200"
            >
              Manage
            </Link>
          </div>

          {methodsLoading ? (
            <p className="rounded-xl bg-slate-950/40 px-3 py-5 text-center text-base text-slate-400">
              Loading e-wallets…
            </p>
          ) : ewallets.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-950/40 px-3 py-5 text-center">
              <WalletCards className="size-6 text-slate-400" aria-hidden />
              <p className="text-base font-semibold text-slate-200">
                No e-wallet yet
              </p>
              <p className="text-sm text-slate-400">
                Add one in My e-wallets first.
              </p>
              <Link
                href="/user/e-wallets"
                className="mt-1 min-h-11 inline-flex items-center text-sm font-semibold text-lime-300 hover:text-lime-200"
              >
                Go to My e-wallets
              </Link>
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
                        "flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                        selectedOption
                          ? "bg-lime-400 text-slate-950"
                          : "bg-slate-950/40 text-slate-200 hover:bg-slate-950/70",
                      )}
                    >
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white">
                        <PaymentModeIcon kind={option.kind} size="md" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold">
                          {option.name}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 block truncate font-mono text-sm tabular-nums",
                            selectedOption ? "text-slate-800" : "text-slate-400",
                          )}
                        >
                          {formatAccountNumber(option.accountNumber)}
                        </span>
                      </span>
                      {selectedOption ? (
                        <Check
                          className="size-5 shrink-0"
                          strokeWidth={2.5}
                          aria-hidden
                        />
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <Button
          type="submit"
          disabled={!canSubmit}
          className="h-14 w-full bg-lime-400 text-base font-semibold text-slate-950 hover:bg-lime-300 disabled:!cursor-not-allowed disabled:!bg-slate-700 disabled:!text-slate-400 disabled:opacity-100"
        >
          {busy
            ? "Submitting…"
            : selected && validAmount && !exceeds
              ? `Step 3 · Request ${pesoFormatter.format(parsed)}`
              : "Step 3 · Request withdrawal"}
        </Button>
      </fieldset>
    </form>
  )
}
