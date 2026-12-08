"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from "react"
import { cn } from "cn"
import {
  Eraser,
  GripVertical,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { removePlantImageBackground } from "@/lib/admin/remove-plant-background"
import { PLANT_SPECIES_VISUALS } from "@/components/plants/species"
import {
  MIN_PACKAGE_DURATION_MINUTES,
  MIN_PACKAGE_EARNINGS_PERCENT,
  MIN_PACKAGE_PRICE,
  formatDuration,
  formatEarningsPercent,
  formatGrowthBonus,
  getPackageStageBand,
  type PackageGrowthStage,
  type PackageStatus,
  type WateringPackage,
} from "@/lib/mock/packages"
import {
  claimAmountFromPercent,
  visualStageFromProgress,
} from "@/lib/mock/plant"
import {
  getAvailableAppPlantLooks,
  isPlantSkin,
  plantSkinCssClass,
  type AppPlantLook,
  type PlantSkin,
  type PlantSpecies,
} from "@/lib/mock/plant-species"
import {
  APP_DATA_UPDATED_EVENT,
  createAdminPlant,
  deleteAdminPlant,
  loadPackages,
  loadPlantSpecies,
  reorderAdminPlants,
  saveAdminPackage,
  saveAdminPlantSpecies,
  uploadPlantImage,
} from "@/lib/supabase/data"
import { PlantMatureImage } from "@/components/plants/PlantMatureImage"

import "@/components/plants/plant-growth.css"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

type StageFormState = {
  durationMinutes: string
  earnings: string
  description: string
  notes: string
  status: PackageStatus
}

function packageToForm(
  pkg: WateringPackage,
  speciesDescription?: string,
): StageFormState {
  return {
    durationMinutes: String(pkg.durationMinutes),
    earnings: String(pkg.earningsPercent),
    description: speciesDescription ?? pkg.description ?? "",
    notes: pkg.notes ?? "",
    status: pkg.status,
  }
}

function PlantPreview({
  skin,
  label,
  progress = 100,
  imageUrl,
  className,
}: {
  skin: string
  label?: string
  progress?: number
  imageUrl?: string | null
  className?: string
}) {
  const customSrc = imageUrl?.trim() || ""
  if (customSrc) {
    return (
      <div
        className={cn(
          "relative overflow-hidden rounded-xl bg-slate-950/60 ring-1 ring-slate-700/70",
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={customSrc}
          alt={`${label ?? skin} preview`}
          className="h-full w-full object-contain object-bottom p-1"
        />
      </div>
    )
  }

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

function StageEditForm({
  species,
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
  const earningsNumber = Number(form.earnings)
  const harvest =
    form.earnings !== "" &&
    Number.isFinite(earningsNumber) &&
    earningsNumber >= MIN_PACKAGE_EARNINGS_PERCENT
      ? claimAmountFromPercent(MIN_PACKAGE_PRICE, earningsNumber)
      : null
  const labelClass = "text-xs font-medium text-slate-400"
  const fieldClass =
    "h-11 border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15"
  const outcomeReady =
    harvest != null && Number.isFinite(Number(form.durationMinutes))

  return (
    <form
      onSubmit={onSubmit}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="shrink-0 border-b border-slate-800 px-4 py-3">
        <h2 className="text-base font-semibold text-slate-50">
          {species.name}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Members invest from {pesoFormatter.format(MIN_PACKAGE_PRICE)}.
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <p className="rounded-lg bg-slate-900 px-3 py-2.5 text-sm leading-snug text-slate-200">
          {outcomeReady ? (
            <>
              <span className="font-semibold tabular-nums text-slate-50">
                {pesoFormatter.format(MIN_PACKAGE_PRICE)}
              </span>
              {" will become "}
              <span className="font-semibold tabular-nums text-lime-300">
                {pesoFormatter.format(harvest)}
              </span>
              {" in "}
              <span className="font-semibold tabular-nums text-cyan-300">
                {formatDuration(Number(form.durationMinutes))}
              </span>
            </>
          ) : (
            "Fill the fields below to preview the member outcome."
          )}
        </p>

        <div className="grid grid-cols-2 gap-3">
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`stage-notes-${layout}`} className={labelClass}>
            Promo label
          </Label>
          <Input
            id={`stage-notes-${layout}`}
            value={form.notes}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                notes: event.target.value,
              }))
            }
            placeholder="Optional · e.g. New"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-800 bg-slate-950 px-4 py-3">
        <Button
          type="button"
          variant="outline"
          className="h-11 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="h-11 bg-lime-400 text-base font-semibold text-slate-950 hover:bg-lime-300"
        >
          Save
        </Button>
      </div>
    </form>
  )
}

