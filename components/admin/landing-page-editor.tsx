"use client"

import { useEffect, useReducer, useRef, useState } from "react"
import Image from "next/image"
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  GripVertical,
  Monitor,
  Redo2,
  Smartphone,
  Tablet,
  Undo2,
} from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react"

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
  type LandingPageContent,
  type LandingHighlightItem,
  type LandingSection,
  type LandingSectionType,
} from "@/lib/landing-page"
import {
  loadLandingDraft,
  loadLandingDraftVersion,
  listLandingMedia,
  publishLandingDraft,
  saveLandingDraft,
  uploadLandingMedia,
  type LandingMediaAsset,
} from "@/lib/supabase/landing-page"
import { Slider } from "@/components/ui/slider"

const fieldClassName =
  "h-10 w-full rounded-md border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 outline-none focus-visible:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/15"
const textAreaClassName =
  "w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus-visible:border-cyan-400/60 focus-visible:ring-2 focus-visible:ring-cyan-400/15"

type RibbonPanel = "style" | "sections" | "block"
type AutoSaveStatus = "saved" | "pending" | "saving" | "error"

type ContentHistoryState = {
  content: LandingPageContent
  past: LandingPageContent[]
  future: LandingPageContent[]
  lastCoalesceKey: string | null
}

type ContentHistoryAction =
  | { type: "reset"; content: LandingPageContent }
  | {
      type: "update"
      update: (content: LandingPageContent) => LandingPageContent
      coalesceKey?: string
    }
  | { type: "undo" }
  | { type: "redo" }

function contentHistoryReducer(
  state: ContentHistoryState,
  action: ContentHistoryAction,
): ContentHistoryState {
  if (action.type === "reset") {
    return {
      content: action.content,
      past: [],
      future: [],
      lastCoalesceKey: null,
    }
  }
  if (action.type === "update") {
    const content = action.update(state.content)
    if (JSON.stringify(content) === JSON.stringify(state.content)) return state
    const coalesce =
      action.coalesceKey !== undefined &&
      action.coalesceKey === state.lastCoalesceKey
    return {
      content,
      past: coalesce
        ? state.past
        : [...state.past.slice(-49), state.content],
      future: [],
      lastCoalesceKey: action.coalesceKey ?? null,
    }
  }
  if (action.type === "undo") {
    const previous = state.past[state.past.length - 1]
    if (!previous) return state
    return {
      content: previous,
      past: state.past.slice(0, -1),
      future: [state.content, ...state.future],
      lastCoalesceKey: null,
    }
  }
  const next = state.future[0]
  if (!next) return state
  return {
    content: next,
    past: [...state.past, state.content],
    future: state.future.slice(1),
    lastCoalesceKey: null,
  }
}

function getContrastRatio(foreground: string, background: string) {
  function luminance(color: string) {
    const channels = color
      .slice(1)
      .match(/.{2}/g)!
      .map((channel) => parseInt(channel, 16) / 255)
      .map((channel) =>
        channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
      )
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  }

  const first = luminance(foreground)
  const second = luminance(background)
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}

function materializeAppHighlightsSection(
  content: LandingPageContent,
): LandingPageContent | null {
  if (content.sections.some((section) => section.type === "highlights")) {
    return content
  }
  if (content.sections.length >= 30) return null

  const defaultSection = DEFAULT_LANDING_PAGE.sections.find(
    (section) => section.type === "highlights",
  )
  if (
    !defaultSection ||
    defaultSection.type !== "highlights" ||
    !defaultSection.highlights
  ) {
    throw new Error("Default landing page is missing its App highlights section.")
  }

  let id = "app-highlights"
  let suffix = 1
  while (content.sections.some((section) => section.id === id)) {
    id = `app-highlights-${suffix}`
    suffix += 1
  }

  const section: LandingSection = {
    ...defaultSection,
    id,
    highlights: defaultSection.highlights.map((item) => ({ ...item })),
  }
  const heroIndex = content.sections.findIndex(
    (item) => item.type === "hero",
  )
  const insertAt = heroIndex < 0 ? 0 : heroIndex + 1

  return {
    ...content,
    sections: [
      ...content.sections.slice(0, insertAt),
      section,
      ...content.sections.slice(insertAt),
    ],
  }
}

