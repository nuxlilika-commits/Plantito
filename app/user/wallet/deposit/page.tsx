"use client"

import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { WalletFundForm } from "@/components/user/wallet-fund-form"
import { useWalletState } from "@/hooks/use-wallet-state"

export default function WalletDepositPage() {
  const { wallet, loading, error } = useWalletState()

  return (
    <UserPageFrame
      gap="none"
      withBottomNav={false}
      bodyClassName="!px-0 !pt-0"
      header={
        <ProfileChromeHeader
          title="Deposit Money"
          backHref="/user/wallet"
          backLabel="Back to My Wallet"
          right={null}
        />
      }
    >
      <div className="flex flex-1 flex-col px-5 pt-5 pb-8">
        {loading ? (
          <p className="text-sm text-slate-500">Loading wallet…</p>
        ) : error || !wallet ? (
          <p className="text-sm text-rose-300" role="alert">
            Could not load wallet: {error ?? "Wallet data is unavailable."}
          </p>
        ) : (
          <WalletFundForm available={wallet.deposit} />
        )}
      </div>
    </UserPageFrame>
  )
}
