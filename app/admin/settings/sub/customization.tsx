"use client"

import dynamic from "next/dynamic"

const LandingPageEditorClient = dynamic(
  () =>
    import("@/components/admin/landing-page-editor").then(
      (module) => module.LandingPageEditor,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex min-h-[50svh] items-center justify-center rounded-xl border border-slate-800 bg-slate-950/40 text-sm text-slate-400"
        role="status"
      >
        Loading landing page editor…
      </div>
    ),
  },
)

export function CustomizationSettings() {
  return <LandingPageEditorClient />
}
