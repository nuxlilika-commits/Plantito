"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import type { Deposit } from "@/lib/mock/deposits"
import type { Withdrawal } from "@/lib/mock/withdrawals"
import {
  APP_DATA_UPDATED_EVENT,
  loadDepositRequests,
  loadWithdrawalRequests,
} from "@/lib/supabase/data"

type AdminQueueContextValue = {
  deposits: Deposit[]
  withdrawals: Withdrawal[]
  error: string | null
  refresh: () => Promise<void>
  pendingDepositCount: number
  pendingWithdrawalCount: number
}

const AdminQueueContext = createContext<AdminQueueContextValue | null>(null)

export function AdminQueueProvider({ children }: { children: ReactNode }) {
  const [deposits, setDeposits] = useState<Deposit[]>([])
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const [nextDeposits, nextWithdrawals] = await Promise.all([
        loadDepositRequests(),
        loadWithdrawalRequests(),
      ])
      setDeposits(nextDeposits)
      setWithdrawals(nextWithdrawals)
      setError(null)
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load admin request queues.",
      )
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

  const pendingDepositCount = useMemo(
    () => deposits.filter((deposit) => deposit.status === "pending").length,
    [deposits],
  )
  const pendingWithdrawalCount = useMemo(
    () => withdrawals.filter((withdrawal) => withdrawal.status === "pending")
      .length,
    [withdrawals],
  )

  const value = useMemo(
    () => ({
      deposits,
      withdrawals,
      error,
      refresh,
      pendingDepositCount,
      pendingWithdrawalCount,
    }),
    [
      deposits,
      withdrawals,
      error,
      refresh,
      pendingDepositCount,
      pendingWithdrawalCount,
    ],
  )

  return (
    <AdminQueueContext.Provider value={value}>
      {children}
    </AdminQueueContext.Provider>
  )
}

export function useAdminQueue() {
  const context = useContext(AdminQueueContext)
  if (!context) {
    throw new Error("useAdminQueue must be used within AdminQueueProvider")
  }
  return context
}
