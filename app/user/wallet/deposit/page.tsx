"use client"

import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WalletFundForm } from "@/components/user/wallet-fund-form"
import { useWalletState } from "@/hooks/use-wallet-state"

export default function WalletDepositPage() {
  const { wallet, loading, error } = useWalletState()

  return (
    <UserPageFrame
      withBottomNav={false}
      header={
        <UserPageHeader
          title="Deposit"
          description="Add funds to your deposit balance."
          backHref="/user/wallet"
          backLabel="Back to wallet"
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      {loading ? (
        <p className="text-sm text-slate-500">Loading wallet…</p>
      ) : error || !wallet ? (
        <p className="text-sm text-rose-300" role="alert">
          Could not load wallet: {error ?? "Wallet data is unavailable."}
        </p>
      ) : (
        <WalletFundForm available={wallet.deposit} />
      )}
    </UserPageFrame>
  )
}
