"use client"

import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { WithdrawalForm } from "@/components/user/withdrawal-form"

export default function WalletWithdrawalPage() {
  return (
    <UserPageFrame
      gap="none"
      withBottomNav={false}
      bodyClassName="!px-0 !pt-0"
      header={
        <ProfileChromeHeader
          title="Withdraw Money"
          backHref="/user/wallet"
          backLabel="Back to My Wallet"
          right={null}
        />
      }
    >
      <div className="flex flex-1 flex-col px-5 pt-5 pb-8">
        <WithdrawalForm />
      </div>
    </UserPageFrame>
  )
}
