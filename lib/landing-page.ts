export const LANDING_IMAGE_MAX_BYTES = 10 * 1024 * 1024
export const LANDING_VIDEO_MAX_BYTES = 50 * 1024 * 1024
export const LANDING_SECTION_MIN_HEIGHT = 120
export const LANDING_SECTION_MAX_HEIGHT = 1600
export const LANDING_SECTION_MAX_PADDING_Y = 80

export const LANDING_FONTS = [
  {
    value: "sans",
    label: "Modern sans",
    family: "var(--font-geist-sans), sans-serif",
  },
  { value: "serif", label: "Editorial serif", family: "Georgia, serif" },
  {
    value: "mono",
    label: "Monospace",
    family: "var(--font-geist-mono), monospace",
  },
] as const

export type LandingFont = (typeof LANDING_FONTS)[number]["value"]
export type LandingSectionType =
  | "hero"
  | "text"
  | "features"
  | "highlights"
  | "image"
  | "video"
  | "cta"

export type LandingHighlightItem = {
  title: string
  description: string
}

export type LandingSection = {
  id: string
  type: LandingSectionType
  title: string
  body: string
  mediaUrl: string
  mediaAlt?: string
  mediaPositionX?: number
  mediaPositionY?: number
  minHeight?: number
  paddingY?: number
  buttonLabel: string
  buttonHref: string
  highlights?: LandingHighlightItem[]
}

export type LandingPageContent = {
  brandName: string
  font: LandingFont
  colors: {
    background: string
    surface: string
    text: string
    accent: string
  }
  sections: LandingSection[]
}

export const LANDING_PALETTES = [
  {
    label: "Cyan garden",
    colors: {
      background: "#020617",
      surface: "#0f172a",
      text: "#f1f5f9",
      accent: "#22d3ee",
    },
  },
  {
    label: "Forest",
    colors: {
      background: "#071b17",
      surface: "#102a24",
      text: "#effcf5",
      accent: "#65d6a5",
    },
  },
  {
    label: "Light botanical",
    colors: {
      background: "#f4f7f2",
      surface: "#ffffff",
      text: "#17251f",
      accent: "#397a54",
    },
  },
] as const

export const LANDING_SECTION_TYPES: {
  type: LandingSectionType
  label: string
}[] = [
  { type: "hero", label: "Hero" },
  { type: "text", label: "Text" },
  { type: "features", label: "Feature list" },
  { type: "highlights", label: "App highlights" },
  { type: "image", label: "Image" },
  { type: "video", label: "Video" },
  { type: "cta", label: "Call to action" },
]

export const DEFAULT_LANDING_HIGHLIGHTS: LandingHighlightItem[] = [
  {
    title: "Choose your growing plan",
    description:
      "Explore available plans and get your growing journey started.",
  },
  {
    title: "Follow every growth stage",
    description:
      "See your plant progress through its milestones, from planting to harvest.",
  },
  {
    title: "Know when harvest is ready",
    description:
      "Keep an eye on growing timelines and the next step for your plant.",
  },
  {
    title: "Manage your wallet",
    description:
      "Review balances, deposits, harvest earnings, and withdrawal requests.",
  },
  {
    title: "Share with your community",
    description:
      "Invite friends and keep track of referrals and related rewards.",
  },
  {
    title: "Review account activity",
    description:
      "Find deposits, plan purchases, harvest earnings, and other transactions.",
  },
]

export const DEFAULT_LANDING_PAGE: LandingPageContent = {
  brandName: "Plantito",
  font: "sans",
  colors: {
    background: "#020617",
    surface: "#0f172a",
    text: "#f1f5f9",
    accent: "#22d3ee",
  },
  sections: [
    {
      id: "welcome",
      type: "hero",
      title: "A little care. A growing journey.",
      body: "Choose a plant plan, follow its progress through every growth stage, and keep harvests, wallet activity, and referrals in one place.",
      mediaUrl: "",
      buttonLabel: "Explore Plantito",
      buttonHref: "/user/auth/register",
    },
    {
      id: "app-highlights",
      type: "highlights",
      title: "Your whole growing journey, in one place.",
      body: "From choosing a plan to managing rewards, Plantito keeps the pieces of your growing experience connected.",
      mediaUrl: "",
      buttonLabel: "",
      buttonHref: "",
      highlights: DEFAULT_LANDING_HIGHLIGHTS.map((item) => ({ ...item })),
    },
    {
      id: "how-it-works",
      type: "features",
      title: "From first sprout to harvest",
      body: "Choose a plan that fits your garden\nTrack your plant through every growth stage\nReview harvest earnings and account activity",
      mediaUrl: "",
      buttonLabel: "",
      buttonHref: "",
    },
    {
      id: "get-started",
      type: "cta",
      title: "Your next growing season starts here",
      body: "Create an account to explore plant plans, growth tracking, and the tools that keep your journey organized.",
      mediaUrl: "",
      buttonLabel: "Create an account",
      buttonHref: "/user/auth/register",
    },
  ],
}

