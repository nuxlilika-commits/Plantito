"use client"

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react"
import { Plus, WalletCards } from "lucide-react"
import { toast } from "sonner"

import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"
import {
  PAYMENT_KIND_OPTIONS as EWALLET_KIND_OPTIONS,
  type PaymentKind,
} from "@/lib/mock/payment-modes"
import {
  APP_DATA_UPDATED_EVENT,
  addUserPayoutMethod,
  loadUserPayoutMethods,
} from "@/lib/supabase/data"
import { cn } from "cn"

type Ewallet = Awaited<ReturnType<typeof loadUserPayoutMethods>>[number]

function formatAccountNumber(value: string) {
  const digits = value.replace(/\D/g, "")
  if (digits.length <= 4) return digits
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`
  if (digits.length <= 11) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  }
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim()
}

export default function UserEWalletsPage() {
  const [ewallets, setEwallets] = useState<Ewallet[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [newKind, setNewKind] = useState<PaymentKind>("gcash")
  const [newAccountName, setNewAccountName] = useState("")
  const [newAccountNumber, setNewAccountNumber] = useState("")
  const [saving, setSaving] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const next = await loadUserPayoutMethods()
      setEwallets(next)
      setError(null)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load e-wallets.",
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refresh)
    window.addEventListener("focus", refresh)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refresh)
    return () => {
      window.removeEventListener("focus", refresh)
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refresh)
    }
  }, [refresh])

  async function onAddEwallet(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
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
      setAdding(false)
      await refresh()
    } catch (err) {
      toast.error("Check e-wallet details", {
        description:
          err instanceof Error
            ? err.message
            : "Account name and a valid account number are required.",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <UserPageFrame
      gap="none"
      withBottomNav={false}
      bodyClassName="!px-0 !pt-0"
      header={
        <ProfileChromeHeader
          title="My e-wallets"
          backHref="/user/profile"
          backLabel="Back to profile"
          right={
            <button
              type="button"
              onClick={() => setAdding((open) => !open)}
              aria-label={adding ? "Close add form" : "Add e-wallet"}
              className="inline-flex size-10 items-center justify-center rounded-full text-slate-950/85 transition-colors hover:bg-slate-950/10"
            >
              <Plus className="size-5" aria-hidden />
            </button>
          }
        />
      }
    >
      <div className="flex flex-1 flex-col gap-4 px-5 pt-5 pb-8">
        <p className="text-xs leading-relaxed text-slate-500">
          Saved payout destinations for withdrawals to GCash, Maya, or bank.
        </p>

        {adding ? (
          <form
            onSubmit={onAddEwallet}
            className="space-y-2.5 rounded-2xl bg-slate-800/70 px-3.5 py-3"
          >
            <div className="grid grid-cols-3 gap-1.5">
              {EWALLET_KIND_OPTIONS.map((option) => {
                const selectedKind = newKind === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setNewKind(option.value)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors",
                      selectedKind
                        ? "bg-lime-400 text-slate-950"
                        : "bg-slate-950/40 text-slate-400 hover:text-slate-200",
                    )}
                  >
                    <span className="flex size-11 items-center justify-center rounded-xl bg-white">
                      <PaymentModeIcon kind={option.value} size="md" />
                    </span>
                    {option.label}
                  </button>
                )
              })}
            </div>
            <Input
              id="ew-name"
              value={newAccountName}
              onChange={(event) => setNewAccountName(event.target.value)}
              placeholder="Account name"
              className="h-10 border-0 bg-slate-950/45 text-slate-50 shadow-none focus-visible:ring-1 focus-visible:ring-lime-400/40"
            />
            <Input
              id="ew-number"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="tel"
              value={newAccountNumber}
              onChange={(event) =>
                setNewAccountNumber(event.target.value.replace(/\D/g, ""))
              }
              placeholder="Mobile number"
              className="h-10 border-0 bg-slate-950/45 font-mono text-slate-50 shadow-none focus-visible:ring-1 focus-visible:ring-lime-400/40"
            />
            <Button
              type="submit"
              disabled={saving}
              className="h-10 w-full bg-lime-400 font-medium text-slate-950 hover:bg-lime-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save e-wallet"}
            </Button>
          </form>
        ) : null}

        {loading ? (
          <p className="rounded-2xl bg-slate-800/50 px-4 py-6 text-center text-sm text-slate-500">
            Loading e-wallets…
          </p>
        ) : error ? (
          <p
            className="rounded-2xl bg-rose-400/10 px-4 py-3.5 text-sm text-rose-200"
            role="alert"
          >
            {error}
          </p>
        ) : ewallets.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-slate-800/50 px-4 py-8 text-center">
            <WalletCards className="size-5 text-slate-500" aria-hidden />
            <p className="text-sm font-medium text-slate-300">No e-wallet yet</p>
            <p className="text-xs text-slate-500">
              Add GCash, Maya, or bank for withdrawals.
            </p>
            {!adding ? (
              <Button
                type="button"
                onClick={() => setAdding(true)}
                className="mt-1 h-9 gap-1.5 bg-lime-400 px-3 text-xs font-semibold text-slate-950 hover:bg-lime-300"
              >
                <Plus className="size-3.5" aria-hidden />
                Add e-wallet
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="overflow-hidden rounded-2xl bg-slate-800/70">
            {ewallets.map((wallet, index) => (
              <li
                key={wallet.id}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-3",
                  index > 0 ? "border-t border-slate-700/60" : null,
                )}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white">
                  <PaymentModeIcon kind={wallet.kind} size="md" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-50">
                    {wallet.name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-400">
                    {wallet.accountName}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[11px] tabular-nums text-slate-500">
                    {formatAccountNumber(wallet.accountNumber)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </UserPageFrame>
  )
}
