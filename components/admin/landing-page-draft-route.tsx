"use client"

import { useSearchParams } from "next/navigation"

import { LandingPageDraftLibrary } from "@/components/admin/landing-page-draft-library"
import { LandingPageDraftPreview } from "@/components/admin/landing-page-draft-preview"

export function LandingPageDraftRoute() {
  const searchParams = useSearchParams()
  const draftId = searchParams.get("draft")

  return draftId ? (
    <LandingPageDraftPreview draftId={draftId} />
  ) : (
    <LandingPageDraftLibrary />
  )
}
