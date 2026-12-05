/**
 * Finer step-by-step beats for the stages story page.
 * Progress values are mid-beat snapshots so each preview looks distinct.
 */
export const PLANT_GROWTH_DETAIL_STEPS: {
  id: string
  stage: "seed" | "sprout" | "seedling" | "young" | "thriving" | "mature"
  /** Snapshot % used for the stage preview. */
  progress: number
  label: string
  /** What the plant is doing at this beat. */
  detail: string
  /** Short visual cue (what newly appears). */
  cue: string
}[] = [
  {
    id: "dormant",
    stage: "seed",
    progress: 3,
    label: "Dormant seed",
    detail:
      "The seed rests under the soil rim — quiet, sealed, and waiting for care.",
    cue: "Seed nestled in soil",
  },
  {
    id: "crack",
    stage: "seed",
    progress: 8,
    label: "Seed cracking",
    detail:
      "Moisture softens the coat. A pale tip presses upward toward the light.",
    cue: "Coat splits · tip rises",
  },
  {
    id: "shoot",
    stage: "sprout",
    progress: 14,
    label: "First shoot",
    detail:
      "A slender stem clears the soil line. The first soft leaf begins to unfurl.",
    cue: "Stem + first leaf",
  },
  {
    id: "cotyledon",
    stage: "sprout",
    progress: 20,
    label: "Early leaves",
    detail:
      "Starter foliage spreads for light. Tiny buds may hint at what’s coming.",
    cue: "Leaf pair · bud hint",
  },
  {
    id: "true-leaves",
    stage: "seedling",
    progress: 30,
    label: "True leaves",
    detail:
      "Stronger leaves take the species shape. The stem thickens and stands taller.",
    cue: "Species leaf shape",
  },
  {
    id: "branching",
    stage: "seedling",
    progress: 42,
    label: "Branching out",
    detail:
      "Side growth fills the pot. The plant starts looking like its mature form in miniature.",
    cue: "Side shoots · denser canopy",
  },
  {
    id: "canopy",
    stage: "young",
    progress: 56,
    label: "Canopy fills",
    detail:
      "Foliage reaches higher. Early flowers or fruiting tips begin to open.",
    cue: "Fuller canopy · first bloom",
  },
  {
    id: "budding",
    stage: "young",
    progress: 66,
    label: "Budding",
    detail:
      "More buds crowd the crown. Color and structure sharpen with each percent.",
    cue: "Extra buds · richer color",
  },
  {
    id: "blooming",
    stage: "thriving",
    progress: 84,
    label: "In bloom",
    detail:
      "Open blooms dominate the silhouette. Pollen and accents catch the light.",
    cue: "Open flowers · accents",
  },
  {
    id: "peak",
    stage: "mature",
    progress: 98,
    label: "Peak form",
    detail:
      "Fully grown — every leaf, vine, and bloom of this species at its best.",
    cue: "Complete mature form",
  },
]