function comparePlantOrder(left: PlantSpecies[], right: PlantSpecies[]) {
  if (left.length !== right.length) return false
  for (let i = 0; i < left.length; i++) {
    if (left[i]?.id !== right[i]?.id) return false
  }
  return true
}

function sortPlantsForDisplay(plants: PlantSpecies[]) {
  return [...plants].sort((left, right) => {
    const leftOrder = left.sortOrder ?? left.unlockLevel ?? 0
    const rightOrder = right.sortOrder ?? right.unlockLevel ?? 0
    if (leftOrder !== rightOrder) return leftOrder - rightOrder
    return left.id - right.id
  })
}

function movePlantToIndex(
  plants: PlantSpecies[],
  sourceId: number,
  insertAt: number,
) {
  const from = plants.findIndex((plant) => plant.id === sourceId)
  if (from < 0) return plants
  const next = [...plants]
  const [moved] = next.splice(from, 1)
  if (!moved) return plants
  const clamped = Math.max(0, Math.min(insertAt, next.length))
  next.splice(clamped, 0, moved)
  return next
}

function insertIndexFromPointer(
  container: HTMLElement,
  clientY: number,
  draggingId: number,
) {
  const rows = Array.from(
    container.querySelectorAll<HTMLElement>("[data-plant-row-id]"),
  ).filter((row) => Number(row.dataset.plantRowId) !== draggingId)

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]
    if (!row) continue
    const rect = row.getBoundingClientRect()
    if (clientY < rect.top + rect.height / 2) return index
  }
  return rows.length
}

