import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight,
  Leaf,
  ReceiptText,
  Sprout,
  Timer,
  UsersRound,
  WalletCards,
} from "lucide-react"
import { createElement, Fragment, useRef, useState } from "react"
import type {
  CSSProperties,
  DragEvent,
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react"

import { PayYamanLogo } from "@/components/admin/pay-yaman-logo"
import { PlantitoBrand } from "@/components/admin/plantito-brand"
import {
  DEFAULT_LANDING_HIGHLIGHTS,
  isSafeLandingHref,
  LANDING_FONTS,
  LANDING_SECTION_MAX_PADDING_Y,
  LANDING_SECTION_MAX_HEIGHT,
  LANDING_SECTION_MIN_HEIGHT,
  type LandingPageContent,
  type LandingSection,
} from "@/lib/landing-page"

export type LandingPagePreviewMode = "desktop" | "tablet" | "mobile"

type InlineEditField =
  | "title"
  | "body"
  | "buttonLabel"
  | `feature-${number}`
  | `highlight-title-${number}`
  | `highlight-description-${number}`
type InlineElement = "h1" | "h2" | "h3" | "p" | "span"
type InlineEditTarget = {
  sectionId: string
  field: InlineEditField
}

type LandingPageRendererProps = {
  content: LandingPageContent
  editable?: boolean
  previewMode?: LandingPagePreviewMode
  previewWidth?: number
  previewScale?: number
  autoplayVideos?: boolean
  selectedSectionId?: string | null
  collapsedSectionIds?: string[]
  onSelectSection?: (id: string) => void
  onReorderSections?: (sourceId: string, targetId: string) => void
  onUpdateSection?: (id: string, patch: Partial<LandingSection>) => void
  onOpenBlockEditor?: (id: string) => void
}

function InlineEditableText({
  as,
  sectionId,
  field,
  value,
  editable,
  active,
  multiline = false,
  maxLength,
  className,
  editClassName,
  onStart,
  onCommit,
  onCancel,
}: {
  as: InlineElement
  sectionId: string
  field: InlineEditField
  value: string
  editable: boolean
  active: boolean
  multiline?: boolean
  maxLength: number
  className: string
  editClassName?: string
  onStart: (sectionId: string, field: InlineEditField) => void
  onCommit: (sectionId: string, field: InlineEditField, value: string) => void
  onCancel: () => void
}) {
  const [draftValue, setDraftValue] = useState(value)
  const settled = useRef(false)

  function commitEdit() {
    if (settled.current) return
    settled.current = true
    onCommit(sectionId, field, draftValue)
  }

  function cancelEdit() {
    settled.current = true
    onCancel()
  }

  function handleInputKeyDown(
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    event.stopPropagation()
    if (event.nativeEvent.isComposing) return
    if (event.key === "Escape") {
      event.preventDefault()
      cancelEdit()
    } else if (
      event.key === "Enter" &&
      (!multiline || event.ctrlKey || event.metaKey)
    ) {
      event.preventDefault()
      commitEdit()
    }
  }

  if (editable && active) {
    const inputClassName =
      editClassName ??
      `${className} block w-full rounded-md bg-slate-950/90 px-2 py-1 ring-1 ring-cyan-300/60 outline-none focus-visible:ring-2`

    return multiline ? (
      <textarea
        autoFocus
        rows={3}
        maxLength={maxLength}
        value={draftValue}
        onChange={(event) => setDraftValue(event.target.value)}
        onBlur={commitEdit}
        onKeyDown={handleInputKeyDown}
        className={`${inputClassName} resize-y`}
        aria-label={`Edit ${field}. Press Control+Enter or Command+Enter to save; Escape to cancel.`}
        aria-keyshortcuts="Control+Enter Meta+Enter Escape"
      />
    ) : (
      <input
        autoFocus
        maxLength={maxLength}
        value={draftValue}
        onChange={(event) => setDraftValue(event.target.value)}
        onBlur={commitEdit}
        onKeyDown={handleInputKeyDown}
        className={inputClassName}
        aria-label={`Edit ${field}. Press Enter to save; Escape to cancel.`}
        aria-keyshortcuts="Enter Escape"
      />
    )
  }

  return createElement(
    as,
    editable
      ? {
          className: `${className} cursor-text rounded-sm outline-none hover:outline hover:outline-1 hover:outline-dashed hover:outline-cyan-300/50 focus-visible:outline-2 focus-visible:outline-cyan-300`,
          role: "button",
          tabIndex: 0,
          title: "Double-click or press Enter to edit. Enter saves; Escape cancels.",
          "aria-keyshortcuts": "Enter Space",
          onDoubleClick: (event: ReactMouseEvent<HTMLElement>) => {
            event.stopPropagation()
            onStart(sectionId, field)
          },
          onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault()
              event.stopPropagation()
              onStart(sectionId, field)
            }
          },
        }
      : { className },
    value,
  )
}

function ActionLink({
  href,
  label,
  labelContent,
  editable,
  accent,
}: {
  href: string
  label: string
  labelContent?: ReactNode
  editable: boolean
  accent: string
}) {
  if (!label || !isSafeLandingHref(href)) return null

  const className =
    "inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-slate-950 shadow-[0_12px_36px_rgba(163,230,53,0.18)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
  const style = { backgroundColor: accent }
  if (editable) {
    return (
      <span className={className} style={style}>
        {labelContent ?? label}
      </span>
    )
  }
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className} style={style}>
        {label}
      </Link>
    )
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={className}
      style={style}
    >
      {label}
    </a>
  )
}

