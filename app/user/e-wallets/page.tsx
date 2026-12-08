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
import { Label } from "@/components/ui/label"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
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
      gap="lg"
      withBottomNav={false}
      header={
        <UserPageHeader
          hideAvatar
          flush
          showBottomRule
          backHref="/user/profile"
          backLabel="Back to profile"
          title="My e-wallets"
        />
      }
    >
      <section className="space-y-4" aria-labelledby="ewallets-heading">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="ewallets-heading"
              className="text-sm font-semibold text-slate-100"
            >
              Saved destinations
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Used when you withdraw earnings to GCash, Maya, or a bank account.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setAdding((open) => !open)}
            className="h-9 shrink-0 gap-1.5 bg-lime-400 px-3 text-xs font-semibold text-slate-950 hover:bg-lime-300"
          >
            <Plus className="size-3.5" aria-hidden />
            {adding ? "Close" : "Add"}
          </Button>
        </div>

        {adding ? (
          <form
            onSubmit={onAddEwallet}
            className="space-y-3 rounded-xl bg-slate-800/45 p-4 ring-1 ring-slate-700/50"
          >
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
              type="submit"
              disabled={saving}
              className="h-10 w-full bg-cyan-400 font-medium text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save e-wallet"}
            </Button>
          </form>
        ) : null}

        {loading ? (
          <p className="rounded-xl bg-slate-800/40 px-4 py-6 text-center text-sm text-slate-500 ring-1 ring-slate-800/80">
            Loading e-wallets…
          </p>
        ) : error ? (
          <p
            className="rounded-xl bg-rose-400/10 px-4 py-4 text-sm text-rose-200 ring-1 ring-rose-400/25"
            role="alert"
          >
            {error}
          </p>
        ) : ewallets.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-slate-800/40 px-4 py-8 text-center ring-1 ring-slate-800/80">
            <WalletCards className="size-6 text-slate-500" aria-hidden />
            <p className="text-sm font-medium text-slate-300">No e-wallet yet</p>
            <p className="text-xs text-slate-500">
              Add GCash, Maya, or a bank account to receive cash outs.
            </p>
            {!adding ? (
              <Button
                type="button"
                onClick={() => setAdding(true)}
                className="mt-2 h-9 gap-1.5 bg-lime-400 px-3 text-xs font-semibold text-slate-950 hover:bg-lime-300"
              >
                <Plus className="size-3.5" aria-hidden />
                Add e-wallet
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-2">
            {ewallets.map((wallet) => (
              <li
                key={wallet.id}
                className="flex items-center gap-3 rounded-xl bg-slate-800/45 px-3 py-3 ring-1 ring-slate-700/50"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)]">
                  <PaymentModeIcon kind={wallet.kind} size="sm" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-100">
                    {wallet.name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">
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
      </section>
    </UserPageFrame>
  )
}
