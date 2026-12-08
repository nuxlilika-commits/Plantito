"use client"

import { useSharedResource } from "@/hooks/use-shared-resource"
import { walletResource } from "@/lib/member-data-warm"

export function useWalletState() {
  const { data, error, loading, refresh } = useSharedResource(walletResource)

  return {
    wallet: data,
    loading,
    error,
    refresh: async () => {
      await refresh({ force: true })
    },
  }
}
