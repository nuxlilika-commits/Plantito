"use client"

import { useState, useSyncExternalStore } from "react"
import { toast } from "sonner"

import { SettingsMobileSaveBar } from "@/components/admin/settings-mobile-save-bar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  applyTheme,
  DEFAULT_THEME_ID,
  persistTheme,
  readStoredTheme,
  themes,
  type ThemeId,
} from "@/lib/themes"
import { cn } from "cn"

function subscribeToTheme() {
  return () => {}
}

export function AppearanceSettings() {
  const storedTheme = useSyncExternalStore(
    subscribeToTheme,
    readStoredTheme,
    () => DEFAULT_THEME_ID
  )
  const [previewTheme, setPreviewTheme] = useState<ThemeId | null>(null)
  const themeId = previewTheme ?? storedTheme

  function handleSelect(id: ThemeId) {
    setPreviewTheme(id)
    applyTheme(id)
  }

  function handleSave() {
    persistTheme(themeId)
    toast.success("Appearance saved", {
      description: `Theme set to ${themes.find((t) => t.id === themeId)?.name}.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
  }

  return (
    <div className="space-y-4">
      <Card className="border-0 bg-slate-950/55 text-slate-100 shadow-none ring-1 ring-slate-800/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Theme</CardTitle>
          <CardDescription className="text-slate-400">
            Original Cyan Lime plus the palettes we tried — preview on select,
            save to keep.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {themes.map((theme) => {
            const active = themeId === theme.id
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleSelect(theme.id)}
                className={cn(
                  "rounded-xl p-3 text-left transition-colors ring-1",
                  active
                    ? "bg-cyan-400/10 ring-cyan-400/40"
                    : "bg-slate-900/60 ring-slate-800/80 hover:bg-slate-900"
                )}
              >
                <div className="mb-3 flex gap-1.5">
                  {theme.swatches.map((color) => (
                    <span
                      key={color}
                      className="size-5 rounded-md ring-1 ring-slate-700/80"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                <p className="text-sm font-medium text-slate-100">{theme.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">{theme.description}</p>
              </button>
            )
          })}
        </CardContent>
        <CardFooter className="hidden justify-end border-t border-slate-800/80 sm:flex">
          <Button
            type="button"
            onClick={handleSave}
            className="bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
          >
            Save appearance
          </Button>
        </CardFooter>
      </Card>

      <SettingsMobileSaveBar>
        <Button
          type="button"
          onClick={handleSave}
          className="h-11 w-full bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
        >
          Save appearance
        </Button>
      </SettingsMobileSaveBar>
    </div>
  )
}
