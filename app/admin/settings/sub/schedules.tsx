"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { format, parseISO, startOfDay } from "date-fns"
import { toast } from "sonner"
import { cn } from "cn"

import { SettingsMobileSaveBar } from "@/components/admin/settings-mobile-save-bar"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import {
  APP_DATA_UPDATED_EVENT,
  loadWithdrawalSchedule,
  saveWithdrawalSchedule,
  type WithdrawalScheduleMode,
  type WithdrawalWeekday,
} from "@/lib/supabase/data"

const WEEKDAYS = [
  { id: "monday", label: "Monday", short: "Mon" },
  { id: "tuesday", label: "Tuesday", short: "Tue" },
  { id: "wednesday", label: "Wednesday", short: "Wed" },
  { id: "thursday", label: "Thursday", short: "Thu" },
  { id: "friday", label: "Friday", short: "Fri" },
  { id: "saturday", label: "Saturday", short: "Sat" },
  { id: "sunday", label: "Sunday", short: "Sun" },
] as const

type WeekdayId = WithdrawalWeekday

const today = startOfDay(new Date())

const calendarClassNames = {
  root: "w-full",
  months: "relative flex w-full flex-col gap-4",
  month: "flex w-full flex-col gap-4",
  month_grid: "w-full border-collapse",
  weekdays: "flex w-full",
  week: "mt-2 flex w-full",
  day: "group/day relative aspect-square h-auto min-h-(--cell-size) w-full flex-1 rounded-(--cell-radius) p-0 text-center select-none",
  today:
    "rounded-(--cell-radius) bg-slate-800/80 text-slate-100 data-[selected=true]:rounded-(--cell-radius)",
  weekday:
    "flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-slate-500 select-none",
  caption_label: "text-sm font-medium text-slate-200 select-none",
  button_previous:
    "size-(--cell-size) p-0 text-slate-400 select-none hover:bg-slate-800 hover:text-slate-100 aria-disabled:opacity-50",
  button_next:
    "size-(--cell-size) p-0 text-slate-400 select-none hover:bg-slate-800 hover:text-slate-100 aria-disabled:opacity-50",
}

