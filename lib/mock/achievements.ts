import { getPlantLevel } from "@/lib/mock/plant"

export type AchievementBadgeId =
  | "sprout"
  | "leaf"
  | "bloom"
  | "canopy"
  | "ancient"

export type AchievementDefinition = {
  id: AchievementBadgeId
  name: string
  description: string
  /** Fully-grown plant cycles required to claim. */
  requiredLevel: number
}

export type AchievementState = {
  claimedIds: AchievementBadgeId[]
  equippedId: AchievementBadgeId | null
}

export const ACHIEVEMENT_STORAGE_KEY = "plantito-user-achievements"
export const ACHIEVEMENT_UPDATED_EVENT = "plantito-achievements-updated"

export const ACHIEVEMENT_BADGES: AchievementDefinition[] = [
  {
    id: "sprout",
    name: "First Harvest",
    description: "Fully grow your plant once.",
    requiredLevel: 1,
  },
  {
    id: "leaf",
    name: "Green Thumb",
    description: "Complete 3 full growth cycles.",
    requiredLevel: 3,
  },
  {
    id: "bloom",
    name: "Bloom Keeper",
    description: "Complete 5 full growth cycles.",
    requiredLevel: 5,
  },
  {
    id: "canopy",
    name: "Canopy Guard",
    description: "Complete 10 full growth cycles.",
    requiredLevel: 10,
  },
  {
    id: "ancient",
    name: "Ancient Grove",
    description: "Complete 25 full growth cycles.",
    requiredLevel: 25,
  },
]

function defaultState(): AchievementState {
  return { claimedIds: [], equippedId: null }
}

function isBadgeId(value: unknown): value is AchievementBadgeId {
  return ACHIEVEMENT_BADGES.some((badge) => badge.id === value)
}

function isAchievementState(value: unknown): value is AchievementState {
  if (!value || typeof value !== "object") return false
  const row = value as Partial<AchievementState>
  if (!Array.isArray(row.claimedIds)) return false
  if (!row.claimedIds.every(isBadgeId)) return false
  if (row.equippedId !== null && !isBadgeId(row.equippedId)) return false
  return true
}

function notifyAchievementsUpdated() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(ACHIEVEMENT_UPDATED_EVENT))
}

export function loadAchievementState(): AchievementState {
  if (typeof window === "undefined") return defaultState()
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENT_STORAGE_KEY)
    if (!raw) return defaultState()
    const parsed: unknown = JSON.parse(raw)
    return isAchievementState(parsed) ? parsed : defaultState()
  } catch {
    return defaultState()
  }
}

export function saveAchievementState(state: AchievementState) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(ACHIEVEMENT_STORAGE_KEY, JSON.stringify(state))
  notifyAchievementsUpdated()
}

export type AchievementRow = AchievementDefinition & {
  unlocked: boolean
  claimed: boolean
  equipped: boolean
  claimable: boolean
}

export function getAchievementBoard(level = getPlantLevel()): {
  level: number
  equippedId: AchievementBadgeId | null
  rows: AchievementRow[]
} {
  const state = loadAchievementState()
  const rows = ACHIEVEMENT_BADGES.map((badge) => {
    const unlocked = level >= badge.requiredLevel
    const claimed = state.claimedIds.includes(badge.id)
    return {
      ...badge,
      unlocked,
      claimed,
      equipped: state.equippedId === badge.id,
      claimable: unlocked && !claimed,
    }
  })

  return {
    level,
    equippedId: state.equippedId,
    rows,
  }
}

/** Unclaimed achievements unlocked at the current plant level. */
export function getClaimableAchievementCount(level = getPlantLevel()) {
  return getAchievementBoard(level).rows.filter((row) => row.claimable).length
}

export function claimAchievement(id: AchievementBadgeId): {
  ok: boolean
  error?: "locked" | "already_claimed" | "not_found"
  state: AchievementState
} {
  const badge = ACHIEVEMENT_BADGES.find((row) => row.id === id)
  const state = loadAchievementState()
  if (!badge) return { ok: false, error: "not_found", state }

  const level = getPlantLevel()
  if (level < badge.requiredLevel) {
    return { ok: false, error: "locked", state }
  }
  if (state.claimedIds.includes(id)) {
    return { ok: false, error: "already_claimed", state }
  }

  const next: AchievementState = {
    claimedIds: [...state.claimedIds, id],
    equippedId: state.equippedId ?? id,
  }
  saveAchievementState(next)
  return { ok: true, state: next }
}

export function equipAchievement(id: AchievementBadgeId | null): {
  ok: boolean
  error?: "not_claimed" | "not_found"
  state: AchievementState
} {
  const state = loadAchievementState()
  if (id === null) {
    const next = { ...state, equippedId: null }
    saveAchievementState(next)
    return { ok: true, state: next }
  }

  if (!ACHIEVEMENT_BADGES.some((badge) => badge.id === id)) {
    return { ok: false, error: "not_found", state }
  }
  if (!state.claimedIds.includes(id)) {
    return { ok: false, error: "not_claimed", state }
  }

  const next = { ...state, equippedId: id }
  saveAchievementState(next)
  return { ok: true, state: next }
}

export function getEquippedBadgeId() {
  return loadAchievementState().equippedId
}