function PackageTableRow({
  species,
  maturePackage,
  onEditStage,
  onToggleStatus,
  onDeletePlant,
  onReorderPointerDown,
  isDragging,
  reorderActive,
  statusBusy,
  deleteBusy,
  reorderBusy,
  index,
}: {
  species: PlantSpecies
  maturePackage: WateringPackage | null
  onEditStage: (pkg: WateringPackage) => void
  onToggleStatus: (pkg: WateringPackage, next: PackageStatus) => void
  onDeletePlant: (species: PlantSpecies) => void
  onReorderPointerDown: (
    speciesId: number,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => void
  isDragging: boolean
  reorderActive: boolean
  statusBusy: boolean
  deleteBusy: boolean
  reorderBusy: boolean
  index: number
}) {
  const listed = maturePackage?.status === "active"
  const promo = maturePackage?.notes?.trim() || null

  return (
    <TableRow
      data-plant-row-id={species.id}
      className={cn(
        "plant-reorder-row border-slate-800/80",
        !reorderActive && "members-row-enter hover:bg-slate-900/40",
        isDragging && "relative z-10",
      )}
      style={{ animationDelay: reorderActive ? "0ms" : `${index * 30}ms` }}
      data-dragging={isDragging ? "true" : undefined}
    >
      <TableCell className="h-[5.25rem] px-4 py-3 sm:px-5 lg:h-[6.25rem] lg:py-5">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            title="Drag to reorder"
            aria-label={`Drag to reorder ${species.name}`}
            disabled={reorderBusy}
            onPointerDown={(event) => {
              if (reorderBusy || event.button !== 0) return
              onReorderPointerDown(species.id, event)
            }}
            className={cn(
              "inline-flex size-9 shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50",
              isDragging &&
                "cursor-grabbing bg-lime-400/20 text-lime-300 ring-1 ring-lime-400/50",
              reorderActive &&
                !isDragging &&
                "text-slate-400 hover:text-lime-300",
            )}
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </button>
          <PlantPreview
            skin={species.skin}
            label={species.name}
            imageUrl={species.imageUrl}
            className="size-16 shrink-0 sm:size-[4.75rem]"
          />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-50">{species.name}</p>
            <p className="truncate text-xs text-slate-500 md:hidden">
              {maturePackage
                ? `+${maturePackage.earningsPercent}% · ${formatDuration(maturePackage.durationMinutes)}`
                : "Not configured"}
            </p>
            {promo ? (
              <p className="mt-0.5 truncate text-[11px] font-medium text-amber-200/90 md:hidden">
                {promo}
              </p>
            ) : null}
          </div>
        </div>
      </TableCell>
      <TableCell className="hidden text-sm text-slate-100 tabular-nums md:table-cell">
        {maturePackage
          ? formatEarningsPercent(maturePackage.earningsPercent)
          : "—"}
      </TableCell>
      <TableCell className="hidden text-sm text-slate-300 md:table-cell">
        {maturePackage
          ? formatDuration(maturePackage.durationMinutes)
          : "—"}
      </TableCell>
      <TableCell className="hidden text-sm text-slate-300 xl:table-cell">
        {promo ? (
          <span className="rounded-md bg-amber-300/10 px-1.5 py-0.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/25">
            {promo}
          </span>
        ) : (
          <span className="text-slate-600">—</span>
        )}
      </TableCell>
      <TableCell>
        {maturePackage ? (
          <Switch
            checked={listed}
            disabled={statusBusy}
            onCheckedChange={(checked) =>
              onToggleStatus(
                maturePackage,
                checked ? "active" : "unavailable",
              )
            }
            aria-label={
              listed
                ? `Hide ${species.name} from the member package list`
                : `Show ${species.name} on the member package list`
            }
          />
        ) : (
          <span className="text-xs text-slate-600">—</span>
        )}
      </TableCell>
      <TableCell className="px-4 text-right sm:px-5">
        <div className="flex items-center justify-end gap-1">
          {maturePackage ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${species.name}`}
              className="text-slate-400 hover:bg-transparent hover:text-slate-100"
              onClick={() => onEditStage(maturePackage)}
            >
              <Pencil aria-hidden="true" className="size-4" />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${species.name}`}
            disabled={deleteBusy}
            className="text-rose-300/80 hover:bg-transparent hover:text-rose-200 disabled:opacity-50"
            onClick={() => onDeletePlant(species)}
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

type NewPlantFormState = {
  sourcePlantId: string
  name: string
  unlockLevel: string
  description: string
  skin: PlantSkin
  imageUrl: string | null
  imageFile: File | null
}

function emptyNewPlantForm(unlockLevel: number): NewPlantFormState {
  return {
    sourcePlantId: "",
    name: "",
    unlockLevel: String(unlockLevel),
    description: "",
    skin: "Sprout",
    imageUrl: null,
    imageFile: null,
  }
}

function formFromAppPlantLook(
  look: AppPlantLook,
  unlockLevel: number,
  previousImageUrl?: string | null,
): NewPlantFormState {
  if (previousImageUrl?.startsWith("blob:")) {
    URL.revokeObjectURL(previousImageUrl)
  }
  return {
    sourcePlantId: look.id,
    name: look.name,
    unlockLevel: String(unlockLevel),
    description: look.description,
    skin: look.skin,
    imageUrl: null,
    imageFile: null,
  }
}

function nextUnlockLevel(plants: PlantSpecies[]) {
  return Math.max(...plants.map((p) => p.unlockLevel), 0) + 1
}

function NewPlantForm({
  form,
  setForm,
  availableAppPlants,
  onSubmit,
  onCancel,
  submitting,
}: {
  form: NewPlantFormState
  setForm: Dispatch<SetStateAction<NewPlantFormState>>
  availableAppPlants: readonly AppPlantLook[]
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
  submitting: boolean
}) {
  const [removingBackground, setRemovingBackground] = useState(false)
  const labelClass = "text-xs text-slate-400"
  const fieldClass =
    "h-10 border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15"
  const usingUpload = Boolean(form.imageFile)
  const canSubmit =
    form.name.trim().length > 0 &&
    (usingUpload ? Boolean(form.imageUrl) : Boolean(form.sourcePlantId))
  const busy = submitting || removingBackground

  async function handleRemoveBackground() {
    if (!form.imageFile || removingBackground) return
    setRemovingBackground(true)
    try {
      const cutout = await removePlantImageBackground(form.imageFile)
      const previewUrl = URL.createObjectURL(cutout)
      setForm((current) => {
        if (current.imageUrl?.startsWith("blob:")) {
          URL.revokeObjectURL(current.imageUrl)
        }
        return {
          ...current,
          imageFile: cutout,
          imageUrl: previewUrl,
        }
      })
      toast.success("Background removed", {
        description: "Preview updated. Add the plant when ready.",
      })
    } catch (error) {
      toast.error("Could not remove background", {
        description:
          error instanceof Error
            ? error.message
            : "Try another image or retry in a moment.",
      })
    } finally {
      setRemovingBackground(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-slate-800 px-4 py-3">
        <h2 className="text-base font-semibold text-slate-50">New plant</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Choose an unused app plant or upload a custom image.
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <div className="space-y-1.5">
          <Label className={labelClass}>Plant look</Label>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {availableAppPlants.map((look) => {
              const selected = !usingUpload && form.sourcePlantId === look.id
              return (
                <li key={look.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setForm((current) =>
                        formFromAppPlantLook(
                          look,
                          Number(current.unlockLevel) || 1,
                          current.imageUrl,
                        ),
                      )
                    }
                    className={cn(
                      "flex w-full flex-col items-center gap-2 rounded-xl p-2.5 text-center ring-1 transition-colors",
                      selected
                        ? "bg-lime-400/10 ring-lime-400/50"
                        : "bg-slate-900/55 ring-slate-700/60 hover:bg-slate-900 hover:ring-slate-600",
                      busy && "pointer-events-none opacity-60",
                    )}
                  >
                    <div className="flex h-20 w-full items-end justify-center overflow-hidden rounded-lg bg-slate-950/50">
                      <PlantMatureImage
                        species={{
                          name: look.name,
                          skin: look.skin,
                        }}
                        className="h-full w-auto max-w-full"
                        sizes="96px"
                      />
                    </div>
                    <span className="truncate text-xs font-semibold text-slate-50">
                      {look.name}
                    </span>
                  </button>
                </li>
              )
            })}
            <li>
              <label
                htmlFor="new-plant-image"
                className={cn(
                  "flex h-full min-h-[8.5rem] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl p-2.5 text-center ring-1 transition-colors",
                  usingUpload
                    ? "bg-lime-400/10 ring-lime-400/50"
                    : "border border-dashed border-slate-600 bg-slate-900/55 ring-transparent hover:border-cyan-400/40 hover:bg-slate-900",
                  busy && "pointer-events-none opacity-60",
                )}
              >
                {usingUpload && form.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.imageUrl}
                    alt="Upload preview"
                    className="h-20 w-auto max-w-full object-contain"
                  />
                ) : (
                  <ImagePlus className="size-7 text-slate-400" aria-hidden />
                )}
                <span className="text-xs font-semibold text-slate-50">
                  {usingUpload ? "Custom upload" : "Upload image"}
                </span>
                <input
                  id="new-plant-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  className="sr-only"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null
                    if (!file) return
                    const previewUrl = URL.createObjectURL(file)
                    setForm((current) => {
                      if (current.imageUrl?.startsWith("blob:")) {
                        URL.revokeObjectURL(current.imageUrl)
                      }
                      return {
                        ...current,
                        sourcePlantId: "",
                        imageFile: file,
                        imageUrl: previewUrl,
                        skin: "Sprout",
                        name: current.name.trim() || "",
                        description: current.description,
                      }
                    })
                  }}
                />
              </label>
            </li>
          </ul>
          {usingUpload ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void handleRemoveBackground()}
              className="h-9 w-full border-slate-700 bg-transparent text-slate-200 hover:bg-slate-900 hover:text-slate-50"
            >
              <Eraser aria-hidden="true" className="size-4" />
              {removingBackground ? "Removing background…" : "Remove background"}
            </Button>
          ) : null}
          {availableAppPlants.length === 0 ? (
            <p className="text-xs text-slate-500">
              Every built-in app plant is already listed. Upload a custom image
              to add another.
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="new-plant-name" className={labelClass}>
            Name
          </Label>
          <Input
            id="new-plant-name"
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
            placeholder="Plant name"
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="new-plant-description" className={labelClass}>
            Description
          </Label>
          <Input
            id="new-plant-description"
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            placeholder="Optional short blurb"
            className={fieldClass}
          />
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-800 px-4 py-3">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          className="h-11 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!canSubmit || busy}
          className="h-11 bg-lime-400 font-semibold text-slate-950 hover:bg-lime-300 disabled:opacity-50"
        >
          {submitting ? "Adding…" : "Add plant"}
        </Button>
      </div>
    </form>
  )
}

