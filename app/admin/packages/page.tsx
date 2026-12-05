"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react"
import { cn } from "cn"
import { ChevronDown, Pencil, Plus } from "lucide-react"
import { toast } from "sonner"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { PLANT_SPECIES_VISUALS } from "@/components/plants/species"
import {
  REMOVED_BOOSTER_IDS,
  priceForBundleFromPackages,
  type PlantGrowthOffers,
} from "@/lib/mock/growth-offers"
import {
  MIN_PACKAGE_DURATION_MINUTES,
  MIN_PACKAGE_EARNINGS_PERCENT,
  formatDuration,
  formatEarningsPercent,
  formatGrowthBonus,
  getPackageStageBand,
  priceForPackageStage,
  type PackageGrowthStage,
  type WateringPackage,
} from "@/lib/mock/packages"
import {
  claimAmountFromPercent,
  visualStageFromProgress,
} from "@/lib/mock/plant"
import {
  NEW_PLANT_PRESETS,
  getUnusedNewPlantPresets,
  isPlantSkin,
  plantSkinCssClass,
  type NewPlantPreset,
  type PlantSpecies,
} from "@/lib/mock/plant-species"
import {
  APP_DATA_UPDATED_EVENT,
  createAdminPlant,
  loadGrowthBundles,
  loadPackages,
  loadPlantSpecies,
  saveAdminPackage,
  saveGrowthBundles,
  type GrowthBundleOffer,
} from "@/lib/supabase/data"

import "@/components/plants/plant-growth.css"

import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

type StageFormState = {
  durationMinutes: string
  earnings: string
}

function packageToForm(pkg: WateringPackage): StageFormState {
  return {
    durationMinutes: String(pkg.durationMinutes),
    earnings: String(pkg.earningsPercent),
  }
}

function PlantPreview({
  skin,
  label,
  progress = 100,
  className,
}: {
  skin: string
  label?: string
  progress?: number
  className?: string
}) {
  const Visual = isPlantSkin(skin)
    ? PLANT_SPECIES_VISUALS[skin]
    : PLANT_SPECIES_VISUALS.Sprout
  const stage = visualStageFromProgress(progress)
  const speciesClass = plantSkinCssClass(skin)

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-slate-950/60 ring-1 ring-slate-700/70",
        className,
      )}
    >
      <div className={cn("plant-growth-stage absolute inset-[-4%]", speciesClass)}>
        <svg
          viewBox="0 0 240 260"
          width="100%"
          height="100%"
          role="img"
          aria-label={`${label ?? skin} preview`}
        >
          <Visual progress={progress} stage={stage} />
        </svg>
      </div>
    </div>
  )
}

function useIsMdUp() {
  const [isMdUp, setIsMdUp] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)")
    const sync = () => setIsMdUp(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  return isMdUp
}

