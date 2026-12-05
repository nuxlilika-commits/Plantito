"use client"

import { useWalletState } from "@/hooks/use-wallet-state"

export function useWalletTransactions() {
  const { wallet, loading, error, refresh } = useWalletState()
  return {
    transactions: loading ? null : (wallet?.transactions ?? null),
    error,
    refresh,
  }
}
