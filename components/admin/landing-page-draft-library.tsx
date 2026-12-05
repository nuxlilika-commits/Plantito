"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Eye, RotateCcw, Trash2 } from "lucide-react"
import { toast } from "sonner"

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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  deleteLandingDraftVersion,
  listLandingDraftVersions,
  loadPublishedLandingPage,
  type LandingPageDraftVersion,
} from "@/lib/supabase/landing-page"
import {
  LANDING_FONTS,
  type LandingPageContent,
} from "@/lib/landing-page"

function formatDraftDate(date: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date))
}

function DraftThumbnail({
  draft,
  loading,
}: {
  draft: LandingPageDraftVersion
  loading: "eager" | "lazy"
}) {
  const hero = draft.content.sections.find(
    (section) => section.type === "hero",
  )
  const fontFamily =
    LANDING_FONTS.find((font) => font.value === draft.content.font)?.family ??
    LANDING_FONTS[0].family
  const mediaUrl =
    hero?.mediaUrl ||
    draft.content.sections.find(
      (section) => section.type === "image" && section.mediaUrl,
    )?.mediaUrl

  return (
    <div
      className="relative aspect-video overflow-hidden bg-slate-950"
      style={{ backgroundColor: draft.content.colors.background }}
      aria-hidden="true"
    >
      {mediaUrl ? (
        <Image
          src={mediaUrl}
          alt=""
          fill
          loading={loading}
          sizes="(min-width: 1280px) 25vw, (min-width: 768px) 50vw, 100vw"
          unoptimized
          className="object-cover"
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/45 to-transparent" />
      <div className="absolute inset-x-4 bottom-4 max-w-[75%]">
        <p
          className="text-xs font-semibold tracking-wide"
          style={{ color: draft.content.colors.accent }}
        >
          {draft.content.brandName}
        </p>
        <p
          className="mt-1 line-clamp-2 text-lg font-bold leading-tight text-white"
          style={{ fontFamily }}
        >
          {hero?.title || "Landing page"}
        </p>
      </div>
    </div>
  )
}

export function LandingPageDraftLibrary() {
  const router = useRouter()
  const [drafts, setDrafts] = useState<LandingPageDraftVersion[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingDraftId, setLoadingDraftId] = useState<string | null>(null)
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null)
  const [draftPendingDelete, setDraftPendingDelete] =
    useState<LandingPageDraftVersion | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [publishedContent, setPublishedContent] =
    useState<LandingPageContent | null>(null)
  const [publishedLoaded, setPublishedLoaded] = useState(false)
  const [publishedError, setPublishedError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void listLandingDraftVersions()
      .then((versions) => {
        if (active) setDrafts(versions)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load saved landing page drafts.",
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    void loadPublishedLandingPage()
      .then((content) => {
        if (active) setPublishedContent(content)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setPublishedError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to identify the published landing page.",
          )
        }
      })
      .finally(() => {
        if (active) setPublishedLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  function handleLoadDraft(id: string) {
    setLoadingDraftId(id)
    router.push(
      `/admin/settings/customization/canvas?draft=${encodeURIComponent(id)}`,
    )
  }

  async function handleDeleteDraft() {
    if (!draftPendingDelete) return
    const draft = draftPendingDelete
    setDeletingDraftId(draft.id)
    setError(null)
    try {
      await deleteLandingDraftVersion(draft.id)
      setDrafts((current) => current.filter((item) => item.id !== draft.id))
      setDraftPendingDelete(null)
      toast.success("Saved draft deleted")
    } catch (deleteError) {
      const message =
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete that saved draft."
      setError(message)
      toast.error("Could not delete draft", { description: message })
    } finally {
      setDeletingDraftId(null)
    }
  }

  const draftActionInProgress =
    loadingDraftId !== null || deletingDraftId !== null
  const publishedDraftId =
    publishedContent === null
      ? null
      : drafts.find(
          (draft) =>
            JSON.stringify(draft.content) === JSON.stringify(publishedContent),
        )?.id ?? null

  return (
    <main className="min-h-svh w-full bg-slate-900 px-3 py-3 text-slate-100 sm:px-5 sm:py-5 xl:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Link
              href="/admin/settings/customization/canvas"
              className="inline-flex min-h-9 items-center gap-2 rounded-md px-2 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to canvas
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-slate-50">
                Saved drafts
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Save a new draft to create a version. Loading a saved draft in
                the editor lets you update that same version when you save.
              </p>
            </div>
          </div>
          <Link
            href="/admin/settings/customization/canvas"
            className="inline-flex min-h-9 items-center justify-center rounded-md bg-lime-400 px-3 text-sm font-medium text-slate-950 transition-colors hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-200"
          >
            Create a draft
          </Link>
        </div>

        {error ? (
          <p
            className="rounded-lg border border-rose-400/20 bg-rose-950/50 px-4 py-3 text-sm text-rose-200"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        {publishedError ? (
          <p
            className="rounded-lg border border-amber-400/20 bg-amber-950/30 px-4 py-3 text-sm text-amber-100"
            role="status"
          >
            Unable to identify the published version: {publishedError}
          </p>
        ) : publishedLoaded && !publishedDraftId ? (
          <p
            className="rounded-lg border border-amber-400/20 bg-amber-950/30 px-4 py-3 text-sm text-amber-100"
            role="status"
          >
            The published page does not match a saved draft version.
          </p>
        ) : null}

        {loading ? (
          <div
            className="flex min-h-40 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/40 text-sm text-slate-400"
            role="status"
          >
            Loading saved drafts…
          </div>
        ) : drafts.length === 0 ? (
          <Card className="border-slate-800 bg-slate-950/40 text-slate-100">
            <CardContent className="flex min-h-48 flex-col items-center justify-center gap-2 text-center">
              <p className="font-medium">No saved drafts yet</p>
              <p className="text-sm text-slate-400">
                Return to the canvas and select “Save private draft” to create
                your first version.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {drafts.map((draft, index) => (
              <Card
                key={draft.id}
                className="!gap-0 !py-0 border-slate-800 bg-slate-950/50 text-slate-100"
              >
                <DraftThumbnail
                  draft={draft}
                  loading={index === 0 ? "eager" : "lazy"}
                />
                <CardHeader className="pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">
                      {draft.content.brandName || "Landing page"} · Draft{" "}
                      {drafts.length - index}
                    </CardTitle>
                    {draft.id === publishedDraftId ? (
                      <span className="shrink-0 rounded-full border border-lime-400/30 bg-lime-400/10 px-2 py-1 text-[10px] font-medium text-lime-200">
                        Published
                      </span>
                    ) : null}
                  </div>
                  <CardDescription className="text-slate-400">
                    Saved {formatDraftDate(draft.updatedAt)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2 pb-4">
                  <Button
                    asChild
                    variant="outline"
                    className="border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                  >
                    <Link
                      href={`/admin/settings/customization/canvas/drafts?draft=${draft.id}`}
                    >
                      <Eye className="size-4" aria-hidden="true" />
                      Preview
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={draftActionInProgress}
                    onClick={() => void handleLoadDraft(draft.id)}
                    className="border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    {loadingDraftId === draft.id ? "Loading…" : "Use in editor"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={draftActionInProgress}
                    onClick={() => setDraftPendingDelete(draft)}
                    aria-label={`Delete saved draft from ${formatDraftDate(draft.updatedAt)}`}
                    className="border-rose-400/30 bg-rose-950/30 text-rose-200 hover:bg-rose-950/60 hover:text-rose-100"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Delete
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
      <AlertDialog
        open={draftPendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && deletingDraftId === null) setDraftPendingDelete(null)
        }}
      >
        <AlertDialogContent className="border-0 bg-slate-900 text-slate-100 ring-1 ring-slate-700/80">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this saved draft?</AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400">
              This permanently removes the saved version from the draft
              library. It will not change the current editor draft or the
              published landing page.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="border-slate-800 bg-slate-950/50">
            <AlertDialogCancel
              disabled={deletingDraftId !== null}
              className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deletingDraftId !== null}
              className="bg-rose-500 text-white hover:bg-rose-400"
              onClick={(event) => {
                event.preventDefault()
                void handleDeleteDraft()
              }}
            >
              {deletingDraftId !== null ? "Deleting…" : "Delete draft"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}
