"use client"

import { useState } from "react"
import { Check, Flame } from "lucide-react"
import { toast } from "sonner"

import { useMemberQuery } from "@/hooks/use-member-query"
import {
  claimDailyCheckIn,
  loadDailyCheckInStatus,
} from "@/lib/supabase/data"

const checkInSlots = Array.from({ length: 5 }, (_, index) => index)

function getDailyRewardForDay(day: number) {
  return 10 + (day - 1) * 15
}

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const compactPesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

export function DailyCheckInCard() {
  const {
    data: status,
    error,
    refresh,
  } = useMemberQuery(loadDailyCheckInStatus)
  const [claiming, setClaiming] = useState(false)
  const streakDay = status?.streakDay ?? 1
  const firstVisibleDay = Math.max(1, streakDay - (checkInSlots.length - 1))
  const recentDays = checkInSlots.map((slot) => firstVisibleDay + slot)
  const completedDays = status
    ? Math.min(
        status.claimedToday
          ? streakDay - firstVisibleDay + 1
          : streakDay - firstVisibleDay,
        checkInSlots.length,
      )
    : 0
  const progressPercent = status
    ? Math.max(
        0,
        ((completedDays - 1) / (checkInSlots.length - 1)) * 100,
      )
    : 0

  async function onClaim() {
    if (!status || status.claimedToday || claiming) return

    setClaiming(true)
    try {
      const amount = await claimDailyCheckIn()
      toast.success(`${pesoFormatter.format(amount)} added to your deposit balance`)
      await refresh()
    } catch (claimError) {
      toast.error(
        claimError instanceof Error
          ? claimError.message
          : "Could not claim the daily check-in reward.",
      )
    } finally {
      setClaiming(false)
    }
  }

  return (
    <article
      aria-label="Daily check-in reward"
      className="shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#151715] via-[#282a28] to-[#181a18] p-4 text-white shadow-xl shadow-black/40"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-medium tracking-tight text-white">
            Daily login reward
          </p>
          <p className="mt-1 truncate text-xs text-white/60">
            {error
              ? "Unavailable"
              : !status
                ? "Loading your streak..."
                : status.claimedToday
                  ? `${streakDay}-day streak · checked in today`
                  : `Claim your day ${streakDay} reward`}
          </p>
        </div>
        <div className="relative flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
          <span className="text-right">
            <span className="block text-lg leading-none font-semibold tabular-nums text-white">
              {status ? String(streakDay).padStart(2, "0") : "--"}
            </span>
            <span className="mt-1 block text-[9px] leading-none text-white/55">
              Day streak
            </span>
          </span>
          <Flame
            className="size-5 fill-lime-200/20 text-lime-200"
            aria-hidden
          />
        </div>
      </div>

      <div className="relative mt-6">
        <div
          className="absolute top-[49px] right-[10%] left-[10%] h-0.5 rounded-full bg-white/15"
          aria-hidden
        >
          <div
            className="h-full rounded-full bg-lime-200 transition-[width] duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div
          role="group"
          aria-label="Five most recent check-in days"
          className="relative grid grid-cols-5 gap-1"
        >
          {recentDays.map((day) => {
            const completed =
              status != null &&
              (day < streakDay || (day === streakDay && status.claimedToday))
            const active =
              status != null && !status.claimedToday && day === streakDay
            const reward = compactPesoFormatter.format(getDailyRewardForDay(day))

            return (
              <div
                key={day}
                aria-current={active ? "step" : undefined}
                aria-label={`Day ${day}, ${reward}${completed ? ", claimed" : active ? ", available today" : ""}`}
                className="flex min-w-0 flex-col items-center"
              >
                <span className="text-[10px] font-medium text-white/75">
                  Day {day}
                </span>
                <span
                  className={`relative z-10 mt-3 flex size-11 items-center justify-center rounded-full bg-[#111311] ring-4 ring-[#222522] ${
                    completed
                      ? "text-lime-200"
                      : active
                        ? "text-lime-200"
                        : "text-white/40"
                  }`}
                >
                  <Flame
                    className={`size-8 fill-current ${
                      completed || active ? "opacity-100" : "opacity-60"
                    }`}
                    aria-hidden
                  />
                  {completed ? (
                    <span className="absolute right-0 bottom-0 flex size-4 items-center justify-center rounded-full border-2 border-[#111311] bg-primary text-primary-foreground">
                      <Check className="size-2.5" strokeWidth={3} aria-hidden />
                    </span>
                  ) : null}
                </span>
                <span className="mt-2 text-xs font-medium leading-none tabular-nums text-white">
                  {reward}
                </span>
                <span className="mt-1 text-[10px] leading-none text-white/50">
                  pesos
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {error ? (
        <p className="mt-3 text-xs text-rose-300" role="alert" title={error}>
          Could not load check-in.
        </p>
      ) : null}

      <button
        type="button"
        onClick={
          error
            ? () => void refresh()
            : status?.claimedToday
              ? undefined
              : onClaim
        }
        disabled={
          error ? false : !status || status.claimedToday || claiming
        }
        className="mx-auto mt-6 flex w-full max-w-[190px] items-center justify-center gap-2 rounded-md bg-primary px-4 py-3 text-xs font-bold tracking-wide text-primary-foreground uppercase transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {claiming ? (
          "Claiming..."
        ) : status?.claimedToday ? (
          <>
            <Check className="size-4" aria-hidden />
            Checked in
          </>
        ) : error ? (
          "Try again"
        ) : status ? (
          "Claim reward"
        ) : (
          "Loading..."
        )}
      </button>
    </article>
  )
}
