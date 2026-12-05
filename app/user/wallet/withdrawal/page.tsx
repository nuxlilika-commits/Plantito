"use client"

import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { WithdrawalForm } from "@/components/user/withdrawal-form"

export default function WalletWithdrawalPage() {
  return (
    <UserPageFrame
      withBottomNav={false}
      header={
        <UserPageHeader
          title="Withdraw"
          description="Move earnings to your e-wallet."
          backHref="/user/wallet"
          backLabel="Back to wallet"
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      <WithdrawalForm />
    </UserPageFrame>
  )
}