export function isSafeLandingHref(value: string) {
  const href = value.trim()
  return (
    (href.startsWith("/") && !href.startsWith("//")) ||
    /^https?:\/\//i.test(href)
  )
}

export function isLandingPageContent(
  value: unknown,
): value is LandingPageContent {
  if (!value || typeof value !== "object") return false

  const content = value as Partial<LandingPageContent>
  const isColor = (color: unknown): color is string =>
    typeof color === "string" && /^#[\da-f]{6}$/i.test(color)
  const isHighlightItem = (item: unknown): item is LandingHighlightItem =>
    Boolean(
      item &&
        typeof item === "object" &&
        "title" in item &&
        typeof item.title === "string" &&
        item.title.length <= 120 &&
        "description" in item &&
        typeof item.description === "string" &&
        item.description.length <= 500,
    )
  const isFont = LANDING_FONTS.some((font) => font.value === content.font)

  return Boolean(
    typeof content.brandName === "string" &&
      content.brandName.trim().length > 0 &&
      content.brandName.length <= 60 &&
      isFont &&
      content.colors &&
      isColor(content.colors.background) &&
      isColor(content.colors.surface) &&
      isColor(content.colors.text) &&
      isColor(content.colors.accent) &&
      Array.isArray(content.sections) &&
      content.sections.length <= 30 &&
      content.sections.every((section) => {
        if (!section || typeof section !== "object") return false
        return (
          typeof section.id === "string" &&
          section.id.length > 0 &&
          section.id.length <= 80 &&
          LANDING_SECTION_TYPES.some((item) => item.type === section.type) &&
          typeof section.title === "string" &&
          section.title.length <= 160 &&
          typeof section.body === "string" &&
          section.body.length <= 4000 &&
          typeof section.mediaUrl === "string" &&
          section.mediaUrl.length <= 2048 &&
          (!section.mediaUrl || /^https:\/\//i.test(section.mediaUrl)) &&
          (section.mediaAlt === undefined ||
            (typeof section.mediaAlt === "string" &&
              section.mediaAlt.length <= 200)) &&
          (section.mediaPositionX === undefined ||
            (typeof section.mediaPositionX === "number" &&
              Number.isFinite(section.mediaPositionX) &&
              section.mediaPositionX >= 0 &&
              section.mediaPositionX <= 100)) &&
          (section.mediaPositionY === undefined ||
            (typeof section.mediaPositionY === "number" &&
              Number.isFinite(section.mediaPositionY) &&
              section.mediaPositionY >= 0 &&
              section.mediaPositionY <= 100)) &&
          (section.minHeight === undefined ||
            (typeof section.minHeight === "number" &&
              Number.isFinite(section.minHeight) &&
              section.minHeight >= LANDING_SECTION_MIN_HEIGHT &&
              section.minHeight <= LANDING_SECTION_MAX_HEIGHT)) &&
          (section.paddingY === undefined ||
            (typeof section.paddingY === "number" &&
              Number.isFinite(section.paddingY) &&
              section.paddingY >= 0 &&
              section.paddingY <= LANDING_SECTION_MAX_PADDING_Y)) &&
          typeof section.buttonLabel === "string" &&
          section.buttonLabel.length <= 80 &&
          typeof section.buttonHref === "string" &&
          section.buttonHref.length <= 2048 &&
          (!section.buttonHref || isSafeLandingHref(section.buttonHref)) &&
          (section.type === "highlights"
            ? Array.isArray(section.highlights) &&
              section.highlights.length > 0 &&
              section.highlights.length <= 12 &&
            section.highlights.every(isHighlightItem)
            : section.highlights === undefined)
        )
      }),
  )
}

export function parseLandingPageContent(value: unknown): LandingPageContent {
  if (!isLandingPageContent(value)) {
    throw new Error("Saved landing page content is invalid.")
  }
  return value
}

export function createLandingSection(type: LandingSectionType): LandingSection {
  const label =
    LANDING_SECTION_TYPES.find((section) => section.type === type)?.label ??
    "Section"
  const section: LandingSection = {
    id: crypto.randomUUID(),
    type,
    title: type === "hero" ? "Your headline" : label,
    body: "",
    mediaUrl: "",
    mediaAlt: "",
    mediaPositionX: 50,
    mediaPositionY: 50,
    buttonLabel: type === "cta" || type === "hero" ? "Learn more" : "",
    buttonHref: type === "cta" || type === "hero" ? "/user/auth/register" : "",
  }
  if (type === "highlights") {
    section.highlights = DEFAULT_LANDING_HIGHLIGHTS.map((item) => ({ ...item }))
  }
  return section
}
