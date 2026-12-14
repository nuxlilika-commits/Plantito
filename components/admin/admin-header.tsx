"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import {
  Bell,
  BanknoteArrowDown,
  BanknoteArrowUp,
  PanelLeftClose,
  PanelLeftOpen,
  Volume2,
  VolumeX,
} from "lucide-react"

import { useAdminQueue } from "@/components/admin/admin-queue-context"
import { AdminMobileNavTrigger } from "@/components/admin/admin-sidebar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useSidebar } from "@/components/ui/sidebar"
import {
  notifyAdminQueueAlert,
  prepareAdminQueueNotifications,
} from "@/lib/admin-queue-notifications"

function AdminSidebarCollapseTrigger() {
  const { state, toggleSidebar } = useSidebar()
  const collapsed = state === "collapsed"

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!collapsed}
      onClick={toggleSidebar}
      className="hidden size-9 rounded-lg text-slate-400 hover:bg-transparent hover:text-cyan-200 aria-expanded:bg-transparent md:inline-flex"
    >
      {collapsed ? (
        <PanelLeftOpen aria-hidden="true" className="size-4" />
      ) : (
        <PanelLeftClose aria-hidden="true" className="size-4" />
      )}
    </Button>
  )
}

export function AdminHeader({ pageLabel }: { pageLabel: string }) {
  const { pendingDepositCount, pendingWithdrawalCount } = useAdminQueue()
  const pendingCount = pendingDepositCount + pendingWithdrawalCount
  const pendingLabel =
    pendingCount > 99 ? "99+" : pendingCount.toLocaleString("en-PH")
  const [soundEnabled, setSoundEnabled] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.localStorage.getItem("plantito-admin-notification-sound") !== "off",
  )
  const previousDepositCount = useRef<number | null>(null)
  const previousWithdrawalCount = useRef<number | null>(null)
  const depositAudio = useRef<HTMLAudioElement | null>(null)
  const withdrawalAudio = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    depositAudio.current = new Audio("/sounds/deposit-notification.wav")
    depositAudio.current.preload = "auto"
    withdrawalAudio.current = new Audio("/sounds/withdrawal-notification.wav")
    withdrawalAudio.current.preload = "auto"
  }, [])

  useEffect(() => {
    void prepareAdminQueueNotifications()
  }, [])

  const unlockSound = useCallback(() => {
    void prepareAdminQueueNotifications()
    const audios = [depositAudio.current, withdrawalAudio.current]
    audios.forEach((audio) => {
      if (!audio) return
      const previousVolume = audio.volume
      audio.volume = 0
      void audio.play().then(() => {
        audio.pause()
        audio.currentTime = 0
        audio.volume = previousVolume
      }).catch(() => {
        audio.volume = previousVolume
      })
    })
  }, [])

  useEffect(() => {
    document.addEventListener("pointerdown", unlockSound, { once: true })
    document.addEventListener("keydown", unlockSound, { once: true })
    return () => {
      document.removeEventListener("pointerdown", unlockSound)
      document.removeEventListener("keydown", unlockSound)
    }
  }, [unlockSound])

  const playNotificationSound = useCallback(
    (kind: "deposit" | "withdrawal") => {
      const audio =
        kind === "deposit" ? depositAudio.current : withdrawalAudio.current
      if (!audio) return
      audio.currentTime = 0
      void audio.play().catch(() => {})
    },
    [],
  )

  useEffect(() => {
    if (previousDepositCount.current === null) {
      previousDepositCount.current = pendingDepositCount
    } else if (pendingDepositCount > previousDepositCount.current) {
      const previous = previousDepositCount.current
      void notifyAdminQueueAlert({
        kind: "deposit",
        previous,
        next: pendingDepositCount,
      })
      if (soundEnabled) playNotificationSound("deposit")
    }
    previousDepositCount.current = pendingDepositCount

    if (previousWithdrawalCount.current === null) {
      previousWithdrawalCount.current = pendingWithdrawalCount
    } else if (pendingWithdrawalCount > previousWithdrawalCount.current) {
      const previous = previousWithdrawalCount.current
      void notifyAdminQueueAlert({
        kind: "withdrawal",
        previous,
        next: pendingWithdrawalCount,
      })
      if (soundEnabled) playNotificationSound("withdrawal")
    }
    previousWithdrawalCount.current = pendingWithdrawalCount
  }, [
    pendingDepositCount,
    pendingWithdrawalCount,
    playNotificationSound,
    soundEnabled,
  ])

  const toggleSound = useCallback(() => {
    setSoundEnabled((current) => {
      const next = !current
      window.localStorage.setItem(
        "plantito-admin-notification-sound",
        next ? "on" : "off",
      )
      if (next) unlockSound()
      return next
    })
  }, [unlockSound])

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-900/85 backdrop-blur supports-[backdrop-filter]:bg-slate-900/70">
      <div className="flex h-14 w-full items-center gap-3 px-3 sm:px-4 lg:px-6">
        <AdminSidebarCollapseTrigger />
        <AdminMobileNavTrigger />
        <nav
          aria-label="Breadcrumb"
          className="min-w-0 truncate text-xs font-medium tracking-[0.16em] text-slate-500 uppercase"
        >
          <span>Admin</span>
          <span className="mx-1.5 text-slate-600" aria-hidden="true">
            /
          </span>
          <span className="text-slate-300">{pageLabel}</span>
        </nav>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onPointerDown={unlockSound}
              onKeyDown={unlockSound}
              aria-label={
                pendingCount > 0
                  ? `Notifications, ${pendingCount} pending requests`
                  : "Notifications"
              }
              className="relative ml-auto size-9 rounded-lg text-slate-400 hover:bg-slate-800/70 hover:text-cyan-200"
            >
              <Bell aria-hidden="true" className="size-4" />
              {pendingCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[0.58rem] font-bold leading-none text-slate-950 ring-2 ring-slate-900 tabular-nums"
                >
                  {pendingLabel}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="w-72 border-slate-700/80 bg-slate-900 p-1.5 text-slate-100"
          >
            <DropdownMenuLabel className="px-2 py-1.5 text-xs font-semibold tracking-[0.12em] text-slate-400 uppercase">
              Pending requests
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-slate-800" />
            <DropdownMenuItem
              asChild
              className="cursor-pointer rounded-md px-2 py-2.5 focus:bg-slate-800 focus:text-slate-50"
            >
              <Link href="/admin/deposit">
                <BanknoteArrowDown aria-hidden="true" className="size-4 text-cyan-300" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">Deposits</span>
                  <span className="block text-xs text-slate-400">
                    {pendingDepositCount === 1
                      ? "1 pending request"
                      : `${pendingDepositCount} pending requests`}
                  </span>
                </span>
                {pendingDepositCount > 0 && (
                  <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-xs font-semibold text-amber-300 tabular-nums">
                    {pendingDepositCount > 99
                      ? "99+"
                      : pendingDepositCount.toLocaleString("en-PH")}
                  </span>
                )}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              asChild
              className="cursor-pointer rounded-md px-2 py-2.5 focus:bg-slate-800 focus:text-slate-50"
            >
              <Link href="/admin/withdrawal">
                <BanknoteArrowUp aria-hidden="true" className="size-4 text-lime-300" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">Withdrawals</span>
                  <span className="block text-xs text-slate-400">
                    {pendingWithdrawalCount === 1
                      ? "1 pending request"
                      : `${pendingWithdrawalCount} pending requests`}
                  </span>
                </span>
                {pendingWithdrawalCount > 0 && (
                  <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-xs font-semibold text-amber-300 tabular-nums">
                    {pendingWithdrawalCount > 99
                      ? "99+"
                      : pendingWithdrawalCount.toLocaleString("en-PH")}
                  </span>
                )}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-slate-800" />
            <DropdownMenuItem
              onSelect={toggleSound}
              className="cursor-pointer rounded-md px-2 py-2 focus:bg-slate-800 focus:text-slate-50"
            >
              {soundEnabled ? (
                <Volume2 aria-hidden="true" className="size-4 text-slate-400" />
              ) : (
                <VolumeX aria-hidden="true" className="size-4 text-slate-400" />
              )}
              <span>{soundEnabled ? "Mute notification sound" : "Enable notification sound"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
