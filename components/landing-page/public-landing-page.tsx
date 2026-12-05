"use client"

import { useEffect, useState } from "react"

import { LandingPageRenderer } from "@/components/landing-page/landing-page-renderer"
import { DEFAULT_LANDING_PAGE } from "@/lib/landing-page"
import {
  loadPublishedLandingPage,
  subscribeToPublishedLandingPage,
} from "@/lib/supabase/landing-page"

export function PublicLandingPage() {
  const [content, setContent] = useState(DEFAULT_LANDING_PAGE)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    async function load() {
      try {
        const published = await loadPublishedLandingPage()
        if (!active) return
        setContent(published)
        unsubscribe = subscribeToPublishedLandingPage(
          (updated) => {
            if (!active) return
            setContent(updated)
            setLoadError(null)
          },
          (message) => {
            if (active) setLoadError(message)
          },
        )
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load the published landing page.",
          )
        }
      }
    }

    void load()
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  return (
    <>
      {loadError ? (
        <p
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-lg bg-rose-950 px-4 py-3 text-center text-sm text-rose-100 shadow-lg"
          role="alert"
        >
          Published landing page data is unavailable or may be out of date:{" "}
          {loadError}
        </p>
      ) : null}
      <LandingPageRenderer content={content} autoplayVideos />
    </>
  )
}
