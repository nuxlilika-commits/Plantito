"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { ArrowLeft, Eye, GripVertical, Monitor, Smartphone } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import type { MouseEvent as ReactMouseEvent } from "react"

import {
  LandingPageRenderer,
  type LandingPagePreviewMode,
} from "@/components/landing-page/landing-page-renderer"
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
  createLandingSection,
  DEFAULT_LANDING_PAGE,
  isLandingPageContent,
  LANDING_FONTS,
  LANDING_PALETTES,
  LANDING_SECTION_TYPES,
  type LandingHighlightItem,
  type LandingSection,
  type LandingSectionType,
} from "@/lib/landing-page"
import {
  loadLandingDraft,
  loadLandingDraftVersion,
  publishLandingDraft,
  saveLandingDraft,
  uploadLandingMedia,
} from "@/lib/supabase/landing-page"

const fieldClassName =
  "h-10 w-full rounded-md border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-none focus-visible:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/15"
const textAreaClassName =
  "w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus-visible:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/15"

type RibbonPanel = "style" | "sections" | "block"

export function LandingPageEditor() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeDraftId = searchParams.get("draft") || null
  const [content, setContent] = useState(DEFAULT_LANDING_PAGE)
  const [savedContent, setSavedContent] = useState(DEFAULT_LANDING_PAGE)
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    DEFAULT_LANDING_PAGE.sections[0]?.id ?? null,
  )
  const [loadedDraftId, setLoadedDraftId] = useState<string | null | undefined>(
    undefined,
  )
  const loading = loadedDraftId !== activeDraftId
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ribbonPanel, setRibbonPanel] = useState<RibbonPanel | null>(null)
  const [previewMode, setPreviewMode] =
    useState<LandingPagePreviewMode>("desktop")
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const loadDraft = activeDraftId
      ? loadLandingDraftVersion(activeDraftId).then((draft) => draft.content)
      : loadLandingDraft()
    void loadDraft
      .then((draft) => {
        if (!active) return
        setContent(draft)
        setSavedContent(draft)
        setSelectedSectionId(draft.sections[0]?.id ?? null)
        setError(null)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the landing page draft.",
          )
        }
      })
      .finally(() => {
        if (active) setLoadedDraftId(activeDraftId)
      })
    return () => {
      active = false
    }
  }, [activeDraftId])

  const selectedSection =
    content.sections.find((section) => section.id === selectedSectionId) ?? null
  const isDirty = JSON.stringify(content) !== JSON.stringify(savedContent)
  const hasPendingChanges = isDirty || busy || uploading

  useEffect(() => {
    if (!hasPendingChanges) return

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", warnBeforeUnload)
    return () => window.removeEventListener("beforeunload", warnBeforeUnload)
  }, [hasPendingChanges])

  function handleNavigationAttempt(
    event: ReactMouseEvent<HTMLAnchorElement>,
    href: string,
  ) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    if (busy || uploading) {
      event.preventDefault()
      toast.error("Please wait for the current save or upload to finish.")
      return
    }
    if (!hasPendingChanges) return
    event.preventDefault()
    setPendingNavigation(href)
  }

  function leaveWithoutSaving() {
    if (!pendingNavigation) return
    const destination = pendingNavigation
    setPendingNavigation(null)
    router.push(destination)
  }

  function updateSection(id: string, patch: Partial<LandingSection>) {
    setContent((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === id ? { ...section, ...patch } : section,
      ),
    }))
  }

  function updateHighlight(
    sectionId: string,
    highlightIndex: number,
    patch: Partial<LandingHighlightItem>,
  ) {
    setContent((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId && section.highlights
          ? {
              ...section,
              highlights: section.highlights.map((highlight, index) =>
                index === highlightIndex ? { ...highlight, ...patch } : highlight,
              ),
            }
          : section,
      ),
    }))
  }

  function addHighlight(section: LandingSection) {
    if (!section.highlights || section.highlights.length >= 12) return
    updateSection(section.id, {
      highlights: [
        ...section.highlights,
        { title: "New app feature", description: "" },
      ],
    })
  }

  function removeHighlight(section: LandingSection, highlightIndex: number) {
    if (!section.highlights || section.highlights.length <= 1) return
    updateSection(section.id, {
      highlights: section.highlights.filter((_, index) => index !== highlightIndex),
    })
  }

  function addSection(type: LandingSectionType) {
    if (content.sections.length >= 30) {
      setError("A landing page can contain at most 30 sections.")
      return
    }
    const section = createLandingSection(type)
    setContent((current) => ({
      ...current,
      sections: [...current.sections, section],
    }))
    setSelectedSectionId(section.id)
    setError(null)
  }

  function reorderSections(sourceId: string, targetId: string) {
    setContent((current) => {
      const sourceIndex = current.sections.findIndex(
        (section) => section.id === sourceId,
      )
      const targetIndex = current.sections.findIndex(
        (section) => section.id === targetId,
      )
      if (sourceIndex < 0 || targetIndex < 0) return current
      const sections = [...current.sections]
      const [moved] = sections.splice(sourceIndex, 1)
      sections.splice(targetIndex, 0, moved)
      return { ...current, sections }
    })
  }

  function moveSelectedSection(direction: -1 | 1) {
    if (!selectedSectionId) return
    const index = content.sections.findIndex(
      (section) => section.id === selectedSectionId,
    )
    const target = index + direction
    if (index < 0 || target < 0 || target >= content.sections.length) return
    reorderSections(selectedSectionId, content.sections[target].id)
  }

  function removeSelectedSection() {
    if (!selectedSectionId) return
    const nextSections = content.sections.filter(
      (section) => section.id !== selectedSectionId,
    )
    setContent((current) => ({ ...current, sections: nextSections }))
    setSelectedSectionId(nextSections[0]?.id ?? null)
  }

  async function handleSave(publish: boolean) {
    if (!isLandingPageContent(content)) {
      setError("Some landing page fields are invalid. Review the content and try again.")
      return
    }

    setBusy(true)
    setError(null)
    try {
      await saveLandingDraft(content, activeDraftId)
      setSavedContent(content)
      if (publish) {
        await publishLandingDraft()
        toast.success("Landing page published", {
          description: "The public homepage now shows these changes.",
        })
      } else {
        toast.success("Draft saved", {
          description: "Your changes are saved privately; the public homepage is unchanged.",
        })
      }
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Unable to save the landing page."
      setError(message)
      toast.error(publish ? "Could not publish landing page" : "Could not save draft", {
        description: message,
      })
    } finally {
      setBusy(false)
    }
  }

  async function handleMediaUpload(
    file: File | undefined,
    kind: "image" | "video",
  ) {
    if (!file || !selectedSection) return
    setUploading(true)
    setError(null)
    try {
      const mediaUrl = await uploadLandingMedia(file, kind)
      updateSection(selectedSection.id, { mediaUrl })
      toast.success(`${kind === "image" ? "Image" : "Video"} uploaded`)
    } catch (uploadError) {
      const message =
        uploadError instanceof Error
          ? uploadError.message
          : "Unable to upload that file."
      setError(message)
      toast.error("Media upload failed", { description: message })
    } finally {
      setUploading(false)
    }
  }

  const mediaKind =
    selectedSection?.type === "video" ? "video" : "image"
  const supportsMedia =
    selectedSection?.type === "hero" ||
    selectedSection?.type === "image" ||
    selectedSection?.type === "video"

  const ribbonPanels: { id: RibbonPanel; label: string }[] = [
    { id: "style", label: "Site style" },
    { id: "sections", label: "Sections" },
    { id: "block", label: "Edit block" },
  ]

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="z-30 shrink-0 rounded-xl border border-slate-700/80 bg-slate-950/95 shadow-xl backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 p-2">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin/settings/customization"
              onClick={(event) =>
                handleNavigationAttempt(event, "/admin/settings/customization")
              }
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              aria-label="Back to customization settings"
              title="Back to customization settings"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-semibold text-slate-100">
                Landing page editor
              </p>
              <p className="text-xs text-slate-500">
                {isDirty ? "Unsaved changes" : "Draft is up to date"}
              </p>
            </div>
          </div>

          <div
            role="toolbar"
            aria-label="Landing page editor tools"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1 ring-1 ring-slate-800"
          >
            {ribbonPanels.map((panel) => (
              <button
                key={panel.id}
                type="button"
                aria-expanded={ribbonPanel === panel.id}
                onClick={() =>
                  setRibbonPanel((current) =>
                    current === panel.id ? null : panel.id,
                  )
                }
                className={`min-h-9 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  ribbonPanel === panel.id
                    ? "bg-slate-700 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {panel.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Preview device"
              className="inline-flex rounded-lg bg-slate-900 p-1 ring-1 ring-slate-800"
            >
              <button
                type="button"
                aria-pressed={previewMode === "desktop"}
                aria-label="Desktop preview"
                onClick={() => setPreviewMode("desktop")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  previewMode === "desktop"
                    ? "bg-slate-700 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                <Monitor className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Desktop</span>
              </button>
              <button
                type="button"
                aria-pressed={previewMode === "mobile"}
                aria-label="Mobile preview"
                onClick={() => setPreviewMode("mobile")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  previewMode === "mobile"
                    ? "bg-slate-700 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                <Smartphone className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Mobile</span>
              </button>
            </div>
            <Link
              href="/admin/settings/customization/canvas/drafts"
              onClick={(event) =>
                handleNavigationAttempt(
                  event,
                  "/admin/settings/customization/canvas/drafts",
                )
              }
              aria-label="Draft library"
              className="inline-flex min-h-9 items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <Eye className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Drafts</span>
            </Link>
            <Button
              type="button"
              variant="outline"
              disabled={loading || busy}
              onClick={() => void handleSave(false)}
              title="Save a private draft. It will not change the public homepage."
              className="min-h-9 border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100 hover:bg-slate-800"
            >
              {busy ? "Saving\u2026" : "Save private draft"}
            </Button>
            <Button
              type="button"
              disabled={loading || busy}
              onClick={() => void handleSave(true)}
              title="Publish these changes to the public homepage immediately."
              className="min-h-9 bg-lime-400 px-3 text-xs font-medium text-slate-950 hover:bg-lime-300"
            >
              {busy ? "Publishing\u2026" : "Publish live"}
            </Button>
          </div>
        </div>
      </div>

      {error ? (
        <p
          className="shrink-0 rounded-lg border border-rose-400/20 bg-rose-950/50 px-3 py-2 text-sm text-rose-200"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {loading ? (
        <p className="shrink-0 text-sm text-slate-400" role="status">
          {"Loading landing page draft\u2026"}
        </p>
      ) : null}

      <div className="relative flex min-h-0 min-w-0 flex-1 gap-2">
        {ribbonPanel ? (
          <button
            type="button"
            aria-label="Close editor tools"
            onClick={() => setRibbonPanel(null)}
            className="absolute inset-0 z-10 bg-black/50 md:hidden"
          />
        ) : null}
        <aside
          aria-hidden={!ribbonPanel}
          className={`absolute inset-y-0 left-0 z-20 w-[min(84vw,26rem)] shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 shadow-2xl transition-[transform,width,opacity] duration-300 ease-in-out motion-reduce:transition-none md:relative md:inset-auto md:h-full md:transform-none ${
            ribbonPanel
              ? "translate-x-0 opacity-100 md:w-[clamp(18rem,32vw,26rem)]"
              : "pointer-events-none -translate-x-full opacity-0 md:w-0 md:border-transparent"
          }`}
        >
          {ribbonPanel ? (
            <div
              id="landing-page-ribbon-panel"
              role="region"
              aria-label={
                ribbonPanels.find((panel) => panel.id === ribbonPanel)?.label
              }
              className="h-full overflow-y-auto p-4"
            >
              <h2 className="mb-4 text-sm font-semibold text-slate-100">
                {ribbonPanels.find((panel) => panel.id === ribbonPanel)?.label}
              </h2>
              {ribbonPanel === "style" ? (
                <div className="space-y-5">
                  <section className="space-y-3">
                    <h3 className="text-xs font-medium text-slate-400">
                      Brand
                    </h3>
                    <label className="block space-y-1.5 text-xs text-slate-300">
                      Site name
                      <input
                        className={fieldClassName}
                        maxLength={60}
                        value={content.brandName}
                        onChange={(event) =>
                          setContent((current) => ({
                            ...current,
                            brandName: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs text-slate-300">
                      Font style
                      <select
                        className={fieldClassName}
                        value={content.font}
                        onChange={(event) => {
                          const font = LANDING_FONTS.find(
                            (option) => option.value === event.target.value,
                          )
                          if (font) {
                            setContent((current) => ({
                              ...current,
                              font: font.value,
                            }))
                          }
                        }}
                      >
                        {LANDING_FONTS.map((font) => (
                          <option key={font.value} value={font.value}>
                            {font.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </section>

                  <section className="space-y-3 border-t border-slate-800 pt-4">
                    <h3 className="text-xs font-medium text-slate-400">
                      Theme
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {LANDING_PALETTES.map((palette) => (
                        <button
                          key={palette.label}
                          type="button"
                          title={`Apply ${palette.label} palette`}
                          onClick={() =>
                            setContent((current) => ({
                              ...current,
                              colors: { ...palette.colors },
                            }))
                          }
                          className="flex min-h-9 items-center gap-2 rounded-md bg-slate-900 px-2.5 text-xs text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          <span
                            className="flex size-5 overflow-hidden rounded-full ring-1 ring-white/20"
                            aria-hidden="true"
                          >
                            <span
                              className="h-full w-1/2"
                              style={{
                                backgroundColor: palette.colors.background,
                              }}
                            />
                            <span
                              className="h-full w-1/2"
                              style={{ backgroundColor: palette.colors.accent }}
                            />
                          </span>
                          {palette.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ["background", "Background"],
                          ["surface", "Surface"],
                          ["text", "Text"],
                          ["accent", "Accent"],
                        ] as const
                      ).map(([colorKey, label]) => (
                        <label
                          key={colorKey}
                          className="flex items-center justify-between gap-3 rounded-md bg-slate-900 px-3 py-1 text-xs text-slate-300"
                        >
                          {label}
                          <input
                            type="color"
                            value={content.colors[colorKey]}
                            onChange={(event) =>
                              setContent((current) => ({
                                ...current,
                                colors: {
                                  ...current.colors,
                                  [colorKey]: event.target.value,
                                },
                              }))
                            }
                            aria-label={`${label} color`}
                            className="size-8 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </label>
                      ))}
                    </div>
                  </section>
                </div>
              ) : null}

              {ribbonPanel === "sections" ? (
                <div className="space-y-5">
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-medium text-slate-400">
                          Add a block
                        </h3>
                        <span className="text-xs text-slate-500">
                          {content.sections.length}/30
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {LANDING_SECTION_TYPES.map((sectionType) => (
                          <button
                            key={sectionType.type}
                            type="button"
                            onClick={() => addSection(sectionType.type)}
                            disabled={content.sections.length >= 30}
                            className="min-h-9 rounded-md bg-slate-900 px-3 text-left text-xs text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                          >
                            <span className="mr-2 text-cyan-300" aria-hidden="true">
                              +
                            </span>
                            {sectionType.label}
                          </button>
                        ))}
                      </div>
                    </section>

                    <section className="space-y-2 border-t border-slate-800 pt-4">
                      <h3 className="text-xs font-medium text-slate-400">
                        Page order
                      </h3>
                      <div className="space-y-1">
                        {content.sections.map((section, index) => (
                          <button
                            key={section.id}
                            type="button"
                            draggable
                            title="Drag to reorder"
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = "move"
                              event.dataTransfer.setData("text/plain", section.id)
                            }}
                            onDragOver={(event) => {
                              event.preventDefault()
                              event.dataTransfer.dropEffect = "move"
                            }}
                            onDrop={(event) => {
                              event.preventDefault()
                              const sourceId =
                                event.dataTransfer.getData("text/plain")
                              if (sourceId && sourceId !== section.id) {
                                reorderSections(sourceId, section.id)
                              }
                            }}
                            aria-pressed={selectedSectionId === section.id}
                            onClick={() => {
                              setSelectedSectionId(section.id)
                              setRibbonPanel("block")
                            }}
                            className={`flex min-h-10 w-full cursor-grab items-center gap-3 rounded-md px-2.5 text-left text-xs transition-colors active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                              selectedSectionId === section.id
                                ? "bg-cyan-400/10 text-cyan-100"
                                : "text-slate-300 hover:bg-slate-900"
                            }`}
                          >
                            <GripVertical
                              className="size-4 shrink-0 text-slate-500"
                              aria-hidden="true"
                            />
                            <span className="w-5 shrink-0 text-slate-500">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="min-w-0 flex-1 truncate">
                              {section.title || "Untitled section"}
                            </span>
                            <span className="shrink-0 text-slate-500">
                              {LANDING_SECTION_TYPES.find(
                                (item) => item.type === section.type,
                              )?.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                </div>
              ) : null}

              {ribbonPanel === "block" ? (
                <div className="space-y-3">
                  {selectedSection ? (
                    <>
                      <div className="flex flex-wrap items-end gap-2">
                        <label className="min-w-48 flex-1 space-y-1.5 text-xs text-slate-300">
                          Selected block
                          <select
                            className={fieldClassName}
                            value={selectedSection.id}
                            onChange={(event) =>
                              setSelectedSectionId(event.target.value)
                            }
                          >
                            {content.sections.map((section, index) => (
                              <option key={section.id} value={section.id}>
                                {String(index + 1).padStart(2, "0")} - {section.title || "Untitled section"}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={() => moveSelectedSection(-1)}
                          disabled={content.sections[0]?.id === selectedSection.id}
                          className="min-h-10 rounded-md border border-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          Move up
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSelectedSection(1)}
                          disabled={
                            content.sections[content.sections.length - 1]?.id ===
                            selectedSection.id
                          }
                          className="min-h-10 rounded-md border border-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          Move down
                        </button>
                        <button
                          type="button"
                          onClick={removeSelectedSection}
                          className="min-h-10 rounded-md border border-rose-400/30 px-3 text-xs text-rose-200 hover:bg-rose-950/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
                        >
                          Remove block
                        </button>
                      </div>
                      <div className="space-y-3">
                        <label className="block space-y-1.5 text-xs text-slate-300">
                          Heading
                          <input
                            className={fieldClassName}
                            maxLength={160}
                            value={selectedSection.title}
                            onChange={(event) =>
                              updateSection(selectedSection.id, {
                                title: event.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="block space-y-1.5 text-xs text-slate-300">
                          Text
                          <textarea
                            className={textAreaClassName}
                            rows={3}
                            maxLength={4000}
                            value={selectedSection.body}
                            onChange={(event) =>
                              updateSection(selectedSection.id, {
                                body: event.target.value,
                              })
                            }
                          />
                          {selectedSection.type === "features" ? (
                            <span className="block text-xs text-slate-500">
                              Enter one feature per line.
                            </span>
                          ) : null}
                        </label>
                      </div>
                      {selectedSection.type === "highlights" &&
                      selectedSection.highlights ? (
                        <section className="space-y-3 border-t border-slate-800 pt-4">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-medium text-slate-400">
                              App highlight cards
                            </h3>
                            <span className="text-xs text-slate-500">
                              {selectedSection.highlights.length}/12
                            </span>
                          </div>
                          {selectedSection.highlights.map((highlight, index) => (
                            <div
                              key={`${selectedSection.id}-highlight-${index}`}
                              className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/50 p-3"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-400">
                                  Card {String(index + 1).padStart(2, "0")}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeHighlight(selectedSection, index)
                                  }
                                  disabled={
                                    (selectedSection.highlights?.length ?? 0) <= 1
                                  }
                                  className="text-xs text-rose-300 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
                                >
                                  Remove
                                </button>
                              </div>
                              <label className="block space-y-1.5 text-xs text-slate-300">
                                Title
                                <input
                                  className={fieldClassName}
                                  maxLength={120}
                                  value={highlight.title}
                                  onChange={(event) =>
                                    updateHighlight(selectedSection.id, index, {
                                      title: event.target.value,
                                    })
                                  }
                                />
                              </label>
                              <label className="block space-y-1.5 text-xs text-slate-300">
                                Description
                                <textarea
                                  className={textAreaClassName}
                                  rows={3}
                                  maxLength={500}
                                  value={highlight.description}
                                  onChange={(event) =>
                                    updateHighlight(selectedSection.id, index, {
                                      description: event.target.value,
                                    })
                                  }
                                />
                              </label>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => addHighlight(selectedSection)}
                            disabled={selectedSection.highlights.length >= 12}
                            className="min-h-9 w-full rounded-md border border-slate-700 px-3 text-xs text-slate-200 transition-colors hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                          >
                            Add highlight card
                          </button>
                        </section>
                      ) : null}
                      <div className="space-y-4">
                        {supportsMedia ? (
                          <section className="space-y-2 border-t border-slate-800 pt-4">
                            <h3 className="text-xs font-medium text-slate-400">
                              {mediaKind === "video" ? "Video" : "Image"}
                            </h3>
                            <label className="inline-flex min-h-9 cursor-pointer items-center rounded-md bg-slate-800 px-3 text-xs font-medium text-slate-100 hover:bg-slate-700 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cyan-300">
                              {uploading
                                ? "Uploading\u2026"
                                : `Upload ${mediaKind} (max ${mediaKind === "image" ? "10 MB" : "50 MB"})`}
                              <input
                                type="file"
                                accept={
                                  mediaKind === "image"
                                    ? "image/jpeg,image/png,image/webp,image/gif,image/avif"
                                    : "video/mp4,video/webm,video/quicktime"
                                }
                                disabled={uploading}
                                onChange={(event) => {
                                  const input = event.currentTarget
                                  void handleMediaUpload(
                                    input.files?.[0],
                                    mediaKind,
                                  ).finally(() => {
                                    input.value = ""
                                  })
                                }}
                                className="sr-only"
                              />
                            </label>
                            {selectedSection.mediaUrl ? (
                              <div className="space-y-2">
                                {mediaKind === "image" ? (
                                  <Image
                                    src={selectedSection.mediaUrl}
                                    alt={selectedSection.title || "Uploaded page media"}
                                    width={1200}
                                    height={800}
                                    unoptimized
                                    className="max-h-32 w-full rounded-md object-cover"
                                  />
                                ) : (
                                  <video
                                    src={selectedSection.mediaUrl}
                                    controls
                                    preload="metadata"
                                    className="max-h-32 w-full rounded-md bg-black"
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSection(selectedSection.id, {
                                      mediaUrl: "",
                                    })
                                  }
                                  className="text-xs text-rose-300 hover:text-rose-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
                                >
                                  Remove media from this block
                                </button>
                              </div>
                            ) : null}
                          </section>
                        ) : null}
                        {selectedSection.type === "hero" ||
                        selectedSection.type === "cta" ? (
                          <section className="space-y-3 border-t border-slate-800 pt-4">
                            <h3 className="text-xs font-medium text-slate-400">
                              Button
                            </h3>
                            <label className="block space-y-1.5 text-xs text-slate-300">
                              Button label
                              <input
                                className={fieldClassName}
                                maxLength={80}
                                value={selectedSection.buttonLabel}
                                onChange={(event) =>
                                  updateSection(selectedSection.id, {
                                    buttonLabel: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label className="block space-y-1.5 text-xs text-slate-300">
                              Button link
                              <input
                                className={fieldClassName}
                                maxLength={2048}
                                value={selectedSection.buttonHref}
                                onChange={(event) =>
                                  updateSection(selectedSection.id, {
                                    buttonHref: event.target.value,
                                  })
                                }
                                placeholder="/user/auth/register"
                              />
                              <span className="block text-xs text-slate-500">
                                Use a site path or an http(s) URL.
                              </span>
                            </label>
                          </section>
                        ) : null}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-400">
                      Add a block from Sections to begin editing.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>
        <div className="min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/40 p-2">
          <div
            className={`h-full overflow-auto ${
              previewMode === "mobile"
                ? "rounded-xl bg-slate-950/70 p-4"
                : "rounded-xl border border-slate-800 shadow-inner"
            }`}
          >
            <div
              className={
                previewMode === "mobile"
                  ? "mx-auto min-h-full w-full max-w-[390px] overflow-hidden rounded-[2rem] border-[6px] border-slate-700 shadow-2xl"
                  : "min-h-full"
              }
            >
              <LandingPageRenderer
                content={content}
                editable
                previewMode={previewMode}
                selectedSectionId={selectedSectionId}
                onSelectSection={setSelectedSectionId}
                onUpdateSection={updateSection}
                onOpenBlockEditor={(id) => {
                  setSelectedSectionId(id)
                  setRibbonPanel("block")
                }}
                onReorderSections={reorderSections}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <span>
          {isDirty ? "Unsaved changes" : "Draft is up to date"}
          {savedContent.sections.length > 0
            ? ` | ${content.sections.length} sections`
            : ""}
        </span>
        <span>
          {activeDraftId
            ? "Saving updates this saved draft in place."
            : "Saving a private draft keeps changes off the public site."}{" "}
          Publishing live updates the public homepage immediately.
        </span>
        <span className="basis-full text-slate-400">
          Double-click text to edit, or focus it and press Enter. Enter saves;
          Ctrl/⌘+Enter saves multiline text; Esc cancels; clicking away saves.
        </span>
      </div>
      <AlertDialog
        open={pendingNavigation !== null}
        onOpenChange={(open) => {
          if (!open) setPendingNavigation(null)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Your unsaved changes will be lost. Save a private draft to keep
              them off the public site, or publish live to update the homepage.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-950/50">
            <AlertDialogCancel className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100">
              Stay in editor
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-500 text-white hover:bg-rose-400"
              onClick={(event) => {
                event.preventDefault()
                leaveWithoutSaving()
              }}
            >
              Discard and leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
