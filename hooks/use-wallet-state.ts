"use client"

import { useCallback, useEffect, useState } from "react"

import {
  APP_DATA_UPDATED_EVENT,
  loadWalletState,
  type AuthenticatedWalletState,
} from "@/lib/supabase/data"

type WalletLoadState = {
  wallet: AuthenticatedWalletState | null
  loading: boolean
  error: string | null
}

export function useWalletState() {
  const [state, setState] = useState<WalletLoadState>({
    wallet: null,
    loading: true,
    error: null,
  })

  const refresh = useCallback(async () => {
    try {
      const wallet = await loadWalletState()
      setState({ wallet, loading: false, error: null })
    } catch (error) {
      setState({
        wallet: null,
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to load your wallet.",
      })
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

  return { ...state, refresh }
}
