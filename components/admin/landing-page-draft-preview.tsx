"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Monitor, Smartphone } from "lucide-react"

import { LandingPageRenderer } from "@/components/landing-page/landing-page-renderer"
import {
  loadLandingDraftVersion,
  type LandingPageDraftVersion,
} from "@/lib/supabase/landing-page"

export function LandingPageDraftPreview({ draftId }: { draftId: string }) {
  const [draft, setDraft] = useState<LandingPageDraftVersion | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void loadLandingDraftVersion(draftId)
      .then((version) => {
        if (active) setDraft(version)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the saved landing page draft.",
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [draftId])

  return (
    <main className="min-h-svh w-full bg-slate-900 px-3 py-3 text-slate-100 sm:px-5 sm:py-5 xl:px-8">
      <div className="space-y-5">
        <Link
          href="/admin/settings/customization/canvas/drafts"
          className="inline-flex min-h-9 items-center gap-2 rounded-md px-2 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to saved drafts
        </Link>

        {loading ? (
          <div
            className="flex min-h-[50svh] items-center justify-center rounded-xl border border-slate-800 bg-slate-950/40 text-sm text-slate-400"
            role="status"
          >
            Loading saved draft…
          </div>
        ) : error ? (
          <p
            className="rounded-lg border border-rose-400/20 bg-rose-950/50 px-4 py-3 text-sm text-rose-200"
            role="alert"
          >
            {error}
          </p>
        ) : draft ? (
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
            <section className="min-w-0 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Monitor className="size-4 text-cyan-300" aria-hidden="true" />
                Desktop
              </div>
              <div className="h-[calc(100svh-9rem)] min-h-[32rem] overflow-auto rounded-xl border border-slate-700 bg-slate-950/60 p-2 shadow-xl">
                <div className="min-h-full min-w-[640px] overflow-hidden rounded-lg border border-slate-800">
                  <LandingPageRenderer
                    content={draft.content}
                    previewMode="desktop"
                    autoplayVideos
                  />
                </div>
              </div>
            </section>

            <section className="min-w-0 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Smartphone
                  className="size-4 text-cyan-300"
                  aria-hidden="true"
                />
                Mobile
              </div>
              <div className="flex h-[calc(100svh-9rem)] min-h-[32rem] justify-center overflow-auto rounded-xl border border-slate-700 bg-slate-950/60 p-3 shadow-xl">
                <div className="h-full w-full max-w-[390px] overflow-auto rounded-[2rem] border-[6px] border-slate-700 bg-black shadow-2xl">
                  <LandingPageRenderer
                    content={draft.content}
                    previewMode="mobile"
                    autoplayVideos
                  />
                </div>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </main>
  )
}
