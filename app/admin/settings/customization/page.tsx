import Link from "next/link"
import {
  ArrowRight,
  Blocks,
  Eye,
  Paintbrush,
  Smartphone,
} from "lucide-react"

import { CustomizationLivePreview } from "@/components/admin/customization-live-preview"
import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { PayYamanLogo } from "@/components/admin/pay-yaman-logo"

const capabilities = [
  {
    icon: Blocks,
    title: "Shape the story",
    description:
      "Reorder hero, text, feature, app-highlight, image, video, and call-to-action sections.",
  },
  {
    icon: Paintbrush,
    title: "Set the visual style",
    description:
      "Choose a color palette and font, then add imagery or video to supported sections.",
  },
  {
    icon: Smartphone,
    title: "Check every screen",
    description:
      "Switch between desktop and mobile previews before publishing.",
  },
  {
    icon: Eye,
    title: "Draft first, publish when ready",
    description:
      "Save private drafts without changing the homepage visitors see.",
  },
]

export default function CustomizationSettingsPage() {
  return (
    <section
      aria-labelledby="customization-title"
      className="relative isolate overflow-hidden rounded-[1.75rem] border border-slate-700/70 bg-slate-950/80 text-slate-100 shadow-xl shadow-slate-950/30"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_8%_0%,rgba(34,211,238,0.13),transparent_36%),radial-gradient(ellipse_at_92%_90%,rgba(132,204,22,0.10),transparent_38%)]"
      />
      <div className="relative grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.95fr)] lg:gap-10 lg:p-9">
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-2">
              <PayYamanLogo className="size-7" />
              <PlantitoBrand size="sm" />
            </div>
            <span className="text-[11px] font-semibold tracking-[0.18em] text-cyan-200/80 uppercase">
              Homepage studio
            </span>
          </div>

          <div className="mt-8 max-w-xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-lime-300 uppercase">
              Public landing page
            </p>
            <h1
              id="customization-title"
              className="mt-3 text-balance text-3xl font-semibold leading-tight text-white sm:text-4xl"
            >
              Design Plantito’s first impression.
            </h1>
            <p className="mt-4 max-w-lg text-pretty text-sm leading-6 text-slate-300 sm:text-base">
            Shape the homepage signed-out visitors see. Build its story,
            choose the look, then check it on desktop and mobile.
            </p>
          </div>

          <div className="mt-8 grid gap-x-5 gap-y-5 sm:grid-cols-2">
            {capabilities.map(({ icon: Icon, title, description }) => (
              <div key={title} className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/15 bg-cyan-300/[0.07] text-cyan-200">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-100">
                    {title}
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/admin/settings/customization/canvas"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-lime-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-lime-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-300"
            >
              Edit landing page
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/admin/settings/customization/canvas/drafts"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              Saved drafts
            </Link>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            Saving a private draft keeps your edits off the live site. Publish live
            updates the public homepage immediately.
          </p>
        </div>

        <div className="min-w-0 rounded-[1.5rem] border border-slate-700/70 bg-slate-900/55 p-3 shadow-inner sm:p-4 lg:self-start">
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <div>
              <p className="text-sm font-semibold text-slate-100">
                Current homepage
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Live hero snapshot · mobile view
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-lime-300/20 bg-lime-300/[0.07] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-lime-200 uppercase">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-lime-300"
              />
              Live
            </span>
          </div>
          <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[1.75rem] border-[5px] border-slate-700 bg-black shadow-2xl shadow-black/40">
            <CustomizationLivePreview />
          </div>
          <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-slate-500">
            <Smartphone className="size-3.5" aria-hidden="true" />
            <span>Published hero copy, not unsaved draft edits.</span>
          </div>
        </div>
      </div>
    </section>
  )
}