export default function PackagesPage() {
  const [plants, setPlants] = useState<PlantSpecies[]>([])
  const [packages, setPackages] = useState<WateringPackage[]>([])
  const [hasLoadedCatalog, setHasLoadedCatalog] = useState(false)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [plantEditorOpen, setPlantEditorOpen] = useState(false)
  const [plantSubmitting, setPlantSubmitting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const hasInitializedDesktopEditor = useRef(false)
  const [form, setForm] = useState<StageFormState>({
    durationMinutes: "1",
    earnings: "10",
    description: "",
    notes: "",
    status: "active",
  })
  const [plantForm, setPlantForm] = useState<NewPlantFormState>(() =>
    emptyNewPlantForm(1),
  )
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null)
  const [deletingPlant, setDeletingPlant] = useState<PlantSpecies | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [reorderBusy, setReorderBusy] = useState(false)
  const [draggingSpeciesId, setDraggingSpeciesId] = useState<number | null>(
    null,
  )
  const [previewPlants, setPreviewPlants] = useState<PlantSpecies[] | null>(
    null,
  )
  const [dragGhost, setDragGhost] = useState<{
    name: string
    index: number
    x: number
    y: number
  } | null>(null)
  const dragBaselineRef = useRef<PlantSpecies[]>([])
  const draggingIdRef = useRef<number | null>(null)
  const previewIndexRef = useRef<number | null>(null)
  const previewPlantsRef = useRef<PlantSpecies[] | null>(null)
  const tableListRef = useRef<HTMLElement | null>(null)
  const ghostOffsetRef = useRef({ x: 16, y: 18 })
  const availableAppPlants = useMemo(
    () => getAvailableAppPlantLooks(plants),
    [plants],
  )
  const orderedPlants = useMemo(() => sortPlantsForDisplay(plants), [plants])
  const displayPlants = previewPlants ?? orderedPlants
  const reorderActive = draggingSpeciesId != null
  const matureBySpeciesId = useMemo(() => {
    const map = new Map<number, WateringPackage>()
    for (const pkg of packages) {
      if (pkg.growthStage === "mature" && pkg.speciesId != null) {
        map.set(pkg.speciesId, pkg)
      }
    }
    return map
  }, [packages])

  const refreshCatalog = useCallback(async () => {
    try {
      const [nextPlants, nextPackages] = await Promise.all([
        loadPlantSpecies({ includeDisabled: true }),
        loadPackages({ includeUnavailable: true }),
      ])
      setPlants(nextPlants)
      setPackages(nextPackages)
      setCatalogError(null)
      hasInitializedDesktopEditor.current = true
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
  function openEdit(pkg: WateringPackage) {
    hasInitializedDesktopEditor.current = true
    setPlantEditorOpen(false)
    setEditingId(pkg.id)
    const species = plants.find((plant) => plant.id === pkg.speciesId)
    setForm(packageToForm(pkg, species?.description))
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
    const unlock = nextUnlockLevel(plants)
    const unused = getAvailableAppPlantLooks(plants)
    setPlantForm(
      unused[0]
        ? formFromAppPlantLook(unused[0], unlock)
        : emptyNewPlantForm(unlock),
    )
    setPlantEditorOpen(true)
  }

  async function handleNewPlantSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = plantForm.name.trim()
    const unlockLevel = Number(plantForm.unlockLevel)
    const usingUpload = Boolean(plantForm.imageFile)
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
    if (!usingUpload && !plantForm.sourcePlantId) {
      toast.error("Could not add plant", {
        description: "Pick an available app plant or upload an image.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }
    if (usingUpload && !plantForm.imageFile) {
      toast.error("Could not add plant", {
        description: "Upload a plant image.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }
    if (!isPlantSkin(plantForm.skin)) {
      toast.error("Could not add plant", {
        description: "Pick a valid plant look.",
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

    setPlantSubmitting(true)
    try {
      let imageUrl: string | null = null
      if (usingUpload && plantForm.imageFile) {
        imageUrl = await uploadPlantImage(plantForm.imageFile)
      }
      await createAdminPlant({
        name,
        unlockLevel,
        description: plantForm.description,
        skin: plantForm.skin,
        imageUrl,
      })
      await refreshCatalog()
      if (plantForm.imageUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(plantForm.imageUrl)
      }
      setPlantEditorOpen(false)
      toast.success("Plant added", {
        description: usingUpload
          ? `"${name}" was added with your uploaded image.`
          : `"${name}" was added from the app plants.`,
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
    } catch (error) {
      toast.error("Could not add plant", {
        description:
          error instanceof Error ? error.message : "Please try again.",
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
    } finally {
      setPlantSubmitting(false)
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
    const memberBlurb = form.description.trim()
    const promoNotes = form.notes.trim()
    const updatedPackage: WateringPackage = {
      ...editingPackage,
      durationMinutes,
      earningsPercent,
      price: MIN_PACKAGE_PRICE,
      growthBonus: formatGrowthBonus(band?.exp ?? 100),
      name: editingSpecies?.name ?? "Plant",
      description:
        memberBlurb ||
        `${editingSpecies?.name ?? "Plant"} plant package.`,
      notes: promoNotes,
      notesExpiresAt: promoNotes ? null : editingPackage.notesExpiresAt,
      status: editingPackage.status,
    }
    try {
      await saveAdminPackage(updatedPackage)
      if (editingSpecies) {
        await saveAdminPlantSpecies({
          id: editingSpecies.id,
          description:
            memberBlurb ||
            editingSpecies.description ||
            `${editingSpecies.name} plant.`,
        })
      }
      await refreshCatalog()
    } catch (error) {
      toast.error("Could not save package", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    closeEditor()
    toast.success("Package updated", {
      description: `${editingSpecies?.name ?? "Plant"} · Mature · ${pesoFormatter.format(updatedPackage.price)} · ${formatDuration(durationMinutes)} · ${formatEarningsPercent(earningsPercent)}.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
  }

  async function confirmDeletePlant() {
    if (!deletingPlant) return
    const removed = deletingPlant
    setDeleteBusy(true)
    try {
      await deleteAdminPlant(removed.id)
      if (editingPackage?.speciesId === removed.id) closeEditor()
      setDeletingPlant(null)
      await refreshCatalog()
      toast.success("Plant deleted", {
        description: `"${removed.name}" was removed from the catalog.`,
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
    } catch (error) {
      toast.error("Could not delete plant", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setDeleteBusy(false)
    }
  }

  function clearReorderVisuals() {
    draggingIdRef.current = null
    previewIndexRef.current = null
    previewPlantsRef.current = null
    dragBaselineRef.current = []
    document.body.classList.remove("plant-reorder-dragging")
    setDraggingSpeciesId(null)
    setPreviewPlants(null)
    setDragGhost(null)
  }

  function previewReorderAtPointer(clientY: number) {
    const draggingId = draggingIdRef.current
    const list = tableListRef.current
    if (draggingId == null || !list) return

    const insertAt = insertIndexFromPointer(list, clientY, draggingId)
    if (insertAt === previewIndexRef.current) return

    const next = movePlantToIndex(
      dragBaselineRef.current,
      draggingId,
      insertAt,
    )
    previewIndexRef.current = insertAt
    previewPlantsRef.current = next
    setPreviewPlants(next)
  }

  async function commitReorder(nextPlants: PlantSpecies[]) {
    const withOrder = nextPlants.map((plant, index) => ({
      ...plant,
      sortOrder: (index + 1) * 10,
    }))
    if (comparePlantOrder(withOrder, orderedPlants)) {
      clearReorderVisuals()
      return
    }

    const previous = plants
    setPlants(withOrder)
    clearReorderVisuals()
    setReorderBusy(true)
    try {
      await reorderAdminPlants(withOrder.map((plant) => plant.id))
    } catch (error) {
      setPlants(previous)
      toast.error("Could not reorder plants", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setReorderBusy(false)
    }
  }

  function handleReorderPointerDown(
    speciesId: number,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (reorderBusy) return
    event.preventDefault()

    const baseline = sortPlantsForDisplay(plants)
    const startIndex = baseline.findIndex((plant) => plant.id === speciesId)
    const plant = baseline[startIndex]
    if (!plant || startIndex < 0) return

    dragBaselineRef.current = baseline
    draggingIdRef.current = speciesId
    previewIndexRef.current = startIndex
    previewPlantsRef.current = baseline
    ghostOffsetRef.current = { x: 16, y: 18 }
    setDraggingSpeciesId(speciesId)
    setPreviewPlants(baseline)
    setDragGhost({
      name: plant.name,
      index: startIndex,
      x: event.clientX,
      y: event.clientY,
    })

    const pointerId = event.pointerId
    document.body.classList.add("plant-reorder-dragging")
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      if (draggingIdRef.current == null) return
      previewReorderAtPointer(moveEvent.clientY)
      setDragGhost({
        name: plant.name,
        index: previewIndexRef.current ?? startIndex,
        x: moveEvent.clientX,
        y: moveEvent.clientY,
      })
    }
    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      document.body.classList.remove("plant-reorder-dragging")
      const next = previewPlantsRef.current
      if (!next) {
        clearReorderVisuals()
        return
      }
      void commitReorder(next)
    }

    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
  }

  async function handleToggleStatus(
    pkg: WateringPackage,
    next: PackageStatus,
  ) {
    if (pkg.status === next || statusBusyId === pkg.id) return
    const previous = pkg.status
    setStatusBusyId(pkg.id)
    setPackages((current) =>
      current.map((row) =>
        row.id === pkg.id ? { ...row, status: next } : row,
      ),
    )
    try {
      await saveAdminPackage({ ...pkg, status: next })
      toast.success(
        next === "active" ? "Shown on member list" : "Hidden from member list",
        {
          description:
            next === "active"
              ? `${pkg.name} appears on the member package list.`
              : `${pkg.name} is removed from the member package list.`,
        },
      )
    } catch (error) {
      setPackages((current) =>
        current.map((row) =>
          row.id === pkg.id ? { ...row, status: previous } : row,
        ),
      )
      toast.error("Could not update visibility", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setStatusBusyId(null)
    }
  }

  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      {dragGhost ? (
        <div
          aria-hidden="true"
          className="plant-reorder-ghost fixed z-[120]"
          style={{
            left: dragGhost.x + ghostOffsetRef.current.x,
            top: dragGhost.y,
            transform: "translateY(-50%)",
          }}
        >
          <span className="plant-reorder-ghost-index">
            {String(dragGhost.index + 1).padStart(2, "0")}
          </span>
          <span>{dragGhost.name}</span>
        </div>
      ) : null}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand space-y-6">
          <AdminPageBanner page="packages" />
          {catalogError ? (
            <p className="text-sm text-rose-300" role="alert">
              Package catalog could not be loaded: {catalogError}
              <button
                type="button"
                onClick={() => void refreshCatalog()}
                className="ml-2 underline"
              >
                Retry
              </button>
            </p>
          ) : null}
        </div>

        <section
          ref={tableListRef}
          aria-label="Mature plant packages"
          className={cn(
            "login-enter login-enter-form overflow-hidden rounded-xl bg-slate-950/55 ring-1 ring-slate-800/80 backdrop-blur-sm transition-[box-shadow,ring-color] duration-150",
            reorderActive &&
              "plant-reorder-active select-none ring-lime-400/35 shadow-[0_0_0_1px_rgb(163_230_53_/_0.14)]",
          )}
        >
          <div className="flex flex-col gap-3 border-b border-slate-800/80 px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
            <div>
              <h2 className="text-base font-medium text-slate-50">
                Mature plant packages
              </h2>
              <p className="text-sm text-slate-400">
                Drag rows to set member order · invest from{" "}
                {pesoFormatter.format(MIN_PACKAGE_PRICE)}
                {hasLoadedCatalog && !catalogError
                  ? ` · ${displayPlants.length} plants`
                  : ""}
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
          </div>

          <Table>
            <TableHeader>
              <TableRow className="border-slate-800/80 hover:bg-transparent">
                <TableHead className="px-4 text-slate-400 sm:px-5">
                  Plant
                </TableHead>
                <TableHead className="hidden text-slate-400 md:table-cell">
                  Earnings
                </TableHead>
                <TableHead className="hidden text-slate-400 md:table-cell">
                  Duration
                </TableHead>
                <TableHead className="hidden text-slate-400 xl:table-cell">
                  Note
                </TableHead>
                <TableHead className="text-slate-400">On list</TableHead>
                <TableHead className="w-12 px-4 text-right text-slate-400 sm:px-5">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!hasLoadedCatalog ? (
                <TableRow className="border-0 hover:bg-transparent">
                  <TableCell
                    colSpan={6}
                    className="h-32 px-4 text-center align-middle text-sm text-slate-500 sm:px-5"
                  >
                    Loading package catalog…
                  </TableCell>
                </TableRow>
              ) : catalogError || displayPlants.length === 0 ? (
                <TableRow className="border-0 hover:bg-transparent">
                  <TableCell
                    colSpan={6}
                    className="h-32 px-4 text-center align-middle text-sm text-slate-500 sm:px-5"
                  >
                    {catalogError
                      ? "Could not load plants."
                      : "No plants yet. Add one to get started."}
                  </TableCell>
                </TableRow>
              ) : (
                displayPlants.map((species, index) => {
                  const maturePackage =
                    matureBySpeciesId.get(species.id) ?? null
                  return (
                    <PackageTableRow
                      key={species.id}
                      species={species}
                      maturePackage={maturePackage}
                      onEditStage={openEdit}
                      onToggleStatus={handleToggleStatus}
                      onDeletePlant={setDeletingPlant}
                      onReorderPointerDown={handleReorderPointerDown}
                      isDragging={draggingSpeciesId === species.id}
                      reorderActive={reorderActive}
                      statusBusy={statusBusyId === maturePackage?.id}
                      deleteBusy={
                        deleteBusy && deletingPlant?.id === species.id
                      }
                      reorderBusy={reorderBusy}
                      index={index}
                    />
                  )
                })
              )}
            </TableBody>
          </Table>
        </section>

        {editingSpecies && editingPackage?.growthStage ? (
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
              overlayClassName="bg-black/70 supports-backdrop-filter:backdrop-blur-sm"
              className="flex max-h-[min(92svh,36rem)] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden border-0 bg-slate-950 p-0 text-slate-100 ring-1 ring-slate-700/80 sm:max-w-lg"
            >
              <DialogHeader className="sr-only">
                <DialogTitle>Edit mature package</DialogTitle>
                <DialogDescription>
                  Edit earnings %, grow time, and promo label. Members invest
                  from {pesoFormatter.format(MIN_PACKAGE_PRICE)}.
                </DialogDescription>
              </DialogHeader>
              <StageEditForm
                species={editingSpecies}
                stage={editingPackage.growthStage}
                form={form}
                setForm={setForm}
                onSubmit={handleStageSubmit}
                onCancel={closeEditor}
                layout="modal"
              />
            </DialogContent>
          </Dialog>
        ) : null}

        <AlertDialog
          open={deletingPlant !== null}
          onOpenChange={(open) => {
            if (!open && !deleteBusy) setDeletingPlant(null)
          }}
        >
          <AlertDialogContent
            overlayClassName="bg-black/70 supports-backdrop-filter:backdrop-blur-sm"
            className="border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700"
          >
            <AlertDialogHeader>
              <AlertDialogTitle className="text-slate-50">
                Delete plant?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400">
                {deletingPlant
                  ? `"${deletingPlant.name}" and its package will be removed. This cannot be undone.`
                  : "This plant will be removed."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="border-slate-800 bg-slate-900/60">
              <AlertDialogCancel
                disabled={deleteBusy}
                className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100"
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={deleteBusy}
                className="bg-rose-500 text-white hover:bg-rose-400"
                onClick={(event) => {
                  event.preventDefault()
                  void confirmDeletePlant()
                }}
              >
                {deleteBusy ? "Deleting…" : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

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
            overlayClassName="bg-black/70 supports-backdrop-filter:backdrop-blur-sm"
            className="flex max-h-[min(92svh,40rem)] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden border-0 bg-slate-950 p-0 text-slate-100 ring-1 ring-slate-700/80 sm:max-w-lg"
          >
            <DialogHeader className="sr-only">
              <DialogTitle>New plant</DialogTitle>
              <DialogDescription>
                Add a plant from a default app look or upload a custom image.
              </DialogDescription>
            </DialogHeader>
            <NewPlantForm
              form={plantForm}
              setForm={setPlantForm}
              availableAppPlants={availableAppPlants}
              onSubmit={handleNewPlantSubmit}
              onCancel={() => setPlantEditorOpen(false)}
              submitting={plantSubmitting}
            />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