function StageEditForm({
  species,
  stage,
  form,
  setForm,
  onSubmit,
  onCancel,
  layout,
}: {
  species: PlantSpecies
  stage: PackageGrowthStage
  form: StageFormState
  setForm: Dispatch<SetStateAction<StageFormState>>
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
  layout: "modal" | "panel"
}) {
  const compact = layout === "modal"
  const densePanel = layout === "panel"
  const band = getPackageStageBand(stage)!
  const price = priceForPackageStage(stage, species.unlockLevel)
  const earningsNumber = Number(form.earnings)
  const harvest =
    form.earnings !== "" &&
    Number.isFinite(earningsNumber) &&
    earningsNumber >= MIN_PACKAGE_EARNINGS_PERCENT
      ? claimAmountFromPercent(price, earningsNumber)
      : null
  const labelClass = "text-xs text-slate-400"
  const fieldClass = cn(
    "h-9 border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15",
  )

  return (
    <form
      onSubmit={onSubmit}
      className={cn("flex h-full flex-col", layout === "panel" && "min-h-0")}
    >
      <div
        className={cn(
          "border-b border-slate-800",
          densePanel
            ? "px-3 py-2.5"
            : compact
              ? "px-3.5 py-3"
              : "px-5 py-4",
        )}
      >
        <h2 className="text-sm font-medium text-slate-50 sm:text-base">
          Edit {band.label}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          {densePanel
            ? `${species.name} · ${band.from}% → ${band.target}%`
            : `${species.name} · grow time & earnings for this stage`}
        </p>
      </div>

      <div
        className={cn(
          "flex-1",
          densePanel
            ? "min-h-0 space-y-3 overflow-y-auto px-4 py-3.5"
            : compact
              ? "space-y-4 px-3.5 py-3.5"
              : "space-y-4 overflow-y-auto px-5 py-4",
        )}
      >
        {densePanel ? (
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-900/55 p-3 ring-1 ring-slate-700/60">
            <div className="space-y-1">
              <p className="text-[11px] text-slate-500">Package price</p>
              <p className="font-mono text-xs tabular-nums text-slate-100">
                {pesoFormatter.format(price)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] text-slate-500">Harvest value</p>
              <p className="font-mono text-xs tabular-nums text-lime-300">
                {harvest != null ? pesoFormatter.format(harvest) : "—"}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl bg-slate-900/55 p-3 ring-1 ring-slate-700/60">
            <PlantPreview
              skin={species.skin}
              label={species.name}
              progress={band.target}
              className="size-16 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <p className="truncate text-sm font-semibold text-slate-50">
                {species.name} · {band.label}
              </p>
              <p className="text-xs text-slate-400">
                {band.from}% → {band.target}% · {formatGrowthBonus(band.exp)}
              </p>
              <p className="font-mono text-xs tabular-nums text-lime-300">
                {pesoFormatter.format(price)}
                {harvest != null
                  ? ` · harvest ${pesoFormatter.format(harvest)}`
                  : ""}
              </p>
            </div>
          </div>
        )}

        <div
          className={cn(
            "grid grid-cols-2",
            densePanel ? "gap-3" : "gap-2.5",
          )}
        >
          <div className="space-y-1.5">
            <Label htmlFor={`stage-duration-${layout}`} className={labelClass}>
              Grow time (min)
            </Label>
            <Input
              id={`stage-duration-${layout}`}
              type="number"
              min={MIN_PACKAGE_DURATION_MINUTES}
              step="1"
              inputMode="numeric"
              value={form.durationMinutes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  durationMinutes: event.target.value,
                }))
              }
              className={fieldClass}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`stage-earnings-${layout}`} className={labelClass}>
              Earnings %
            </Label>
            <Input
              id={`stage-earnings-${layout}`}
              type="number"
              min={MIN_PACKAGE_EARNINGS_PERCENT}
              step="1"
              inputMode="numeric"
              pattern="[0-9]*"
              value={form.earnings}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  earnings: event.target.value.replace(/\D/g, ""),
                }))
              }
              className={fieldClass}
            />
          </div>
        </div>

        {!densePanel ? (
          <p className="text-[0.7rem] leading-relaxed text-slate-500">
            Default 100%. Admin can set {MIN_PACKAGE_EARNINGS_PERCENT}% or higher.
            Harvest = price × earnings %.
          </p>
        ) : null}
      </div>

      <div
        className={cn(
          "mt-auto grid grid-cols-2 gap-2 border-t border-slate-800",
          densePanel
            ? "px-4 py-3"
            : compact
              ? "px-3.5 py-3"
              : "px-5 py-3.5",
        )}
      >
        <Button
          type="button"
          variant="outline"
          className="h-9 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="h-9 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
        >
          Save
        </Button>
      </div>
    </form>
  )
}

function PlantStageRow({
  pkg,
  onEdit,
}: {
  pkg: WateringPackage
  onEdit: () => void
}) {
  const band = pkg.growthStage ? getPackageStageBand(pkg.growthStage) : null
  const harvest = claimAmountFromPercent(pkg.price, pkg.earningsPercent)

  return (
    <div className="flex items-center gap-3 rounded-xl bg-slate-900/50 px-3 py-2.5 ring-1 ring-slate-800/80">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-slate-100">
            {band?.label ?? "Stage"}
          </p>
          <span className="font-mono text-[10px] tabular-nums text-slate-500">
            {band ? `${band.from}%→${band.target}%` : ""}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {formatDuration(pkg.durationMinutes)} ·{" "}
          {formatEarningsPercent(pkg.earningsPercent)} ·{" "}
          {pesoFormatter.format(pkg.price)} · harvest{" "}
          {pesoFormatter.format(harvest)}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label={`Edit ${band?.label ?? "stage"}`}
        className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
        onClick={onEdit}
      >
        <Pencil className="size-3.5" aria-hidden />
      </Button>
    </div>
  )
}

