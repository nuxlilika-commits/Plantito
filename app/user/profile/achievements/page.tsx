"use client"

import { useState } from "react"
import { Award, Check, Lock, Sparkles } from "lucide-react"
import { toast } from "sonner"

import { PlantSpeciesThumb } from "@/components/plants/PlantSpeciesThumb"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { AvatarBadgeFrame } from "@/components/user/avatar-badge-frame"
import { UserPageFrame } from "@/components/user/user-page-frame"
import { UserPageHeader } from "@/components/user/user-page-header"
import { useMemberPlant } from "@/components/user/member-plant-context"
import { useMemberStatus } from "@/components/user/member-status-context"
import type { AchievementBadgeId } from "@/lib/mock/achievements"
import { updateAchievement } from "@/lib/supabase/data"
import { cn } from "cn"

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export default function AchievementsPage() {
  const { plant, error } = useMemberPlant()
  const { canPerformActions } = useMemberStatus()
  const [saving, setSaving] = useState(false)

  async function changeFrame(action: "claim" | "equip", id: AchievementBadgeId | null) {
    if (saving || !canPerformActions) return
    setSaving(true)
    try {
      await updateAchievement(action, id)
      toast.success(action === "claim" ? "Frame claimed" : id ? "Frame equipped" : "Frame removed")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update frame.")
    } finally {
      setSaving(false)
    }
  }
  if (error) return <p role="alert" className="p-4 text-rose-300">{error}</p>
  if (!plant) return <p className="p-4 text-slate-400">Loading achievements…</p>
  const { species: plants, memberName, rows, level, equippedId, claimableCount, completedCycles } = plant

  return (
    <UserPageFrame
      gap="lg"
      header={
        <UserPageHeader
          backHref="/user/profile"
          backLabel="Back to profile"
          hideAvatar
          flush
          showBottomRule
        />
      }
    >
      <>
          <section
            aria-label="Preview"
            className="login-enter flex flex-col items-center gap-3 pt-1"
          >
            <AvatarBadgeFrame badgeId={equippedId} sizeClassName="size-28">
              <Avatar className="size-full bg-slate-950 ring-2 ring-slate-950">
                <AvatarFallback className="bg-slate-950 text-2xl font-semibold tracking-tight text-cyan-300">
                  {initials(memberName)}
                </AvatarFallback>
              </Avatar>
            </AvatarBadgeFrame>
            <div className="text-center">
              <p className="text-[11px] font-medium tracking-[0.16em] text-slate-500 uppercase">
                Plant level
              </p>
              <p className="mt-1 font-mono text-3xl font-semibold tabular-nums text-lime-300">
                {level}
              </p>
            </div>
            {claimableCount > 0 ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-lime-400/15 px-2.5 py-1 text-[11px] font-medium text-lime-200 ring-1 ring-lime-400/35">
                <Sparkles className="size-3" aria-hidden />
                {claimableCount} claimable
              </p>
            ) : null}

            <div className="w-full space-y-2.5 pt-2">
              <div className="text-center">
                <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
                  Plant forms
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Mature forms unlock as your plant level rises
                </p>
              </div>
              <ul
                aria-label="Mature plant species"
                className="grid grid-cols-3 gap-2.5 sm:grid-cols-5"
              >
                {plants.map((species) => {
                  const unlocked = Math.max(1, level) >= species.unlockLevel
                  return (
                    <li key={species.id}>
                      <PlantSpeciesThumb
                        species={species}
                        unlocked={unlocked}
                        size={76}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>

          <section aria-label="Frame list" className="space-y-3">
            <h2 className="text-base font-semibold text-slate-100">Frames</h2>
            <ul className="space-y-2.5">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className={cn(
                    "rounded-2xl bg-slate-800/70 p-3.5 ring-1",
                    row.claimable
                      ? "ring-lime-400/35"
                      : row.equipped
                        ? "ring-cyan-400/30"
                        : "ring-slate-700/60",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <AvatarBadgeFrame
                      badgeId={row.unlocked || row.claimed ? row.id : null}
                      sizeClassName="size-16"
                      className={cn(!row.unlocked && !row.claimed && "opacity-40")}
                    >
                      <div className="flex size-full items-center justify-center rounded-full bg-slate-950 ring-1 ring-slate-800">
                        {row.unlocked || row.claimed ? (
                          <Award className="size-5 text-lime-300" aria-hidden />
                        ) : (
                          <Lock className="size-4 text-slate-500" aria-hidden />
                        )}
                      </div>
                    </AvatarBadgeFrame>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-semibold text-slate-100">
                        {row.name}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-500">
                        {row.description}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-slate-400">
                        {completedCycles}/{row.requiredLevel} grows
                      </p>
                    </div>

                    <div className="shrink-0">
                      {row.claimable ? (
                        <Button
                          type="button"
                          size="sm"
                          className="h-8 bg-lime-400 px-3 font-medium text-slate-950 hover:bg-lime-300 disabled:!cursor-not-allowed disabled:!bg-slate-700 disabled:!text-slate-400 disabled:opacity-100"
                          disabled={saving || !canPerformActions}
                          onClick={() => changeFrame("claim", row.id)}
                        >
                          Claim
                        </Button>
                      ) : row.equipped ? (
                        <button
                          type="button"
                          aria-label={`Unequip ${row.name}`}
                          className="inline-flex items-center gap-1 rounded-full bg-cyan-400/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 ring-1 ring-cyan-400/30 transition-colors hover:bg-cyan-400/25 hover:text-cyan-100 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={saving || !canPerformActions}
                          onClick={() => changeFrame("equip", null)}
                        >
                          <Check className="size-3" aria-hidden />
                          Equipped
                        </button>
                      ) : row.claimed ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 border-slate-600 bg-transparent px-3 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={saving || !canPerformActions}
                          onClick={() => changeFrame("equip", row.id)}
                        >
                          Equip
                        </Button>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500">
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
      </>
    </UserPageFrame>
  )
}
