export const THEME_STORAGE_KEY = "pay-yaman-theme"

export type ThemeId =
  | "cyan-lime"
  | "violet-night"
  | "slate-light"
  | "steel-mist"

export type ThemeOption = {
  id: ThemeId
  name: string
  description: string
  swatches: string[]
}

export const themes: ThemeOption[] = [
  {
    id: "cyan-lime",
    name: "Cyan Lime",
    description: "Original dark slate with cyan and lime accents",
    swatches: ["#0F172A", "#020617", "#1E293B", "#22D3EE", "#A3E635", "#84CC16"],
  },
  {
    id: "violet-night",
    name: "Violet Night",
    description: "Deep navy with violet and cyan accents",
    swatches: ["#0B0F19", "#111827", "#1E293B", "#8B5CF6", "#A78BFA", "#22D3EE"],
  },
  {
    id: "slate-light",
    name: "Slate Light",
    description: "Soft gray surfaces with muted accents",
    swatches: ["#F4F5F7", "#FFFFFF", "#E9ECF1", "#334155", "#64748B", "#CBD5E1"],
  },
  {
    id: "steel-mist",
    name: "Steel Mist",
    description: "Cool blue-gray mist with steel accents",
    swatches: ["#DCE2E7", "#CCD5DE", "#B7C5D1", "#9EAFBD", "#4A5D6E", "#2F3F4C"],
  },
]

export const DEFAULT_THEME_ID: ThemeId = "cyan-lime"

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return themes.some((theme) => theme.id === value)
}

export function applyTheme(themeId: ThemeId) {
  const root = document.querySelector<HTMLElement>("[data-admin-theme-root]")
  if (!root) throw new Error("Admin theme root is missing.")
  root.setAttribute("data-theme", themeId)
}

export function readStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME_ID
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemeId(stored)) return stored
  } catch {
    /* ignore */
  }
  return DEFAULT_THEME_ID
}

export function persistTheme(themeId: ThemeId) {
  applyTheme(themeId)
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, themeId)
  } catch {
    /* ignore */
  }
}