export function LandingPageEditor() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeDraftId = searchParams.get("draft") || null
  const [history, dispatchHistory] = useReducer(contentHistoryReducer, {
    content: DEFAULT_LANDING_PAGE,
    past: [],
    future: [],
    lastCoalesceKey: null,
  })
  const { content } = history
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
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>("saved")
  const [error, setError] = useState<string | null>(null)
  const [ribbonPanel, setRibbonPanel] = useState<RibbonPanel | null>(null)
  const [editorPanelWidth, setEditorPanelWidth] = useState<number | null>(null)
  const [measuredEditorPanelWidth, setMeasuredEditorPanelWidth] = useState(320)
  const editorPanelRef = useRef<HTMLElement>(null)
  const panelResizeStartRef = useRef<{
    clientX: number
    width: number
  } | null>(null)
  const [previewMode, setPreviewMode] =
    useState<LandingPagePreviewMode>("desktop")
  const [previewWidth, setPreviewWidth] = useState(1280)
  const [previewViewportWidth, setPreviewViewportWidth] = useState(0)
  const previewViewportRef = useRef<HTMLDivElement>(null)
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<string[]>([])
  const [mediaLibrary, setMediaLibrary] = useState<LandingMediaAsset[]>([])
  const [mediaLibraryOpen, setMediaLibraryOpen] = useState(false)
  const [mediaLibraryLoading, setMediaLibraryLoading] = useState(false)
  const [pendingConfirmation, setPendingConfirmation] = useState<
    "publish" | "remove" | null
  >(null)
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null)
  const saveInFlightRef = useRef(false)
  const draftIdForSaveRef = useRef(activeDraftId)
  const previewScale =
    previewMode === "desktop" && previewViewportWidth > 0
      ? Math.min(1, previewViewportWidth / previewWidth)
      : 1
  const editorPanelStyle: CSSProperties & {
    "--editor-panel-width": string
  } = {
    "--editor-panel-width":
      editorPanelWidth === null
        ? "clamp(18rem, 32vw, 26rem)"
        : `${editorPanelWidth}px`,
  }

  function setContent(
    update: LandingPageContent | ((current: LandingPageContent) => LandingPageContent),
    coalesceKey?: string,
  ) {
    setAutoSaveStatus("pending")
    dispatchHistory({
      type: "update",
      update: typeof update === "function" ? update : () => update,
      coalesceKey,
    })
  }

  function toggleSectionCollapse(id: string) {
    setCollapsedSectionIds((current) =>
      current.includes(id)
        ? current.filter((sectionId) => sectionId !== id)
        : [...current, id],
    )
  }

  useEffect(() => {
    let active = true
    const loadDraft = activeDraftId
      ? loadLandingDraftVersion(activeDraftId).then((draft) => draft.content)
      : loadLandingDraft()
    void loadDraft
      .then((draft) => {
        if (!active) return
        const migratedDraft = materializeAppHighlightsSection(draft)
        const nextDraft = migratedDraft ?? draft
        dispatchHistory({ type: "reset", content: nextDraft })
        setSavedContent(draft)
        setSelectedSectionId(
          migratedDraft && migratedDraft !== draft
            ? migratedDraft.sections.find(
                (section) => section.type === "highlights",
              )?.id ?? null
            : nextDraft.sections[0]?.id ?? null,
        )
        setCollapsedSectionIds([])
        setAutoSaveStatus(
          migratedDraft && migratedDraft !== draft ? "pending" : "saved",
        )
        setError(
          migratedDraft
            ? null
            : "This page has reached the 30-section limit. Remove a section before adding App highlights.",
        )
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

  useEffect(() => {
    draftIdForSaveRef.current = activeDraftId
  }, [activeDraftId])

  useEffect(() => {
    const viewport = previewViewportRef.current
    if (!viewport) return

    const observer = new ResizeObserver(() => {
      setPreviewViewportWidth(viewport.clientWidth)
    })
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const panel = editorPanelRef.current
    if (!panel) return

    const observer = new ResizeObserver(() => {
      if (panel.clientWidth > 0) {
        setMeasuredEditorPanelWidth(panel.clientWidth)
      }
    })
    observer.observe(panel)
    return () => observer.disconnect()
  }, [])

  const selectedSection =
    content.sections.find((section) => section.id === selectedSectionId) ?? null
  const isDirty = JSON.stringify(content) !== JSON.stringify(savedContent)
  const hasPendingChanges =
    isDirty || busy || uploading || autoSaveStatus === "saving"

  useEffect(() => {
    function handleHistoryShortcut(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return
      }
      if (event.key.toLowerCase() === "z") {
        event.preventDefault()
        dispatchHistory({ type: event.shiftKey ? "redo" : "undo" })
        setAutoSaveStatus("pending")
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault()
        dispatchHistory({ type: "redo" })
        setAutoSaveStatus("pending")
      }
    }
    window.addEventListener("keydown", handleHistoryShortcut)
    return () => window.removeEventListener("keydown", handleHistoryShortcut)
  }, [])

  useEffect(() => {
    if (!hasPendingChanges) return

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", warnBeforeUnload)
    return () => window.removeEventListener("beforeunload", warnBeforeUnload)
  }, [hasPendingChanges])

  useEffect(() => {
    if (
      !isDirty ||
      loading ||
      busy ||
      uploading ||
      autoSaveStatus === "error"
    ) {
      return
    }

    const timeout = window.setTimeout(async () => {
      if (saveInFlightRef.current) return
      const snapshot = content
      saveInFlightRef.current = true
      setAutoSaveStatus("saving")
      setError(null)
      try {
        const draftId = await saveLandingDraft(
          snapshot,
          draftIdForSaveRef.current,
        )
        draftIdForSaveRef.current = draftId
        setSavedContent(snapshot)
        setAutoSaveStatus("saved")
      } catch (saveError) {
        const message =
          saveError instanceof Error
            ? saveError.message
            : "Unable to save the landing page draft."
        setError(message)
        setAutoSaveStatus("error")
        toast.error("Auto-save failed", { description: message })
      } finally {
        saveInFlightRef.current = false
      }
    }, 900)

    return () => window.clearTimeout(timeout)
  }, [
    autoSaveStatus,
    busy,
    content,
    isDirty,
    loading,
    uploading,
  ])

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
    if (busy || uploading || saveInFlightRef.current) {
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
    }), `section:${id}:${Object.keys(patch).join("-")}`)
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
    }), `highlight:${sectionId}:${highlightIndex}:${Object.keys(patch).join("-")}`)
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

  function duplicateSelectedSection() {
    if (!selectedSection || content.sections.length >= 30) return
    const duplicate = {
      ...selectedSection,
      id: crypto.randomUUID(),
      highlights: selectedSection.highlights?.map((highlight) => ({
        ...highlight,
      })),
    }
    const index = content.sections.findIndex(
      (section) => section.id === selectedSection.id,
    )
    setContent((current) => ({
      ...current,
      sections: [
        ...current.sections.slice(0, index + 1),
        duplicate,
        ...current.sections.slice(index + 1),
      ],
    }))
    setSelectedSectionId(duplicate.id)
    setCollapsedSectionIds((current) =>
      current.filter((sectionId) => sectionId !== selectedSection.id),
    )
    setError(null)
  }

  function removeSelectedSection() {
    if (!selectedSectionId) return
    setPendingConfirmation("remove")
  }

  function confirmRemoveSelectedSection() {
    if (!selectedSectionId) return
    const nextSections = content.sections.filter(
      (section) => section.id !== selectedSectionId,
    )
    setContent((current) => ({ ...current, sections: nextSections }))
    setSelectedSectionId(nextSections[0]?.id ?? null)
    setCollapsedSectionIds((current) =>
      current.filter((sectionId) => sectionId !== selectedSectionId),
    )
    setPendingConfirmation(null)
  }

  async function handleSave(publish: boolean) {
    if (saveInFlightRef.current) return
    if (!isLandingPageContent(content)) {
      setError("Some landing page fields are invalid. Review the content and try again.")
      return
    }

    saveInFlightRef.current = true
    setBusy(true)
    setError(null)
    try {
      const draftId = await saveLandingDraft(
        content,
        draftIdForSaveRef.current,
      )
      draftIdForSaveRef.current = draftId
      setSavedContent(content)
      setAutoSaveStatus("saved")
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
      saveInFlightRef.current = false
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
      updateSection(selectedSection.id, {
        mediaUrl,
        mediaAlt: selectedSection.mediaAlt || selectedSection.title,
      })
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

  async function openMediaLibrary() {
    if (mediaLibraryOpen) {
      setMediaLibraryOpen(false)
      return
    }
    setMediaLibraryLoading(true)
    setError(null)
    try {
      setMediaLibrary(await listLandingMedia(mediaKind))
      setMediaLibraryOpen(true)
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : "Unable to load uploaded media."
      setError(message)
      toast.error("Media library unavailable", { description: message })
    } finally {
      setMediaLibraryLoading(false)
    }
  }

  function selectMediaAsset(asset: LandingMediaAsset) {
    if (!selectedSection) return
    updateSection(selectedSection.id, {
      mediaUrl: asset.url,
      mediaAlt: selectedSection.mediaAlt || selectedSection.title,
    })
    setMediaLibraryOpen(false)
  }

  function changePreviewMode(mode: LandingPagePreviewMode) {
    setPreviewMode(mode)
    setPreviewWidth(
      mode === "mobile" ? 390 : mode === "tablet" ? 768 : 1280,
    )
  }

  function changePreviewWidth(width: number) {
    setPreviewWidth(width)
    setPreviewMode(
      width <= 640 ? "mobile" : width <= 1024 ? "tablet" : "desktop",
    )
  }

  function getEditorPanelWidth() {
    return (
      editorPanelWidth ??
      editorPanelRef.current?.getBoundingClientRect().width ??
      320
    )
  }

  function startEditorPanelResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    panelResizeStartRef.current = {
      clientX: event.clientX,
      width: getEditorPanelWidth(),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function resizeEditorPanel(event: ReactPointerEvent<HTMLDivElement>) {
    const start = panelResizeStartRef.current
    if (!start) return
    setEditorPanelWidth(
      Math.round(Math.min(640, Math.max(288, start.width + event.clientX - start.clientX))),
    )
  }

  function stopEditorPanelResize() {
    panelResizeStartRef.current = null
  }

  function handleEditorPanelResizeKeyDown(
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    const delta = event.key === "ArrowRight" ? 16 : -16
    setEditorPanelWidth(
      Math.round(Math.min(640, Math.max(288, getEditorPanelWidth() + delta))),
    )
  }

  const mediaKind =
    selectedSection?.type === "video" ? "video" : "image"
  const supportsMedia =
    selectedSection?.type === "hero" ||
    selectedSection?.type === "image" ||
    selectedSection?.type === "video"
  const textContrast = getContrastRatio(
    content.colors.text,
    content.colors.background,
  )
  const accentContrast = getContrastRatio(
    "#020617",
    content.colors.accent,
  )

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
                {autoSaveStatus === "saving"
                  ? "Auto-saving…"
                  : autoSaveStatus === "error"
                    ? "Auto-save failed"
                    : isDirty
                      ? "Unsaved changes"
                      : "Draft is up to date"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                dispatchHistory({ type: "undo" })
                setAutoSaveStatus("pending")
              }}
              disabled={history.past.length === 0 || busy}
              aria-label="Undo"
              title="Undo (Ctrl/⌘+Z)"
              className="inline-flex size-9 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <Undo2 className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                dispatchHistory({ type: "redo" })
                setAutoSaveStatus("pending")
              }}
              disabled={history.future.length === 0 || busy}
              aria-label="Redo"
              title="Redo (Ctrl/⌘+Shift+Z)"
              className="inline-flex size-9 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <Redo2 className="size-4" aria-hidden="true" />
            </button>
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
                onClick={() => changePreviewMode("desktop")}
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
                aria-pressed={previewMode === "tablet"}
                aria-label="Tablet preview"
                onClick={() => changePreviewMode("tablet")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  previewMode === "tablet"
                    ? "bg-slate-700 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                <Tablet className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Tablet</span>
              </button>
              <button
                type="button"
                aria-pressed={previewMode === "mobile"}
                aria-label="Mobile preview"
                onClick={() => changePreviewMode("mobile")}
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
              disabled={loading || busy || autoSaveStatus === "saving"}
              onClick={() => void handleSave(false)}
              title="Save a private draft. It will not change the public homepage."
              className="min-h-9 border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100 hover:bg-slate-800"
            >
              {busy ? "Saving\u2026" : "Save now"}
            </Button>
            <Button
              type="button"
              disabled={loading || busy || autoSaveStatus === "saving"}
              onClick={() => setPendingConfirmation("publish")}
              title="Review these changes before publishing to the public homepage."
              className="min-h-9 bg-lime-400 px-3 text-xs font-medium text-slate-950 hover:bg-lime-300"
            >
              {busy ? "Publishing\u2026" : "Review & publish"}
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
          ref={editorPanelRef}
          aria-hidden={!ribbonPanel}
          style={editorPanelStyle}
          className={`absolute inset-y-0 left-0 z-20 w-[min(84vw,26rem)] shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 shadow-2xl transition-[transform,opacity] duration-300 ease-in-out motion-reduce:transition-none md:relative md:inset-auto md:h-full md:transform-none ${
            ribbonPanel
              ? "translate-x-0 opacity-100 md:w-[var(--editor-panel-width)]"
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
                          aria-pressed={
                            content.colors.background ===
                              palette.colors.background &&
                            content.colors.surface === palette.colors.surface &&
                            content.colors.text === palette.colors.text &&
                            content.colors.accent === palette.colors.accent
                          }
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
                    <div className="flex items-center justify-between gap-3">
                      <p
                        role="status"
                        aria-live="polite"
                        className="text-xs leading-5 text-slate-400"
                      >
                        Text contrast {textContrast.toFixed(1)}:1
                        {textContrast < 4.5 ? " · improve for readability" : ""}
                        <br />
                        Button text contrast {accentContrast.toFixed(1)}:1
                        {accentContrast < 4.5 ? " · improve for readability" : ""}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setContent((current) => ({
                            ...current,
                            colors: { ...DEFAULT_LANDING_PAGE.colors },
                          }))
                        }
                        className="min-h-9 shrink-0 rounded-md border border-slate-700 px-3 text-xs text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                      >
                        Reset colors
                      </button>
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
                          <div key={section.id} className="flex items-center gap-1">
                            <button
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
                              className={`flex min-h-10 min-w-0 flex-1 cursor-grab items-center gap-3 rounded-md px-2.5 text-left text-xs transition-colors active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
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
                            <button
                              type="button"
                              aria-label={`${collapsedSectionIds.includes(section.id) ? "Expand" : "Collapse"} ${section.title || "untitled section"} in preview`}
                              aria-expanded={!collapsedSectionIds.includes(
                                section.id,
                              )}
                              onClick={() => toggleSectionCollapse(section.id)}
                              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                            >
                              {collapsedSectionIds.includes(section.id) ? (
                                <ChevronRight className="size-4" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="size-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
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
                          onClick={duplicateSelectedSection}
                          disabled={content.sections.length >= 30}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          <Copy className="size-3.5" aria-hidden="true" />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            toggleSectionCollapse(selectedSection.id)
                          }
                          className="min-h-10 rounded-md border border-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          {collapsedSectionIds.includes(selectedSection.id)
                            ? "Expand preview"
                            : "Collapse preview"}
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
                            <button
                              type="button"
                              disabled={mediaLibraryLoading}
                              onClick={() => void openMediaLibrary()}
                              className="min-h-9 rounded-md border border-slate-700 px-3 text-xs text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                            >
                              {mediaLibraryLoading
                                ? "Loading library…"
                                : mediaLibraryOpen
                                  ? "Close media library"
                                  : "Browse media library"}
                            </button>
                            {mediaLibraryOpen ? (
                              <div
                                className="grid max-h-52 grid-cols-2 gap-2 overflow-y-auto rounded-md border border-slate-800 p-2"
                                aria-label={`${mediaKind} library`}
                              >
                                {mediaLibrary.length === 0 ? (
                                  <p className="col-span-2 py-4 text-center text-xs text-slate-500">
                                    No uploaded {mediaKind}s found.
                                  </p>
                                ) : (
                                  mediaLibrary.map((asset) => (
                                    <button
                                      key={asset.url}
                                      type="button"
                                      onClick={() => selectMediaAsset(asset)}
                                      className="overflow-hidden rounded-md border border-slate-800 text-left text-xs text-slate-300 transition-colors hover:border-cyan-400/60 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                                    >
                                      {mediaKind === "image" ? (
                                        <Image
                                          src={asset.url}
                                          alt=""
                                          width={240}
                                          height={120}
                                          unoptimized
                                          className="h-20 w-full object-cover"
                                        />
                                      ) : (
                                        <video
                                          src={asset.url}
                                          preload="metadata"
                                          aria-hidden="true"
                                          className="h-20 w-full object-cover"
                                        />
                                      )}
                                      <span className="block truncate px-2 py-1.5">
                                        {asset.name}
                                      </span>
                                    </button>
                                  ))
                                )}
                              </div>
                            ) : null}
                            {selectedSection.mediaUrl ? (
                              <div className="space-y-2">
                                {mediaKind === "image" ? (
                                  <Image
                                    src={selectedSection.mediaUrl}
                                    alt={
                                      selectedSection.mediaAlt ||
                                      selectedSection.title ||
                                      "Uploaded page media"
                                    }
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
                                {mediaKind === "image" ? (
                                  <>
                                    <label className="block space-y-1.5 text-xs text-slate-300">
                                      Image alt text
                                      <input
                                        className={fieldClassName}
                                        maxLength={200}
                                        value={selectedSection.mediaAlt ?? ""}
                                        placeholder="Describe the image"
                                        onChange={(event) =>
                                          updateSection(selectedSection.id, {
                                            mediaAlt: event.target.value,
                                          })
                                        }
                                      />
                                    </label>
                                    {selectedSection.type === "image" ? (
                                      <div className="space-y-3 rounded-md border border-slate-800 p-3">
                                        <label className="block space-y-2 text-xs text-slate-300">
                                          Horizontal crop
                                          <Slider
                                            min={0}
                                            max={100}
                                            step={1}
                                            value={[
                                              selectedSection.mediaPositionX ?? 50,
                                            ]}
                                            onValueChange={(values) =>
                                              updateSection(selectedSection.id, {
                                                mediaPositionX: values[0] ?? 50,
                                              })
                                            }
                                            aria-label="Image horizontal crop"
                                          />
                                        </label>
                                        <label className="block space-y-2 text-xs text-slate-300">
                                          Vertical crop
                                          <Slider
                                            min={0}
                                            max={100}
                                            step={1}
                                            value={[
                                              selectedSection.mediaPositionY ?? 50,
                                            ]}
                                            onValueChange={(values) =>
                                              updateSection(selectedSection.id, {
                                                mediaPositionY: values[0] ?? 50,
                                              })
                                            }
                                            aria-label="Image vertical crop"
                                          />
                                        </label>
                                      </div>
                                    ) : null}
                                  </>
                                ) : null}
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
        {ribbonPanel ? (
          <div
            role="separator"
            aria-label="Resize editor sidebar"
            aria-orientation="vertical"
            aria-valuemin={288}
            aria-valuemax={640}
            aria-valuenow={Math.round(
              editorPanelWidth ?? measuredEditorPanelWidth,
            )}
            aria-valuetext={`${Math.round(editorPanelWidth ?? measuredEditorPanelWidth)} pixels`}
            tabIndex={0}
            onPointerDown={startEditorPanelResize}
            onPointerMove={resizeEditorPanel}
            onPointerUp={stopEditorPanelResize}
            onPointerCancel={stopEditorPanelResize}
            onLostPointerCapture={stopEditorPanelResize}
            onKeyDown={handleEditorPanelResizeKeyDown}
            className="hidden w-2 shrink-0 cursor-col-resize touch-none items-center justify-center rounded-full text-slate-600 hover:bg-slate-800 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 md:flex"
          >
            <span className="h-8 w-0.5 rounded-full bg-current" aria-hidden="true" />
          </div>
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950/40 p-2">
          <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-2 pb-2">
            <div className="flex min-w-0 items-center gap-2 text-xs text-slate-400">
              <span className="truncate">
                {selectedSection
                  ? `Selected: ${selectedSection.title || "Untitled section"}`
                  : "Select a section in the preview"}
              </span>
              {selectedSection ? (
                <button
                  type="button"
                  onClick={() => setRibbonPanel("block")}
                  className="min-h-8 shrink-0 rounded-md bg-cyan-400/10 px-2.5 font-medium text-cyan-100 transition-colors hover:bg-cyan-400/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  Edit selected
                </button>
              ) : null}
            </div>
            <label className="flex w-60 min-w-0 shrink items-center gap-3 text-xs text-slate-400">
              <span className="shrink-0 whitespace-nowrap">
                Width {previewWidth}px
              </span>
              <Slider
                min={320}
                max={1600}
                step={10}
                value={[previewWidth]}
                onValueChange={(values) =>
                  changePreviewWidth(values[0] ?? previewWidth)
                }
                aria-label="Preview viewport width"
                className="min-w-0 flex-1"
              />
            </label>
          </div>
          <div
            ref={previewViewportRef}
            className={`min-h-0 flex-1 overflow-auto ${
              previewMode === "mobile"
                ? "rounded-xl bg-slate-950/70 p-4"
                : "rounded-xl border border-slate-800 shadow-inner"
            }`}
          >
            <div
              style={{ width: `${previewWidth}px`, zoom: previewScale }}
              className={`mx-auto min-h-full shrink-0 ${
                previewMode === "mobile"
                  ? "overflow-hidden rounded-[2rem] border-[6px] border-slate-700 shadow-2xl"
                  : ""
              }`}
            >
              <LandingPageRenderer
                content={content}
                editable
                previewMode={previewMode}
                previewWidth={previewWidth}
                previewScale={previewScale}
                selectedSectionId={selectedSectionId}
                collapsedSectionIds={collapsedSectionIds}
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
        <span role="status" aria-live="polite">
          {autoSaveStatus === "saving"
            ? "Auto-saving…"
            : autoSaveStatus === "error"
              ? "Auto-save failed"
              : isDirty
                ? "Changes pending"
                : "Draft saved"}
          {` | ${content.sections.length} sections`}
        </span>
        <span className="min-w-0 break-words">
          Changes auto-save privately. Review before publishing them live.
        </span>
        <span className="basis-full break-words text-slate-400">
          Select a section and choose Edit selected. Undo/redo: Ctrl/⌘+Z and
          Ctrl/⌘+Shift+Z. Inline text: double-click or press Enter.
        </span>
      </div>
      <AlertDialog
        open={pendingConfirmation !== null}
        onOpenChange={(open) => {
          if (!open) setPendingConfirmation(null)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingConfirmation === "publish"
                ? "Review before publishing?"
                : "Remove this section?"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              {pendingConfirmation === "publish"
                ? `This will save and publish ${content.sections.length} section${content.sections.length === 1 ? "" : "s"} to the public homepage.`
                : "This removes the selected section from the page. You can restore it with Undo."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-950/50">
            <AlertDialogCancel className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className={
                pendingConfirmation === "publish"
                  ? "bg-lime-400 text-slate-950 hover:bg-lime-300"
                  : "bg-rose-500 text-white hover:bg-rose-400"
              }
              onClick={(event) => {
                event.preventDefault()
                if (pendingConfirmation === "publish") {
                  setPendingConfirmation(null)
                  void handleSave(true)
                } else {
                  confirmRemoveSelectedSection()
                }
              }}
            >
              {pendingConfirmation === "publish"
                ? "Publish changes"
                : "Remove section"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={pendingNavigation !== null}
        onOpenChange={(open) => {
          if (!open) setPendingNavigation(null)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Leave the editor?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              Changes already auto-saved will remain private. Any changes still
              waiting to save will be lost if you leave.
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
