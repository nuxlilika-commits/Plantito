import { Bell } from "lucide-react"

import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"

export default function NotificationsPage() {
  return (
    <UserPageFrame
      gap="none"
      withBottomNav={false}
      bodyClassName="!px-0 !pt-0"
      header={
        <ProfileChromeHeader
          title="Notifications"
          backHref="/user/home"
          backLabel="Back"
          right={null}
        />
      }
    >
      <div className="flex flex-1 flex-col px-5 pt-5 pb-8">
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-slate-800/50 px-4 py-10 text-center">
          <Bell className="size-6 text-slate-500" aria-hidden />
          <p className="text-sm font-medium text-slate-300">
            No notifications yet
          </p>
        </div>
      </div>
    </UserPageFrame>
  )
}