export function SchedulesSettings() {
  const [withdrawalOpen, setWithdrawalOpen] = useState(true)
  const [scheduleMode, setScheduleMode] =
    useState<WithdrawalScheduleMode>("specific")
  const [selectedDays, setSelectedDays] = useState<WeekdayId[]>([
    "monday",
    "wednesday",
    "friday",
  ])
  const [targetDate, setTargetDate] = useState<Date | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const refreshSchedule = useCallback(async () => {
    setLoading(true)
    try {
      const schedule = await loadWithdrawalSchedule()
      setWithdrawalOpen(schedule.isOpen)
      setScheduleMode(schedule.mode)
      setSelectedDays(schedule.availableWeekdays)
      setTargetDate(schedule.targetDate ? parseISO(schedule.targetDate) : undefined)
      setLoadError(null)
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load withdrawal schedule.",
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshSchedule)
    window.addEventListener("focus", refreshSchedule)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshSchedule)
    return () => {
      window.removeEventListener("focus", refreshSchedule)
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshSchedule)
    }
  }, [refreshSchedule])

  function toggleDay(day: WeekdayId) {
    if (!withdrawalOpen) return
    setSelectedDays((current) =>
      current.includes(day)
        ? current.filter((d) => d !== day)
        : [...current, day],
    )
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    if (loading || loadError) return

    if (scheduleMode === "specific" && selectedDays.length === 0) {
      toast.error("Pick at least one day", {
        description: "Select the weekdays withdrawals are available.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }

    if (scheduleMode === "target" && !targetDate) {
      toast.error("Choose a target date", {
        description: "Pick the withdrawal date on the calendar.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }

    setSaving(true)
    try {
      await saveWithdrawalSchedule({
        isOpen: withdrawalOpen,
        mode: scheduleMode,
        availableWeekdays: selectedDays,
        targetDate:
          scheduleMode === "target" && targetDate
            ? format(targetDate, "yyyy-MM-dd")
            : null,
      })
      const dayLabels = WEEKDAYS.filter((d) => selectedDays.includes(d.id)).map(
        (d) => d.label,
      )
      const scheduleSummary =
        scheduleMode === "everyday"
          ? "every day"
          : scheduleMode === "specific"
            ? dayLabels.join(", ")
            : format(targetDate!, "EEEE, MMM d, yyyy")
      toast.success("Schedules saved", {
        description: withdrawalOpen
          ? `Withdrawals available ${scheduleSummary}.`
          : "Withdrawals are closed.",
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
    } catch (error) {
      toast.error("Schedules could not be saved", {
        description:
          error instanceof Error ? error.message : "Please try again.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {loadError ? (
        <p className="mb-4 text-sm text-rose-300" role="alert">
          Could not load the current withdrawal schedule: {loadError}
        </p>
      ) : null}
      <form
        id="settings-schedules-form"
        onSubmit={handleSave}
        className="space-y-4"
      >
        <fieldset
          disabled={loading || Boolean(loadError) || saving}
          className="min-w-0 space-y-4 border-0 p-0"
        >
          <Card className="border-0 bg-slate-950/55 text-slate-100 shadow-none ring-1 ring-slate-800/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Withdrawal schedule</CardTitle>
              <CardDescription className="text-slate-400">
                Turn withdrawals on and choose when members can request them.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-lg bg-slate-900/60 px-3 py-3 ring-1 ring-slate-800/80">
                <div className="space-y-0.5">
                  <Label htmlFor="withdrawal-open" className="text-slate-200">
                    Withdrawals
                  </Label>
                  <p className="text-xs text-slate-500">
                    {withdrawalOpen
                      ? "Members can request withdrawals on the schedule below."
                      : "Withdrawals are closed for all members."}
                  </p>
                </div>
                <Switch
                  id="withdrawal-open"
                  checked={withdrawalOpen}
                  onCheckedChange={setWithdrawalOpen}
                />
              </div>

              <div
                className={cn(
                  "grid items-start gap-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-stretch sm:gap-6",
                  !withdrawalOpen && "pointer-events-none opacity-45",
                )}
              >
                <div className="space-y-2 sm:pt-0.5">
                  <Label className="text-slate-300">Schedule type</Label>
                  <RadioGroup
                    value={scheduleMode}
                    onValueChange={(value) => {
                      if (!value || !withdrawalOpen) return
                      setScheduleMode(value as WithdrawalScheduleMode)
                    }}
                    disabled={!withdrawalOpen}
                    aria-label="Schedule type"
                    className="flex flex-col gap-2.5"
                  >
                    {(
                      [
                        { value: "everyday", label: "Every day" },
                        { value: "specific", label: "Specific days" },
                        { value: "target", label: "Target date" },
                      ] as const
                    ).map((option) => {
                      const id = `schedule-mode-${option.value}`
                      const isSelected = scheduleMode === option.value
                      return (
                        <div
                          key={option.value}
                          className="flex items-center gap-2"
                        >
                          <RadioGroupItem
                            id={id}
                            value={option.value}
                            disabled={!withdrawalOpen}
                            className="border-slate-500 bg-slate-900 focus-visible:border-cyan-400 focus-visible:ring-cyan-400/30 data-checked:border-cyan-400 data-checked:bg-cyan-400 dark:bg-slate-900 dark:data-checked:bg-cyan-400 [&_[data-slot=radio-group-indicator]_span]:bg-slate-950"
                          />
                          <Label
                            htmlFor={id}
                            className={
                              isSelected
                                ? "cursor-pointer text-sm font-medium text-slate-50"
                                : "cursor-pointer text-sm font-medium text-slate-400 hover:text-slate-200"
                            }
                          >
                            {option.label}
                          </Label>
                        </div>
                      )
                    })}
                  </RadioGroup>
                </div>

                <div className="flex min-w-0 flex-col border-t border-slate-800/80 pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                  {scheduleMode === "everyday" && (
                    <div className="space-y-1">
                      <Label className="text-slate-300">Availability</Label>
                      <p className="text-sm text-slate-400">
                        Withdrawals are available every day.
                      </p>
                    </div>
                  )}

                  {scheduleMode === "specific" && (
                    <div className="space-y-2">
                      <Label className="text-slate-300">Available days</Label>
                      <div
                        role="group"
                        aria-label="Available withdrawal days"
                        aria-disabled={!withdrawalOpen}
                        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
                      >
                        {WEEKDAYS.map((day) => {
                          const active = selectedDays.includes(day.id)
                          return (
                            <button
                              key={day.id}
                              type="button"
                              aria-pressed={active}
                              disabled={!withdrawalOpen}
                              onClick={() => toggleDay(day.id)}
                              className={cn(
                                "flex flex-col items-center justify-center rounded-lg px-2 py-2.5 text-center ring-1 transition-colors disabled:cursor-not-allowed",
                                !withdrawalOpen
                                  ? "bg-slate-950/40 text-slate-600 ring-slate-800/50"
                                  : active
                                    ? "bg-lime-400/15 text-lime-100 ring-lime-400/40"
                                    : "bg-slate-900/60 text-slate-400 ring-slate-800/80 hover:bg-slate-800 hover:text-slate-200",
                              )}
                            >
                              <span className="text-xs font-medium sm:hidden">
                                {day.short}
                              </span>
                              <span className="hidden text-xs font-medium sm:inline">
                                {day.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      <p className="text-xs text-slate-500">
                        {!withdrawalOpen
                          ? "Turn withdrawals on to edit available days."
                          : selectedDays.length === 0
                            ? "Select at least one weekday."
                            : `Withdrawals only on ${WEEKDAYS.filter((d) =>
                                selectedDays.includes(d.id),
                              )
                                .map((d) => d.label)
                                .join(", ")}.`}
                      </p>
                    </div>
                  )}

                  {scheduleMode === "target" && (
                    <div className="flex h-full flex-col space-y-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <Label className="text-slate-300">Target date</Label>
                        <p className="truncate text-xs text-slate-500">
                          {targetDate
                            ? format(targetDate, "EEEE, MMM d, yyyy")
                            : "Pick a date"}
                        </p>
                      </div>
                      <div className="flex min-h-0 flex-1 items-stretch overflow-hidden rounded-lg bg-slate-900/60 ring-1 ring-slate-800/80">
                        <Calendar
                          mode="single"
                          selected={targetDate}
                          defaultMonth={targetDate ?? today}
                          disabled={
                            withdrawalOpen ? { before: today } : () => true
                          }
                          onSelect={(date) => {
                            if (!withdrawalOpen) return
                            setTargetDate(date)
                          }}
                          className="mx-auto w-full max-w-[20rem] rounded-none bg-transparent p-2 text-slate-100 [--cell-radius:0.5rem] [--cell-size:2.25rem] [&_button[data-selected-single=true]]:bg-cyan-400/25 [&_button[data-selected-single=true]]:text-cyan-100"
                          classNames={calendarClassNames}
                        />
                      </div>
                      <p className="text-xs text-slate-500">
                        Withdrawals open only on the selected calendar date.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
            <CardFooter className="hidden justify-end border-t border-slate-800/80 sm:flex">
              <Button
                type="submit"
                disabled={saving}
                className="bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
              >
                {saving ? "Saving…" : "Save schedules"}
              </Button>
            </CardFooter>
          </Card>
        </fieldset>
      </form>

      <SettingsMobileSaveBar>
        <Button
          type="submit"
          form="settings-schedules-form"
          disabled={loading || Boolean(loadError) || saving}
          className="h-11 w-full bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
        >
          {saving ? "Saving…" : "Save schedules"}
        </Button>
      </SettingsMobileSaveBar>
    </>
  )
}
