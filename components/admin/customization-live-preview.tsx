"use client"

import { useEffect, useState } from "react"

import { PayYamanLogo } from "@/components/admin/pay-yaman-logo"
import { LANDING_FONTS } from "@/lib/landing-page"
import { loadPublishedLandingPage } from "@/lib/supabase/landing-page"
import type { LandingPageContent } from "@/lib/landing-page"

export function CustomizationLivePreview() {
  const [content, setContent] = useState<LandingPageContent | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void loadPublishedLandingPage()
      .then((publishedContent) => {
        if (active) setContent(publishedContent)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load the published homepage.",
          )
        }
      })

    return () => {
      active = false
    }
  }, [])

  if (error) {
    return (
      <div
        className="flex h-[390px] items-center justify-center bg-slate-950 px-5 text-center text-xs leading-5 text-rose-200"
        role="alert"
      >
        Current homepage preview unavailable: {error}
      </div>
    )
  }

  if (!content) {
    return (
      <div
        className="flex h-[390px] items-center justify-center bg-slate-950 text-xs text-slate-400"
        role="status"
        aria-live="polite"
      >
        Loading live homepage…
      </div>
    )
  }

  const hero = content.sections.find((section) => section.type === "hero")
  const fontFamily =
    LANDING_FONTS.find((font) => font.value === content.font)?.family ??
    LANDING_FONTS[0].family

  return (
    <figure
      className="relative h-[390px] overflow-hidden"
      style={{
        backgroundColor: content.colors.background,
        color: content.colors.text,
        fontFamily,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-80"
        style={{
          background: `radial-gradient(ellipse at 75% 15%, color-mix(in srgb, ${content.colors.accent} 18%, transparent), transparent 58%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/55 to-transparent"
      />
      <div className="relative flex h-full flex-col p-6">
        <div className="flex items-center gap-2.5">
          <PayYamanLogo
            className="size-8 shrink-0"
            title={content.brandName || "Plantito"}
          />
          <span
            className="truncate text-xs font-semibold tracking-[0.18em] uppercase"
            style={{ color: content.colors.accent }}
          >
            {content.brandName || "Plantito"}
          </span>
        </div>
        <p className="mt-8 text-[10px] font-semibold tracking-[0.2em] text-slate-400 uppercase">
          Homepage hero
        </p>
        <h3 className="mt-3 line-clamp-4 text-3xl font-semibold leading-tight text-pretty">
          {hero?.title || "Your homepage headline"}
        </h3>
        <p className="mt-4 line-clamp-5 text-sm leading-6 text-pretty opacity-75">
          {hero?.body || "Add a hero section to introduce your public page."}
        </p>
        {hero?.buttonLabel ? (
          <span
            aria-hidden="true"
            className="mt-6 inline-flex min-h-10 w-fit max-w-full items-center truncate rounded-full px-4 py-2 text-xs font-semibold text-slate-950"
            style={{ backgroundColor: content.colors.accent }}
          >
            {hero.buttonLabel}
          </span>
        ) : null}
        <p className="mt-auto pt-5 text-[10px] font-medium tracking-[0.16em] text-slate-500 uppercase">
          Current public copy
        </p>
      </div>
    </figure>
  )
}
