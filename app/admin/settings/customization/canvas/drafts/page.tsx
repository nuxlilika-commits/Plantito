import { Suspense } from "react"

import { LandingPageDraftRoute } from "@/components/admin/landing-page-draft-route"

export default function LandingPageDraftsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-svh items-center justify-center bg-slate-900 text-sm text-slate-400">
          Loading saved drafts…
        </main>
      }
    >
      <LandingPageDraftRoute />
    </Suspense>
  )
}