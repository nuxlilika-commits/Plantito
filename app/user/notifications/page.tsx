"use client"

import { Bell } from "lucide-react"

import { MemberNotificationsList } from "@/components/user/member-notifications-list"
import { ProfileChromeHeader } from "@/components/user/profile-chrome-header"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { useMemberNotifications } from "@/hooks/use-member-notifications"

export default function NotificationsPage() {
  const { items, unreadIds, unreadCount, markAllAsRead, loading, error } =
    useMemberNotifications()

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
      <div className="flex flex-1 flex-col px-4 pt-4 pb-8">
        {error ? (
          <p className="px-3 py-6 text-center text-sm text-rose-300" role="alert">
            Could not load notifications.
          </p>
        ) : loading && items.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-slate-400">
            Loading…
          </p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 bg-slate-800/50 px-4 py-10 text-center">
            <Bell className="size-6 text-slate-500" aria-hidden />
            <p className="text-sm font-medium text-slate-300">
              No notifications yet
            </p>
            <p className="text-xs text-slate-500">
              Deposit, withdrawal, and plant care updates show up here.
            </p>
          </div>
        ) : (
          <>
            {unreadCount > 0 ? (
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <p className="text-xs font-medium text-slate-400">
                  {unreadCount} unread
                </p>
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs font-semibold text-lime-300 transition-colors hover:text-lime-200"
                >
                  Mark all as read
                </button>
              </div>
            ) : null}
            <div className="overflow-hidden bg-slate-800/55">
              <MemberNotificationsList items={items} unreadIds={unreadIds} />
            </div>
          </>
        )}
      </div>
    </UserPageFrame>
  )
}