function SectionContent({
  section,
  content,
  editable,
  mobilePreview,
  tabletPreview,
  previewWidth,
  autoplayVideos,
  editingTarget,
  onStartInlineEdit,
  onCommitInlineEdit,
  onCancelInlineEdit,
  onOpenBlockEditor,
}: {
  section: LandingSection
  content: LandingPageContent
  editable: boolean
  mobilePreview: boolean
  tabletPreview: boolean
  previewWidth: number
  autoplayVideos: boolean
  editingTarget: InlineEditTarget | null
  onStartInlineEdit: (sectionId: string, field: InlineEditField) => void
  onCommitInlineEdit: (
    sectionId: string,
    field: InlineEditField,
    value: string,
  ) => void
  onCancelInlineEdit: () => void
  onOpenBlockEditor?: (id: string) => void
}) {
  const { accent, surface, text } = content.colors
  const body = section.body.trim()
  const listItems = body.split("\n").map((item) => item.trim()).filter(Boolean)

  const headingClass =
    section.type === "hero"
      ? mobilePreview
        ? "text-balance text-4xl leading-[1.04] font-semibold tracking-[-0.05em]"
        : tabletPreview
          ? "text-balance text-4xl leading-[1.04] font-semibold tracking-[-0.05em] sm:text-5xl"
          : "text-balance text-4xl leading-[1.04] font-semibold tracking-[-0.05em] sm:text-6xl lg:text-7xl"
      : mobilePreview
        ? "text-balance text-2xl font-semibold tracking-tight"
        : "text-balance text-2xl font-semibold tracking-tight sm:text-3xl"
  function inlineField(
    field: InlineEditField,
    value: string,
    as: InlineElement,
    className: string,
    options: {
      multiline?: boolean
      maxLength: number
      editClassName?: string
    },
  ) {
    const active =
      editingTarget?.sectionId === section.id &&
      editingTarget.field === field
    return (
      <InlineEditableText
        key={`${section.id}-${field}-${active ? "editing" : "display"}`}
        as={as}
        sectionId={section.id}
        field={field}
        value={value}
        editable={editable}
        active={active}
        multiline={options.multiline}
        maxLength={options.maxLength}
        className={className}
        editClassName={options.editClassName}
        onStart={onStartInlineEdit}
        onCommit={onCommitInlineEdit}
        onCancel={onCancelInlineEdit}
      />
    )
  }

  const heading = inlineField(
    "title",
    section.title,
    section.type === "hero" ? "h1" : "h2",
    headingClass,
    { maxLength: 160 },
  )
  const description = body ? (
    inlineField(
      "body",
      body,
      "p",
      `mt-4 max-w-2xl whitespace-pre-line text-base leading-7 opacity-80 ${
        mobilePreview ? "" : tabletPreview ? "text-lg" : "sm:text-lg"
      }`,
      { multiline: true, maxLength: 4000 },
    )
  ) : null
  const actionLabel = editable
    ? inlineField(
        "buttonLabel",
        section.buttonLabel,
        "span",
        "",
        {
          maxLength: 80,
          editClassName:
            "min-w-20 rounded bg-slate-950/10 px-2 py-1 text-center text-slate-950 outline outline-2 outline-cyan-300",
        },
      )
    : undefined

  switch (section.type) {
    case "hero":
      return (
        <div
          className={`grid items-center gap-8 ${editable ? "flex-1" : ""} ${
            !editable &&
            section.minHeight === undefined &&
            section.paddingY === undefined
              ? "min-h-[calc(100svh-5rem)]"
              : ""
          } ${
            editable
              ? ""
              : mobilePreview
                ? ""
                : "md:grid-cols-[1.05fr_0.95fr] md:gap-12"
          }`}
          style={
            editable
              ? {
                  gridTemplateColumns:
                    previewWidth >= 768
                      ? "1.05fr 0.95fr"
                      : "minmax(0, 1fr)",
                  columnGap: previewWidth >= 768 ? "3rem" : undefined,
                }
              : undefined
          }
        >
          <div className="relative z-10 py-8">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1.5 text-[11px] font-semibold tracking-[0.18em] text-cyan-200 uppercase">
              <Leaf className="size-3.5 text-lime-300" aria-hidden="true" />
              A growing journey, made rewarding
            </div>
            {heading}
            {body
              ? inlineField(
                  "body",
                  body,
                  "p",
                  `mt-6 max-w-xl whitespace-pre-line text-base leading-8 text-slate-300 ${
                    mobilePreview
                      ? ""
                      : tabletPreview
                        ? "text-lg"
                        : "sm:text-lg"
                  }`,
                  { multiline: true, maxLength: 4000 },
                )
              : null}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ActionLink
                href={section.buttonHref}
                label={section.buttonLabel}
                labelContent={actionLabel}
                editable={editable}
                accent={accent}
              />
              {!editable ? (
                <Link
                  href="#how-it-works"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  See how it works
                  <ArrowRight className="size-4 text-lime-300" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
            <p className="mt-8 text-xs font-medium tracking-[0.16em] text-slate-500 uppercase">
              Plants <span className="px-2 text-lime-300">/</span> Progress{" "}
              <span className="px-2 text-lime-300">/</span> Rewards
            </p>
          </div>
          <div
            className={`relative mx-auto flex w-full max-w-xl items-center justify-center ${
              mobilePreview
                ? "min-h-[24rem]"
                : tabletPreview
                  ? "min-h-[28rem]"
                  : "min-h-[24rem] sm:min-h-[34rem]"
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-[12%] rounded-full blur-3xl"
              style={{
                backgroundColor: `color-mix(in srgb, ${accent} 20%, transparent)`,
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-[8%] rounded-full border border-cyan-200/10"
            />
            <div
              aria-hidden="true"
              className="absolute inset-[17%] rounded-full border border-lime-200/10"
            />
            <Image
              src={section.mediaUrl || "/plants/mature/monstera.png"}
              alt={
                section.mediaUrl
                  ? section.mediaAlt?.trim() || section.title
                  : "A mature Monstera plant"
              }
              width={900}
              height={900}
              loading="eager"
              sizes={mobilePreview ? "100vw" : "(min-width: 1280px) 50vw, 100vw"}
              unoptimized={Boolean(section.mediaUrl)}
              onDoubleClick={
                editable
                  ? (event) => {
                      event.stopPropagation()
                      onOpenBlockEditor?.(section.id)
                    }
                  : undefined
              }
              style={{
                objectPosition: `${section.mediaPositionX ?? 50}% ${section.mediaPositionY ?? 50}%`,
              }}
              className="relative z-10 max-h-[30rem] w-full object-contain drop-shadow-[0_32px_70px_rgba(0,0,0,0.45)]"
            />
            <div
              className={`absolute right-0 bottom-5 z-20 max-w-[15rem] rounded-2xl border border-white/10 bg-slate-950/80 p-4 shadow-2xl backdrop-blur-xl ${
                mobilePreview ? "" : tabletPreview ? "right-2" : "sm:right-2"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lime-300/10 text-lime-300">
                  <Sprout className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Every stage matters
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Follow your plant’s progress
                  </p>
                </div>
              </div>
            </div>
            <div
              className={`absolute top-8 left-0 z-20 rounded-2xl border border-white/10 bg-slate-950/75 px-4 py-3 shadow-xl backdrop-blur-xl ${
                mobilePreview ? "hidden" : tabletPreview ? "block" : "hidden lg:block"
              }`}
            >
              <p className="text-[10px] font-semibold tracking-[0.16em] text-cyan-200 uppercase">
                Plantito
              </p>
              <p className="mt-1 text-sm font-medium text-slate-100">
                One garden. Many milestones.
              </p>
            </div>
          </div>
        </div>
      )
    case "features":
      return (
        <div>
          <div className="mx-auto max-w-3xl text-center">
            <p className="mb-4 text-xs font-semibold tracking-[0.2em] text-cyan-200 uppercase">
              Your next growing season
            </p>
            {heading}
            {listItems.length === 0 && description}
          </div>
          {listItems.length > 0 ? (
            <ul
              className={`mt-10 grid gap-4 ${
                editable
                  ? ""
                  : mobilePreview
                    ? ""
                    : tabletPreview
                      ? "sm:grid-cols-2"
                      : "sm:grid-cols-2 lg:grid-cols-3"
              }`}
              style={
                editable
                  ? {
                      gridTemplateColumns: `repeat(${previewWidth >= 1024 ? 3 : previewWidth >= 640 ? 2 : 1}, minmax(0, 1fr))`,
                    }
                  : undefined
              }
            >
              {listItems.map((item, index) => {
                const StepIcon = [Sprout, Timer, WalletCards][index % 3]
                return (
                  <li
                    key={`${section.id}-${index}`}
                    className="group relative overflow-hidden rounded-3xl border border-white/10 p-6 text-left transition-transform hover:-translate-y-1"
                    style={{ backgroundColor: surface }}
                  >
                    <span
                      className="mb-8 inline-flex size-12 items-center justify-center rounded-2xl"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
                        color: accent,
                      }}
                    >
                      <StepIcon className="size-5" aria-hidden="true" />
                    </span>
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
                      Step {String(index + 1).padStart(2, "0")}
                    </p>
                    {inlineField(
                      `feature-${index}`,
                      item,
                      "p",
                      "mt-2 text-lg font-semibold leading-snug text-slate-100",
                      { maxLength: 4000 },
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute -right-7 -bottom-10 size-28 rounded-full blur-3xl opacity-20 transition-opacity group-hover:opacity-40"
                      style={{ backgroundColor: accent }}
                    />
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      )
    case "highlights":
      return (
        <AppHighlights
          content={content}
          section={section}
          mobilePreview={mobilePreview}
          tabletPreview={tabletPreview}
          previewWidth={previewWidth}
          simulateViewport={editable}
          editable={editable}
          editingTarget={editingTarget}
          onStartInlineEdit={onStartInlineEdit}
          onCommitInlineEdit={onCommitInlineEdit}
          onCancelInlineEdit={onCancelInlineEdit}
        />
      )
    case "image":
      return (
        <>
          {heading}
          {description}
          {section.mediaUrl ? (
            <Image
              src={section.mediaUrl}
              alt={section.mediaAlt?.trim() || section.title}
              width={1440}
              height={900}
              unoptimized
              onDoubleClick={
                editable
                  ? (event) => {
                      event.stopPropagation()
                      onOpenBlockEditor?.(section.id)
                    }
                  : undefined
              }
              style={{
                objectPosition: `${section.mediaPositionX ?? 50}% ${section.mediaPositionY ?? 50}%`,
              }}
              className="mt-6 max-h-[42rem] w-full rounded-3xl object-cover"
            />
          ) : editable ? (
            <div
              className="mt-6 flex min-h-40 items-center justify-center rounded-2xl border border-dashed text-sm opacity-60"
              style={{ borderColor: `${text}44` }}
            >
              Select this block to upload an image
            </div>
          ) : null}
        </>
      )
    case "video":
      return (
        <>
          {heading}
          {description}
          {section.mediaUrl ? (
            <video
              className="mt-6 max-h-[42rem] w-full rounded-3xl bg-black"
              src={section.mediaUrl}
              onDoubleClick={
                editable
                  ? (event) => {
                      event.stopPropagation()
                      onOpenBlockEditor?.(section.id)
                    }
                  : undefined
              }
              autoPlay={autoplayVideos}
              muted={autoplayVideos}
              loop={autoplayVideos}
              playsInline
              preload="metadata"
            />
          ) : editable ? (
            <div
              className="mt-6 flex min-h-40 items-center justify-center rounded-2xl border border-dashed text-sm opacity-60"
              style={{ borderColor: `${text}44` }}
            >
              Select this block to upload a video
            </div>
          ) : null}
        </>
      )
    case "cta":
      return (
        <div
          className={`relative isolate overflow-hidden rounded-[2rem] border border-white/10 text-center ${
            mobilePreview
              ? "px-5 py-10"
              : tabletPreview
                ? "px-8 py-14"
                : "px-6 py-12 sm:px-12 sm:py-16"
          }`}
          style={{
            background: `linear-gradient(120deg, color-mix(in srgb, ${accent} 22%, ${surface}), ${surface} 58%, color-mix(in srgb, ${accent} 10%, ${surface}))`,
          }}
        >
          <div
            aria-hidden="true"
            className="absolute -top-28 right-0 -z-10 size-72 rounded-full blur-3xl"
            style={{
              backgroundColor: `color-mix(in srgb, ${accent} 24%, transparent)`,
            }}
          />
          <div className="relative mx-auto max-w-3xl">
            <p className="mb-4 text-xs font-semibold tracking-[0.2em] text-lime-200 uppercase">
              Your garden is waiting
            </p>
            {heading}
            {description}
            <div className="mt-8">
              <ActionLink
                href={section.buttonHref}
                label={section.buttonLabel}
                labelContent={actionLabel}
                editable={editable}
                accent={accent}
              />
            </div>
          </div>
        </div>
      )
    case "text":
      return (
        <div className="mx-auto max-w-3xl">
          {heading}
          {description}
        </div>
      )
  }
}

function AppHighlights({
  content,
  section,
  mobilePreview,
  tabletPreview,
  previewWidth,
  simulateViewport,
  editable,
  editingTarget,
  onStartInlineEdit,
  onCommitInlineEdit,
  onCancelInlineEdit,
}: {
  content: LandingPageContent
  section?: LandingSection
  mobilePreview: boolean
  tabletPreview: boolean
  previewWidth: number
  simulateViewport: boolean
  editable: boolean
  editingTarget: InlineEditTarget | null
  onStartInlineEdit: (sectionId: string, field: InlineEditField) => void
  onCommitInlineEdit: (
    sectionId: string,
    field: InlineEditField,
    value: string,
  ) => void
  onCancelInlineEdit: () => void
}) {
  const icons = [Leaf, Sprout, Timer, WalletCards, UsersRound, ReceiptText]
  const highlights = section?.highlights ?? DEFAULT_LANDING_HIGHLIGHTS
  const sectionId = section?.id ?? ""
  const sectionEditable = editable && Boolean(section)
  const heading = section?.title ?? "Your whole growing journey, in one place."
  const body =
    section?.body ??
    "From choosing a plan to managing rewards, Plantito keeps the pieces of your growing experience connected."

  function inlineField(
    field: InlineEditField,
    value: string,
    as: InlineElement,
    className: string,
    maxLength: number,
    multiline = false,
  ) {
    const active =
      editingTarget?.sectionId === sectionId &&
      editingTarget.field === field
    return (
      <InlineEditableText
        key={`${sectionId}-${field}-${active ? "editing" : "display"}`}
        as={as}
        sectionId={sectionId}
        field={field}
        value={value}
        editable={sectionEditable}
        active={active}
        multiline={multiline}
        maxLength={maxLength}
        className={className}
        onStart={onStartInlineEdit}
        onCommit={onCommitInlineEdit}
        onCancel={onCancelInlineEdit}
      />
    )
  }

  return (
    <section
      id="app-features"
      className={
        section
          ? "scroll-mt-20"
          : mobilePreview
            ? "mx-auto max-w-6xl scroll-mt-20 px-5 py-14"
            : "mx-auto max-w-6xl scroll-mt-20 px-5 py-14 sm:px-8 sm:py-20"
      }
    >
      <div className="mb-9 max-w-2xl">
        <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-lime-200 uppercase">
          More than a plant timer
        </p>
        {section
          ? inlineField(
              "title",
              heading,
              "h2",
              `text-balance text-3xl leading-tight font-semibold tracking-tight ${
                mobilePreview
                  ? ""
                  : tabletPreview
                    ? "text-4xl"
                    : "sm:text-4xl"
              }`,
              160,
            )
          : (
              <h2
                className={`text-balance text-3xl leading-tight font-semibold tracking-tight ${
                  mobilePreview
                    ? ""
                    : tabletPreview
                      ? "text-4xl"
                      : "sm:text-4xl"
                }`}
                style={{ color: content.colors.text }}
              >
                {heading}
              </h2>
            )}
        {section
          ? inlineField(
              "body",
              body,
              "p",
              `mt-4 max-w-xl text-sm leading-7 opacity-80 ${
                mobilePreview
                  ? ""
                  : tabletPreview
                    ? "text-base"
                    : "sm:text-base"
              }`,
              4000,
              true,
            )
          : (
              <p
                className={`mt-4 max-w-xl text-sm leading-7 text-slate-400 ${
                  mobilePreview
                    ? ""
                    : tabletPreview
                      ? "text-base"
                      : "sm:text-base"
                }`}
              >
                {body}
              </p>
            )}
      </div>

      <div
        className={`grid gap-4 ${
          simulateViewport
            ? ""
            : mobilePreview
              ? ""
              : tabletPreview
                ? "sm:grid-cols-2"
                : "sm:grid-cols-2 lg:grid-cols-3"
        }`}
        style={
          simulateViewport
            ? {
                gridTemplateColumns: `repeat(${previewWidth >= 1024 ? 3 : previewWidth >= 640 ? 2 : 1}, minmax(0, 1fr))`,
              }
            : undefined
        }
      >
        {highlights.map((highlight, index) => {
          const Icon = icons[index % icons.length]
          return (
            <article
              key={`${sectionId || "legacy"}-${index}`}
              className={`rounded-3xl border border-white/10 ${
                mobilePreview ? "p-5" : tabletPreview ? "p-6" : "p-6 sm:p-7"
              }`}
              style={{ backgroundColor: content.colors.surface }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="flex size-12 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${content.colors.accent} 14%, transparent)`,
                    color: content.colors.accent,
                  }}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-xs text-slate-500">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              {section
                ? inlineField(
                    `highlight-title-${index}`,
                    highlight.title,
                    "h3",
                    "mt-7 text-lg font-semibold",
                    120,
                  )
                : (
                    <h3
                      className="mt-7 text-lg font-semibold"
                      style={{ color: content.colors.text }}
                    >
                      {highlight.title}
                    </h3>
                  )}
              {section
                ? inlineField(
                    `highlight-description-${index}`,
                    highlight.description,
                    "p",
                    "mt-2 text-sm leading-6 opacity-70",
                    500,
                    true,
                  )
                : (
                    <p
                      className="mt-2 text-sm leading-6"
                      style={{ color: content.colors.text, opacity: 0.7 }}
                    >
                      {highlight.description}
                    </p>
                  )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

function handleSectionKeyDown(
  event: KeyboardEvent<HTMLElement>,
  editable: boolean,
  onSelectSection: ((id: string) => void) | undefined,
  id: string,
) {
  if (!editable || !onSelectSection || (event.key !== "Enter" && event.key !== " ")) {
    return
  }
  event.preventDefault()
  onSelectSection(id)
}

export function LandingPageRenderer({
  content,
  editable = false,
  previewMode = "desktop",
  previewWidth = 1280,
  previewScale = 1,
  autoplayVideos = false,
  selectedSectionId = null,
  collapsedSectionIds = [],
  onSelectSection,
  onReorderSections,
  onUpdateSection,
  onOpenBlockEditor,
}: LandingPageRendererProps) {
  const mobilePreview = previewMode === "mobile"
  const tabletPreview = previewMode === "tablet"
  const fontFamily =
    LANDING_FONTS.find((font) => font.value === content.font)?.family ??
    LANDING_FONTS[0].family
  const sectionStyle: CSSProperties & { "--tw-ring-color": string } = {
    "--tw-ring-color": content.colors.accent,
  }
  const defaultHeroMinHeight = mobilePreview
    ? "100svh"
    : tabletPreview
      ? "calc(100svh + 2rem)"
      : "calc(100svh + 3rem)"
  const sectionResizeRef = useRef<{
    sectionId: string
    clientY: number
    height: number
  } | null>(null)
  const firstHeroId = content.sections.find(
    (section) => section.type === "hero",
  )?.id
  const firstFeaturesId = content.sections.find(
    (section) => section.type === "features",
  )?.id
  const hasHighlightsSection = content.sections.some(
    (section) => section.type === "highlights",
  )
  const [editingTarget, setEditingTarget] =
    useState<InlineEditTarget | null>(null)

  function startInlineEdit(sectionId: string, field: InlineEditField) {
    onSelectSection?.(sectionId)
    setEditingTarget({ sectionId, field })
  }

  function startSectionResize(
    event: ReactPointerEvent<HTMLDivElement>,
    section: LandingSection,
  ) {
    if (!onUpdateSection) return
    event.preventDefault()
    event.stopPropagation()
    onSelectSection?.(section.id)
    const sectionElement = event.currentTarget.parentElement
    if (!sectionElement) return
    const height =
      sectionElement.getBoundingClientRect().height /
      Math.max(previewScale, 0.01)
    sectionResizeRef.current = {
      sectionId: section.id,
      clientY: event.clientY,
      height: Math.max(
        LANDING_SECTION_MIN_HEIGHT,
        Math.min(LANDING_SECTION_MAX_HEIGHT, height),
      ),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function applySectionResize(
    sectionId: string,
    sectionElement: HTMLElement,
    targetHeight: number,
  ) {
    if (!onUpdateSection) return
    const section = content.sections.find((item) => item.id === sectionId)
    if (!section) return

    const scale = Math.max(previewScale, 0.01)
    const contentElement = sectionElement.firstElementChild
    let contentHeight = contentElement?.getBoundingClientRect().height ?? 0
    if (
      section.type === "hero" &&
      !collapsedSectionIds.includes(sectionId) &&
      contentElement?.children.length
    ) {
      const childHeights = Array.from(contentElement.children).map(
        (child) => child.getBoundingClientRect().height,
      )
      const rowGap =
        Number.parseFloat(getComputedStyle(contentElement).rowGap) || 0
      contentHeight =
        previewWidth >= 768
          ? Math.max(...childHeights)
          : childHeights.reduce((total, childHeight) => total + childHeight, 0) +
            rowGap * (childHeights.length - 1)
    }
    contentHeight /= scale
    const measuredPadding = Number.parseFloat(
      getComputedStyle(sectionElement).paddingTop,
    )
    const paddingY =
      section.paddingY ?? (Number.isFinite(measuredPadding) ? measuredPadding : 0)
    const naturalHeight = contentHeight + paddingY * 2
    const height = Math.max(
      LANDING_SECTION_MIN_HEIGHT,
      Math.min(LANDING_SECTION_MAX_HEIGHT, Math.round(targetHeight)),
    )

    if (height < naturalHeight) {
      onUpdateSection(sectionId, {
        minHeight: undefined,
        paddingY: Math.max(
          0,
          Math.min(LANDING_SECTION_MAX_PADDING_Y, (height - contentHeight) / 2),
        ),
      })
      return
    }

    onUpdateSection(sectionId, {
      minHeight: height,
      paddingY: Math.min(LANDING_SECTION_MAX_PADDING_Y, paddingY),
    })
  }

  function moveSectionResize(event: ReactPointerEvent<HTMLDivElement>) {
    const start = sectionResizeRef.current
    if (!start || !onUpdateSection) return
    const sectionElement = event.currentTarget.parentElement
    if (!sectionElement) return
    const height =
      start.height +
      (event.clientY - start.clientY) / Math.max(previewScale, 0.01)
    applySectionResize(start.sectionId, sectionElement, height)
  }

  function stopSectionResize(event: ReactPointerEvent<HTMLDivElement>) {
    event.stopPropagation()
    sectionResizeRef.current = null
  }

  function resizeSectionByKeyboard(
    event: KeyboardEvent<HTMLDivElement>,
    section: LandingSection,
  ) {
    if (
      !onUpdateSection ||
      (event.key !== "ArrowUp" && event.key !== "ArrowDown")
    ) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const sectionElement = event.currentTarget.parentElement
    if (!sectionElement) return
    const height =
      sectionElement.getBoundingClientRect().height /
      Math.max(previewScale, 0.01)
    const nextHeight = height + (event.key === "ArrowUp" ? 20 : -20)
    onSelectSection?.(section.id)
    applySectionResize(section.id, sectionElement, nextHeight)
  }

  function commitInlineEdit(
    sectionId: string,
    field: InlineEditField,
    value: string,
  ) {
    if (!onUpdateSection) {
      setEditingTarget(null)
      return
    }

    if (field === "title") {
      onUpdateSection(sectionId, { title: value })
    } else if (field === "body") {
      onUpdateSection(sectionId, { body: value })
    } else if (field === "buttonLabel") {
      onUpdateSection(sectionId, { buttonLabel: value })
    } else if (
      field.startsWith("highlight-title-") ||
      field.startsWith("highlight-description-")
    ) {
      const fieldPrefix = field.startsWith("highlight-title-")
        ? "highlight-title-"
        : "highlight-description-"
      const highlightIndex = Number(field.slice(fieldPrefix.length))
      const section = content.sections.find((item) => item.id === sectionId)
      if (
        section?.highlights &&
        Number.isInteger(highlightIndex) &&
        highlightIndex >= 0 &&
        highlightIndex < section.highlights.length
      ) {
        const property = fieldPrefix === "highlight-title-" ? "title" : "description"
        onUpdateSection(sectionId, {
          highlights: section.highlights.map((item, index) =>
            index === highlightIndex ? { ...item, [property]: value } : item,
          ),
        })
      }
    } else {
      const featureIndex = Number(field.slice("feature-".length))
      const section = content.sections.find((item) => item.id === sectionId)
      const features = section?.body
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean)
      if (
        features &&
        Number.isInteger(featureIndex) &&
        featureIndex >= 0 &&
        featureIndex < features.length
      ) {
        features[featureIndex] = value
        onUpdateSection(sectionId, { body: features.join("\n") })
      }
    }
    setEditingTarget(null)
  }

  function beginDrag(event: DragEvent<HTMLElement>, id: string) {
    if (!editable) return
    event.dataTransfer.effectAllowed = "move"
    event.dataTransfer.setData("text/plain", id)
  }

  function dropSection(event: DragEvent<HTMLElement>, targetId: string) {
    if (!editable || !onReorderSections) return
    event.preventDefault()
    const sourceId = event.dataTransfer.getData("text/plain")
    if (sourceId && sourceId !== targetId) {
      onReorderSections(sourceId, targetId)
    }
  }

  const header: ReactNode = (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/80 backdrop-blur-xl">
      <div
        className={`mx-auto flex max-w-7xl items-center justify-between gap-4 py-3.5 ${
          mobilePreview ? "px-4" : "px-5 sm:px-8"
        }`}
      >
        <Link
          href="/"
          onClick={editable ? (event) => event.preventDefault() : undefined}
          aria-label="Plantito home"
          className="inline-flex shrink-0 items-center gap-2.5 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
        >
          <PayYamanLogo className="size-10" />
          <PlantitoBrand size="md" />
        </Link>
        {!editable ? (
          <nav
            className={`flex items-center text-sm ${
              mobilePreview ? "gap-2" : "gap-2 sm:gap-4"
            }`}
          >
            <div
              className={`items-center gap-6 text-slate-300 ${
                mobilePreview || tabletPreview ? "hidden" : "hidden lg:flex"
              }`}
            >
              <Link
                href="#app-features"
                className="transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                The app
              </Link>
              <Link
                href="#how-it-works"
                className="transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                How it works
              </Link>
            </div>
            {!mobilePreview && !tabletPreview ? (
              <Link
                href="/user/auth/login"
                className="hidden rounded-full px-3 py-2 text-slate-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:inline-flex"
              >
                Sign in
              </Link>
            ) : null}
            <Link
              href="/user/auth/register"
              className="inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-semibold text-slate-950 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              style={{ backgroundColor: content.colors.accent }}
            >
              Get started
            </Link>
          </nav>
        ) : (
          <span className="rounded-full border border-cyan-300/20 bg-cyan-300/5 px-3 py-1.5 text-[10px] font-semibold tracking-[0.14em] text-cyan-200 uppercase">
            Canvas preview
          </span>
        )}
      </div>
    </header>
  )

  return (
    <div
      className="relative min-h-full overflow-hidden"
      onClickCapture={(event) => {
        if (!editable || !(event.target instanceof Element)) return
        if (event.target.closest("a, button")) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      style={{
        backgroundColor: content.colors.background,
        color: content.colors.text,
        fontFamily,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[55rem] opacity-70"
        style={{
          background: `radial-gradient(ellipse at 75% 15%, color-mix(in srgb, ${content.colors.accent} 13%, transparent), transparent 58%)`,
        }}
      />
      <a
        href="#main-content"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:not-sr-only focus:rounded-lg focus:bg-slate-950 focus:px-4 focus:py-3 focus:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
      >
        Skip to content
      </a>
      {header}
      <main id="main-content" className="relative z-10 pb-12">
        {!hasHighlightsSection && !firstHeroId ? (
          <AppHighlights
            content={content}
            mobilePreview={mobilePreview}
            tabletPreview={tabletPreview}
            previewWidth={previewWidth}
            simulateViewport={editable}
            editable={false}
            editingTarget={editingTarget}
            onStartInlineEdit={startInlineEdit}
            onCommitInlineEdit={commitInlineEdit}
            onCancelInlineEdit={() => setEditingTarget(null)}
          />
        ) : null}
        {content.sections.map((section) => (
          <Fragment key={section.id}>
            <section
              id={
                section.id === firstFeaturesId ? "how-it-works" : section.id
              }
              aria-label={editable ? `Edit ${section.title}` : undefined}
              role={editable ? "group" : undefined}
              tabIndex={editable ? 0 : undefined}
              draggable={
                editable && !collapsedSectionIds.includes(section.id)
              }
              onClick={
                editable
                  ? (event) => {
                      event.stopPropagation()
                      onSelectSection?.(section.id)
                    }
                  : undefined
              }
              onKeyDown={(event) =>
                handleSectionKeyDown(event, editable, onSelectSection, section.id)
              }
              onDoubleClick={
                editable
                  ? (event) => {
                      event.stopPropagation()
                      onOpenBlockEditor?.(section.id)
                    }
                  : undefined
              }
              onDragStart={(event) => beginDrag(event, section.id)}
              onDragOver={editable ? (event) => event.preventDefault() : undefined}
              onDrop={(event) => dropSection(event, section.id)}
              className={`relative mx-auto scroll-mt-20 transition-shadow ${
                mobilePreview ? "px-5" : tabletPreview ? "px-8" : "px-5 sm:px-8"
              } ${
                section.type === "hero"
                  ? mobilePreview
                    ? "max-w-7xl py-10"
                    : tabletPreview
                      ? "max-w-7xl py-10 sm:py-14"
                      : "max-w-7xl py-10 sm:py-14 lg:py-16"
                  : mobilePreview
                    ? "max-w-6xl py-14"
                    : tabletPreview
                      ? "max-w-6xl py-14 sm:py-20"
                      : "max-w-6xl py-14 sm:py-20"
              } ${
                editable && section.type === "hero" ? "flex flex-col" : ""
              } ${
                editable ? "cursor-move rounded-xl" : ""
              } ${
                editable && selectedSectionId === section.id
                  ? "ring-2 ring-inset"
                  : editable
                    ? "hover:ring-1 hover:ring-inset"
                    : ""
              }`}
              style={
                editable
                  ? {
                      ...sectionStyle,
                      minHeight:
                        section.minHeight !== undefined
                          ? `${section.minHeight}px`
                          : section.type === "hero" &&
                              section.paddingY === undefined &&
                              !collapsedSectionIds.includes(section.id)
                            ? defaultHeroMinHeight
                            : undefined,
                      paddingBlock:
                        section.paddingY === undefined
                          ? undefined
                          : `${section.paddingY}px`,
                    }
                  : section.minHeight === undefined &&
                      section.paddingY === undefined
                    ? undefined
                    : {
                        minHeight:
                          section.minHeight === undefined
                            ? undefined
                            : `${section.minHeight}px`,
                        paddingBlock:
                          section.paddingY === undefined
                            ? undefined
                            : `${section.paddingY}px`,
                      }
              }
            >
              {editable && collapsedSectionIds.includes(section.id) ? (
                <div
                  className="flex min-h-20 w-full items-center justify-between gap-4 rounded-lg border border-dashed px-5 text-left text-sm"
                  style={{ borderColor: `${content.colors.text}55` }}
                >
                  <span className="min-w-0 truncate">
                    Preview collapsed · {section.title || "Untitled section"}. Expand it from the section controls.
                  </span>
                </div>
              ) : (
                <SectionContent
                  section={section}
                  content={content}
                  editable={editable}
                  mobilePreview={mobilePreview}
                  tabletPreview={tabletPreview}
                  previewWidth={previewWidth}
                  autoplayVideos={autoplayVideos}
                  editingTarget={editingTarget}
                  onStartInlineEdit={startInlineEdit}
                  onCommitInlineEdit={commitInlineEdit}
                  onCancelInlineEdit={() => setEditingTarget(null)}
                  onOpenBlockEditor={onOpenBlockEditor}
                />
              )}
              {editable && onUpdateSection ? (
                <div
                  role="separator"
                  aria-label={`Resize ${section.title || "section"} height`}
                  aria-orientation="horizontal"
                  aria-valuemin={LANDING_SECTION_MIN_HEIGHT}
                  aria-valuemax={LANDING_SECTION_MAX_HEIGHT}
                  aria-valuenow={section.minHeight ?? LANDING_SECTION_MIN_HEIGHT}
                  aria-valuetext={
                    section.minHeight === undefined
                      ? section.paddingY === undefined
                        ? "Content-sized"
                        : `Content height with ${section.paddingY} pixels vertical padding`
                      : `${section.minHeight} pixels minimum with ${section.paddingY ?? 0} pixels vertical padding`
                  }
                  title="Drag to resize; use the arrow keys or double-click to reset"
                  tabIndex={0}
                  onPointerDown={(event) => startSectionResize(event, section)}
                  onPointerMove={moveSectionResize}
                  onPointerUp={stopSectionResize}
                  onPointerCancel={stopSectionResize}
                  onLostPointerCapture={stopSectionResize}
                  onDoubleClick={(event) => {
                    event.stopPropagation()
                    onUpdateSection(section.id, {
                      minHeight: undefined,
                      paddingY: undefined,
                    })
                  }}
                  onKeyDown={(event) =>
                    resizeSectionByKeyboard(event, section)
                  }
                  className="absolute inset-x-0 bottom-0 z-30 flex h-5 cursor-row-resize touch-none items-center justify-center bg-transparent opacity-60 transition-colors hover:bg-cyan-400/10 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-cyan-300 focus-visible:opacity-100 pointer-coarse:opacity-100"
                >
                  <span
                    className="h-1 w-12 rounded-full bg-cyan-300/70"
                    aria-hidden="true"
                  />
                </div>
              ) : null}
            </section>
            {section.id === firstHeroId && !hasHighlightsSection ? (
              <AppHighlights
                content={content}
                mobilePreview={mobilePreview}
                tabletPreview={tabletPreview}
                previewWidth={previewWidth}
                simulateViewport={editable}
                editable={false}
                editingTarget={editingTarget}
                onStartInlineEdit={startInlineEdit}
                onCommitInlineEdit={commitInlineEdit}
                onCancelInlineEdit={() => setEditingTarget(null)}
              />
            ) : null}
          </Fragment>
        ))}
      </main>
      {!editable ? (
        <footer
          className={`relative z-10 border-t border-white/10 px-5 py-8 ${
            mobilePreview ? "" : "sm:px-8"
          }`}
        >
          <div
            className={`mx-auto flex max-w-7xl items-center justify-between gap-4 ${
              mobilePreview ? "flex-col" : "flex-col sm:flex-row"
            }`}
          >
            <Link
              href="/"
              aria-label="Plantito home"
              className="inline-flex items-center gap-2.5 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
            >
              <PayYamanLogo className="size-8" />
              <PlantitoBrand size="sm" />
            </Link>
            <p className="text-xs text-slate-500">
              © {content.brandName}. Grow at your own pace.
            </p>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <Link
                href="/user/auth/login"
                className="hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                Sign in
              </Link>
              <Link
                href="/user/auth/register"
                className="hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
              >
                Create account
              </Link>
            </div>
          </div>
        </footer>
      ) : null}
    </div>
  )
}