function PlantOffersEditor({
  speciesId,
  offers,
  packages,
  onChange,
}: {
  speciesId: number
  offers: PlantGrowthOffers
  packages: WateringPackage[]
  onChange: (next: PlantGrowthOffers) => void
}) {
  const fullPrice = packages
    .filter(
      (pkg) =>
        pkg.speciesId === speciesId &&
        pkg.status === "active" &&
        pkg.growthStage !== null,
    )
    .reduce((total, pkg) => total + pkg.price, 0)
  const halfPrice = priceForBundleFromPackages("half", speciesId, packages)
  const maturePrice = priceForBundleFromPackages("mature", speciesId, packages)

  return (
    <div className="space-y-3 rounded-xl bg-slate-900/50 p-3 ring-1 ring-slate-800/80">
      <div>
        <p className="text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
          Offers for this plant
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Full cycle {pesoFormatter.format(fullPrice)} · half{" "}
          {pesoFormatter.format(halfPrice)} · instant{" "}
          {pesoFormatter.format(maturePrice)}
        </p>
      </div>

      <ul className="space-y-2">
        {offers.bundles.map((bundle) => (
          <li
            key={bundle.kind}
            className="flex items-center gap-3 rounded-lg bg-slate-950/40 px-2.5 py-2 ring-1 ring-slate-800/70"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-100">{bundle.name}</p>
              <p className="text-[11px] text-slate-500">
                {pesoFormatter.format(
                  bundle.kind === "half" ? halfPrice : maturePrice,
                )}
              </p>
            </div>
            <Switch
              checked={bundle.active}
              onCheckedChange={(active) =>
                onChange({
                  ...offers,
                  bundles: offers.bundles.map((row) =>
                    row.kind === bundle.kind ? { ...row, active } : row,
                  ),
                })
              }
              size="sm"
              aria-label={`${bundle.name} active`}
            />
          </li>
        ))}
      </ul>

      <ul className="space-y-2">
        {offers.boosters
          .filter((booster) => !REMOVED_BOOSTER_IDS.has(booster.id))
          .map((booster) => (
          <li
            key={booster.id}
            className="space-y-2 rounded-lg bg-slate-950/40 px-2.5 py-2 ring-1 ring-slate-800/70"
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-100">{booster.name}</p>
                <p className="text-[11px] text-slate-500">
                  Skip {Math.round(booster.speedUpFraction * 100)}% of timer
                </p>
              </div>
              <Switch
                checked={booster.active}
                onCheckedChange={(active) =>
                  onChange({
                    ...offers,
                    boosters: offers.boosters.map((row) =>
                      row.id === booster.id ? { ...row, active } : row,
                    ),
                  })
                }
                size="sm"
                aria-label={`${booster.name} active`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min={1}
                step="1"
                inputMode="numeric"
                aria-label={`${booster.name} price`}
                value={booster.price}
                onChange={(event) => {
                  const price = Math.max(
                    1,
                    Math.round(Number(event.target.value) || 1),
                  )
                  onChange({
                    ...offers,
                    boosters: offers.boosters.map((row) =>
                      row.id === booster.id ? { ...row, price } : row,
                    ),
                  })
                }}
                className="h-8 border-slate-700 bg-slate-900 text-sm text-slate-100"
              />
              <Input
                type="number"
                min={5}
                max={100}
                step="5"
                inputMode="numeric"
                aria-label={`${booster.name} skip percent`}
                value={Math.round(booster.speedUpFraction * 100)}
                onChange={(event) => {
                  const pct = Math.max(
                    5,
                    Math.min(100, Math.round(Number(event.target.value) || 5)),
                  )
                  onChange({
                    ...offers,
                    boosters: offers.boosters.map((row) =>
                      row.id === booster.id
                        ? { ...row, speedUpFraction: pct / 100 }
                        : row,
                    ),
                  })
                }}
                className="h-8 border-slate-700 bg-slate-900 text-sm text-slate-100"
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PlantPackageCard({
  species,
  stages,
  offers,
  packages,
  isMdUp,
  defaultOpen,
  editingPackageId,
  form,
  setForm,
  onSubmitStage,
  onCancelStage,
  onEditStage,
  onOffersChange,
}: {
  species: PlantSpecies
  stages: WateringPackage[]
  offers: PlantGrowthOffers
  packages: WateringPackage[]
  isMdUp: boolean
  defaultOpen: boolean
  editingPackageId: string | null
  form: StageFormState
  setForm: Dispatch<SetStateAction<StageFormState>>
  onSubmitStage: (event: FormEvent<HTMLFormElement>) => void
  onCancelStage: () => void
  onEditStage: (pkg: WateringPackage) => void
  onOffersChange: (next: PlantGrowthOffers) => void
}) {
  const [open, setOpen] = useState(defaultOpen)
  const hasInlineEditor =
    editingPackageId !== null &&
    stages.some((stage) => stage.id === editingPackageId)
  const editingStage =
    stages.find((stage) => stage.id === editingPackageId) ?? null
  const editingGrowthStage = editingStage?.growthStage ?? null

  return (
    <Collapsible
      open={open || hasInlineEditor}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen && hasInlineEditor) onCancelStage()
      }}
      className="overflow-hidden rounded-2xl bg-slate-800/70 ring-1 ring-slate-700/60"
    >
      <div className="flex items-center gap-3 px-3.5 py-3">
        <PlantPreview
          skin={species.skin}
          label={species.name}
          className="size-14 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-[0.14em] text-cyan-300 uppercase">
            Plant package
          </p>
          <p className="truncate text-base font-semibold text-slate-50">
            {species.name}
          </p>
          <p className="text-xs text-slate-400">
            Lv {species.unlockLevel} · {stages.length} stages
          </p>
        </div>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex size-9 items-center justify-center rounded-lg bg-slate-950/45 text-slate-300 ring-1 ring-slate-800/70 transition hover:bg-slate-900/60 hover:ring-cyan-400/20"
            aria-label={open ? "Hide stages" : "Show stages"}
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform duration-200",
                open && "rotate-180",
              )}
              aria-hidden
            />
          </button>
        </CollapsibleTrigger>
      </div>

      <CollapsibleContent className="overflow-hidden duration-200 data-open:animate-accordion-down data-closed:animate-accordion-up">
        <div className="space-y-3 border-t border-slate-700/50 bg-slate-950/25 px-3 py-3">
          <div
            className={cn(
              "space-y-2",
              isMdUp && hasInlineEditor && "relative",
            )}
          >
            <p className="px-0.5 text-[11px] font-medium tracking-[0.14em] text-slate-500 uppercase">
              Stages
            </p>
            {isMdUp ? (
              <div
                className={cn(
                  "overflow-x-auto rounded-xl ring-1 ring-slate-800/80",
                  hasInlineEditor && "mr-[22rem]",
                )}
              >
                <table
                  className={cn(
                    "w-full border-collapse text-left text-xs",
                    hasInlineEditor ? "min-w-[44rem]" : "min-w-[48rem]",
                  )}
                >
                  <caption className="sr-only">
                    Growth stages for {species.name}
                  </caption>
                  <thead className="bg-slate-900/70 text-[10px] tracking-wide text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2 font-medium">Stage</th>
                      <th className="px-3 py-2 font-medium">Progress</th>
                      <th className="px-3 py-2 font-medium">Grow time</th>
                      <th className="px-3 py-2 font-medium">Earnings</th>
                      <th className="px-3 py-2 font-medium">Price</th>
                      <th className="px-3 py-2 font-medium">Harvest</th>
                      <th className="px-3 py-2 text-right font-medium">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {stages.map((pkg) => {
                      const stage = pkg.growthStage
                      const band = stage ? getPackageStageBand(stage) : null
                      const harvest = claimAmountFromPercent(
                        pkg.price,
                        pkg.earningsPercent,
                      )
                      const isEditing = editingPackageId === pkg.id

                      return (
                        <tr
                          key={pkg.id}
                          className={cn(
                            "text-slate-300",
                            isEditing && "bg-cyan-400/5",
                          )}
                        >
                          <td className="whitespace-nowrap px-3 py-2.5 font-medium text-slate-100">
                            {band?.label ?? "Stage"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums text-slate-400">
                            {band ? `${band.from}%→${band.target}%` : "—"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5">
                            {formatDuration(pkg.durationMinutes)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5">
                            {formatEarningsPercent(pkg.earningsPercent)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums">
                            {pesoFormatter.format(pkg.price)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums">
                            {pesoFormatter.format(harvest)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 border-slate-700 bg-slate-900/80 px-2 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                              onClick={() => onEditStage(pkg)}
                            >
                              <Pencil className="size-3" aria-hidden />
                              Edit
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {stages.map((pkg) => (
                  <li key={pkg.id}>
                    <PlantStageRow
                      pkg={pkg}
                      onEdit={() => onEditStage(pkg)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {isMdUp && hasInlineEditor && editingStage && editingGrowthStage ? (
              <aside
                aria-label={`Edit ${species.name} stage`}
                className="absolute right-0 top-6 bottom-0 w-[21rem] overflow-hidden rounded-xl bg-slate-950/95 shadow-xl ring-1 ring-slate-700/80"
              >
                <StageEditForm
                  species={species}
                  stage={editingGrowthStage}
                  form={form}
                  setForm={setForm}
                  onSubmit={onSubmitStage}
                  onCancel={onCancelStage}
                  layout="panel"
                />
              </aside>
            ) : null}
          </div>

          <PlantOffersEditor
            speciesId={species.id}
            offers={offers}
            packages={packages}
            onChange={onOffersChange}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

type NewPlantFormState = {
  presetId: string
  name: string
  unlockLevel: string
  description: string
  skin: NewPlantPreset["skin"]
}

function formFromPreset(
  preset: NewPlantPreset,
  unlockLevel: number,
): NewPlantFormState {
  return {
    presetId: preset.id,
    name: preset.name,
    unlockLevel: String(unlockLevel),
    description: preset.description,
    skin: preset.skin,
  }
}

function nextUnlockLevel(plants: PlantSpecies[]) {
  return Math.max(...plants.map((p) => p.unlockLevel), 0) + 1
}

function NewPlantForm({
  form,
  setForm,
  availablePresets,
  onSubmit,
  onCancel,
  layout,
}: {
  form: NewPlantFormState
  setForm: Dispatch<SetStateAction<NewPlantFormState>>
  availablePresets: readonly NewPlantPreset[]
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
  layout: "modal" | "panel"
}) {
  const compact = layout === "modal"
  const labelClass = "text-xs text-slate-400"
  const fieldClass = cn(
    "h-9 border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15",
  )
  const noneLeft = availablePresets.length === 0

  return (
    <form
      onSubmit={onSubmit}
      className={cn("flex h-full flex-col", layout === "panel" && "min-h-0")}
    >
      <div
        className={cn(
          "border-b border-slate-800",
          compact ? "px-3.5 py-3" : "px-5 py-4",
        )}
      >
        <h2 className="text-sm font-medium text-slate-50 sm:text-base">
          New plant
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Choose one of five ready plants — stages are created for you
        </p>
      </div>

      <div
        className={cn(
          "flex-1 space-y-4",
          compact ? "px-3.5 py-3.5" : "overflow-y-auto px-5 py-4",
        )}
      >
        {noneLeft ? (
          <p className="rounded-xl bg-slate-900/55 px-3 py-3 text-sm text-slate-400 ring-1 ring-slate-700/60">
            All presets are already in the catalog.
          </p>
        ) : (
          <div className="space-y-1.5">
            <Label className={labelClass}>Preset</Label>
            <ul
              className={cn(
                "grid grid-cols-1 gap-2",
                compact && "sm:grid-cols-2",
              )}
            >
              {availablePresets.map((preset) => {
                const selected = form.presetId === preset.id
                return (
                  <li key={preset.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((current) =>
                          formFromPreset(
                            preset,
                            Number(current.unlockLevel) || 1,
                          ),
                        )
                      }
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl p-2.5 text-left ring-1 transition-colors",
                        selected
                          ? "bg-lime-400/10 ring-lime-400/50"
                          : "bg-slate-900/55 ring-slate-700/60 hover:bg-slate-900 hover:ring-slate-600",
                      )}
                    >
                      <PlantPreview
                        skin={preset.skin}
                        label={preset.name}
                        className="size-12 shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-50">
                          {preset.name}
                        </span>
                        <span className="mt-0.5 block line-clamp-2 text-[11px] leading-snug text-slate-400">
                          {preset.description}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <div className="flex items-center gap-3 rounded-xl bg-slate-900/55 p-3 ring-1 ring-slate-700/60">
          <PlantPreview
            skin={form.skin}
            label={form.name || form.skin}
            className="size-16 shrink-0"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-50">
              {form.name.trim() || "Select a preset"}
            </p>
            <p className="text-xs text-slate-400">
              Look · {form.skin}
              {form.unlockLevel ? ` · unlock Lv ${form.unlockLevel}` : ""}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className={labelClass}>Unlock level</Label>
          <Input
            type="number"
            min={1}
            step="1"
            inputMode="numeric"
            value={form.unlockLevel}
            disabled={noneLeft}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                unlockLevel: event.target.value,
              }))
            }
            className={fieldClass}
          />
        </div>
      </div>

      <div
        className={cn(
          "mt-auto grid grid-cols-2 gap-2 border-t border-slate-800",
          compact ? "px-3.5 py-3" : "px-5 py-3.5",
        )}
      >
        <Button
          type="button"
          variant="outline"
          className="h-9 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={noneLeft || !form.presetId}
          className="h-9 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300 disabled:opacity-50"
        >
          Add plant
        </Button>
      </div>
    </form>
  )
}

export default function PackagesPage() {
  const isMdUp = useIsMdUp()
  const [plants, setPlants] = useState<PlantSpecies[]>([])
  const [packages, setPackages] = useState<WateringPackage[]>([])
  const [offersByPlant, setOffersByPlant] = useState<
    Record<number, PlantGrowthOffers>
  >({})
  const [hasLoadedCatalog, setHasLoadedCatalog] = useState(false)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [plantEditorOpen, setPlantEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const hasInitializedDesktopEditor = useRef(false)
  const [form, setForm] = useState<StageFormState>({
    durationMinutes: "1",
    earnings: "100",
  })
  const [plantForm, setPlantForm] = useState<NewPlantFormState>(() =>
    formFromPreset(NEW_PLANT_PRESETS[0], 1),
  )
  const availablePresets = useMemo(
    () => getUnusedNewPlantPresets(plants),
    [plants],
  )

  const refreshCatalog = useCallback(async () => {
    try {
      const [nextPlants, nextPackages, growthBundles] = await Promise.all([
        loadPlantSpecies({ includeDisabled: true }),
        loadPackages({ includeUnavailable: true }),
        loadGrowthBundles({ includeDisabled: true }),
      ])
      const nextOffers: Record<number, PlantGrowthOffers> = {}
      for (const plant of nextPlants) {
        nextOffers[plant.id] = {
          bundles: growthBundles
            .filter((bundle) => bundle.speciesId === plant.id)
            .map(({ kind, name, description, targetProgress, active }) => ({
              kind,
              name,
              description,
              targetProgress,
              active,
            })),
          boosters: [],
        }
      }
      setPlants(nextPlants)
      setPackages(nextPackages)
      setOffersByPlant(nextOffers)
      setCatalogError(null)
      if (
        !hasInitializedDesktopEditor.current &&
        window.matchMedia("(min-width: 768px)").matches
      ) {
        const firstSpeciesWithStage = nextPlants.find((species) =>
          nextPackages.some(
            (pkg) => pkg.speciesId === species.id && pkg.growthStage !== null,
          ),
        )
        const firstStage = nextPackages.find(
          (pkg) =>
            pkg.speciesId === firstSpeciesWithStage?.id &&
            pkg.growthStage !== null,
        )
        if (firstStage) {
          hasInitializedDesktopEditor.current = true
          setEditingId(firstStage.id)
          setForm(packageToForm(firstStage))
          setEditorOpen(true)
        }
      }
    } catch (error) {
      setCatalogError(
        error instanceof Error ? error.message : "Unable to load package catalog.",
      )
    } finally {
      setHasLoadedCatalog(true)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshCatalog)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshCatalog)
    return () => {
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshCatalog)
    }
  }, [refreshCatalog])

  const editingPackage = useMemo(
    () => packages.find((pkg) => pkg.id === editingId) ?? null,
    [packages, editingId],
  )
  const editingSpecies = useMemo(() => {
    if (!editingPackage?.speciesId) return null
    return plants.find((p) => p.id === editingPackage.speciesId) ?? null
  }, [editingPackage, plants])
  const showDesktopEditor = isMdUp && plantEditorOpen

  function openEdit(pkg: WateringPackage) {
    hasInitializedDesktopEditor.current = true
    setPlantEditorOpen(false)
    setEditingId(pkg.id)
    setForm(packageToForm(pkg))
    setEditorOpen(true)
  }

  function closeEditor() {
    hasInitializedDesktopEditor.current = true
    setEditorOpen(false)
    setEditingId(null)
  }

  function openNewPlant() {
    hasInitializedDesktopEditor.current = true
    setEditorOpen(false)
    setEditingId(null)
    const unused = getUnusedNewPlantPresets(plants)
    const unlock = nextUnlockLevel(plants)
    setPlantForm(formFromPreset(unused[0] ?? NEW_PLANT_PRESETS[0], unlock))
    setPlantEditorOpen(true)
  }

  async function handleNewPlantSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = plantForm.name.trim()
    const unlockLevel = Number(plantForm.unlockLevel)
    if (!name) {
      toast.error("Could not add plant", {
        description: "Enter a plant name.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }
    if (!Number.isInteger(unlockLevel) || unlockLevel < 1) {
      toast.error("Could not add plant", {
        description: "Unlock level must be 1 or higher.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }
    if (!isPlantSkin(plantForm.skin)) {
      toast.error("Could not add plant", {
        description: "Pick a valid preset skin.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }
    if (plants.some((plant) => plant.name.toLowerCase() === name.toLowerCase())) {
      toast.error("Could not add plant", {
        description: "That plant name is already used.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }

    try {
      await createAdminPlant({
        name,
        unlockLevel,
        description: plantForm.description,
        skin: plantForm.skin,
      })
      await refreshCatalog()
      setPlantEditorOpen(false)
      toast.success("Plant added", {
        description: `"${name}" uses the ${plantForm.skin} look · Seed→Mature stages ready.`,
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
    } catch (error) {
      toast.error("Could not add plant", {
        description:
          error instanceof Error ? error.message : "Please try again.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
    }
  }

  async function handleStageSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingPackage || !editingPackage.growthStage) return

    const durationMinutes = Number(form.durationMinutes)
    const earningsPercent = Number(form.earnings)

    if (
      !Number.isFinite(durationMinutes) ||
      !Number.isInteger(durationMinutes) ||
      durationMinutes < MIN_PACKAGE_DURATION_MINUTES
    ) {
      toast.error("Invalid grow time", {
        description: `Enter a whole number of at least ${MIN_PACKAGE_DURATION_MINUTES} minute.`,
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }

    if (
      !Number.isFinite(earningsPercent) ||
      !Number.isInteger(earningsPercent) ||
      earningsPercent < MIN_PACKAGE_EARNINGS_PERCENT
    ) {
      toast.error("Invalid earnings %", {
        description: `Enter a whole number of at least ${MIN_PACKAGE_EARNINGS_PERCENT}%.`,
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }

    const band = getPackageStageBand(editingPackage.growthStage)
    const unlockLevel = editingSpecies?.unlockLevel ?? 1
    const updatedPackage = {
      ...editingPackage,
      durationMinutes,
      earningsPercent,
      price: priceForPackageStage(editingPackage.growthStage, unlockLevel),
      growthBonus: formatGrowthBonus(band?.exp ?? 0),
    }
    try {
      await saveAdminPackage(updatedPackage)
    } catch (error) {
      toast.error("Could not save stage", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    setPackages((current) =>
      current.map((pkg) =>
        pkg.id === updatedPackage.id ? updatedPackage : pkg,
      ),
    )
    closeEditor()
    toast.success("Stage updated", {
      description: `${editingSpecies?.name ?? "Plant"} · ${band?.label ?? "Stage"} · ${formatDuration(durationMinutes)} · ${formatEarningsPercent(earningsPercent)}.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
  }

  async function handleOffersChange(
    speciesId: number,
    offers: PlantGrowthOffers,
  ) {
    const bundles: GrowthBundleOffer[] = offers.bundles.map((bundle) => ({
      ...bundle,
      speciesId,
      price: priceForBundleFromPackages(bundle.kind, speciesId, packages),
    }))
    if (bundles.some((bundle) => bundle.price <= 0)) {
      toast.error("Could not save growth bundles", {
        description: "Configure active stage packages for this plant first.",
      })
      return
    }
    try {
      await saveGrowthBundles(speciesId, bundles)
      setOffersByPlant((current) => ({ ...current, [speciesId]: offers }))
    } catch (error) {
      toast.error("Could not save growth bundles", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    }
  }

  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand space-y-6">
          <AdminPageBanner page="packages" />
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-base font-medium text-slate-50">
                Plant stage investments
              </h2>
              <p className="text-sm text-slate-400">
                Add plants with a preset skin, then edit each plant’s Seed →
                Mature stages.
              </p>
            </div>
            <Button
              type="button"
              className="h-9 shrink-0 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
              onClick={openNewPlant}
            >
              <Plus className="size-4" aria-hidden />
              New plant
            </Button>
          </header>
          <Separator className="bg-slate-800/80" />
        </div>

        {catalogError ? (
          <p className="text-sm text-rose-300" role="alert">
            Package catalog could not be loaded: {catalogError}
          </p>
        ) : null}
        {!hasLoadedCatalog ? (
          <p className="text-sm text-slate-500">Loading package catalog…</p>
        ) : !catalogError && plants.length === 0 ? (
          <p className="text-sm text-slate-500">
            No plants are configured in the database yet.
          </p>
        ) : null}
        <div
          className={cn(
            "min-w-0",
            showDesktopEditor &&
              "grid items-start gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]",
          )}
        >
          {hasLoadedCatalog && !catalogError && plants.length > 0 ? (
            <ul className="min-w-0 space-y-4">
              {plants.map((species, index) => (
                <li
                  key={species.id}
                  className="login-enter"
                  style={{ animationDelay: `${index * 30}ms` }}
                >
                  <PlantPackageCard
                    species={species}
                    stages={packages.filter(pkg => pkg.speciesId === species.id && pkg.growthStage !== null)}
                    offers={
                      offersByPlant[species.id] ?? {
                        bundles: [],
                        boosters: [],
                      }
                    }
                    packages={packages}
                    isMdUp={isMdUp}
                    defaultOpen={
                      index === 0 ||
                      Boolean(
                        isMdUp &&
                          editorOpen &&
                          editingSpecies?.id === species.id,
                      )
                    }
                    editingPackageId={editorOpen ? editingId : null}
                    form={form}
                    setForm={setForm}
                    onSubmitStage={handleStageSubmit}
                    onCancelStage={closeEditor}
                    onEditStage={openEdit}
                    onOffersChange={(next) => {
                      void handleOffersChange(species.id, next)
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : null}

          {showDesktopEditor && plantEditorOpen ? (
            <section
              aria-label="New plant"
              className="sticky top-4 h-[calc(100svh-2rem)] min-h-[28rem] min-w-0 overflow-hidden rounded-2xl bg-slate-950/75 ring-1 ring-slate-700/80"
            >
              <NewPlantForm
                form={plantForm}
                setForm={setPlantForm}
                availablePresets={availablePresets}
                onSubmit={handleNewPlantSubmit}
                onCancel={() => setPlantEditorOpen(false)}
                layout="panel"
              />
            </section>
          ) : null}
        </div>

        {!isMdUp && editingSpecies && editingPackage?.growthStage ? (
          <Dialog
            open={editorOpen}
            onOpenChange={(open) => {
              if (open) setEditorOpen(true)
              else closeEditor()
            }}
          >
            <DialogContent
              showCloseButton={false}
              onEscapeKeyDown={(event) => event.preventDefault()}
              onPointerDownOutside={(event) => event.preventDefault()}
              onInteractOutside={(event) => event.preventDefault()}
              className="min-h-[18rem] max-h-[min(88svh,34rem)] w-[calc(100%-1.5rem)] gap-0 overflow-hidden border-0 bg-slate-950 p-0 text-slate-100 ring-1 ring-slate-700/80"
            >
              <DialogHeader className="sr-only">
                <DialogTitle>Edit stage</DialogTitle>
                <DialogDescription>
                  Edit grow time and earnings for this plant stage.
                </DialogDescription>
              </DialogHeader>
              <StageEditForm
                species={editingSpecies}
                stage={editingPackage.growthStage}
                form={form}
                setForm={setForm}
                onSubmit={handleStageSubmit}
                onCancel={closeEditor}
                layout="panel"
              />
            </DialogContent>
          </Dialog>
        ) : null}

        {!isMdUp ? (
          <Dialog
            open={plantEditorOpen}
            onOpenChange={(open) => {
              if (open) setPlantEditorOpen(true)
              else setPlantEditorOpen(false)
            }}
          >
            <DialogContent
              showCloseButton={false}
              onEscapeKeyDown={(event) => event.preventDefault()}
              onPointerDownOutside={(event) => event.preventDefault()}
              onInteractOutside={(event) => event.preventDefault()}
              className="max-h-[min(88svh,34rem)] w-[calc(100%-1.5rem)] gap-0 overflow-y-auto border-0 bg-slate-950 p-0 text-slate-100 ring-1 ring-slate-700/80"
            >
              <DialogHeader className="sr-only">
                <DialogTitle>New plant</DialogTitle>
                <DialogDescription>
                  Add a plant with a preset look and auto-created stages.
                </DialogDescription>
              </DialogHeader>
              <NewPlantForm
                form={plantForm}
                setForm={setPlantForm}
                availablePresets={availablePresets}
                onSubmit={handleNewPlantSubmit}
                onCancel={() => setPlantEditorOpen(false)}
                layout="modal"
              />
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
    </div>
  )
}
