/** Integer growth percent 0–100. */
export function pct(progress: number) {
  return Math.max(0, Math.min(100, Math.round(progress)))
}

export function t01(progress: number) {
  return pct(progress) / 100
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

/** True once growth reaches this percent. */
export function grownTo(progress: number, min: number) {
  return pct(progress) >= min
}

/** 0→1 fade starting at `at`, spanning `fade` percent. */
export function appear(progress: number, at: number, fade = 6) {
  const p = pct(progress)
  if (p < at) return 0
  if (fade <= 0 || p >= at + fade) return 1
  return (p - at) / fade
}

/** 0→1 ease across an inclusive percent window (for mid-stage morphs). */
export function growBetween(progress: number, from: number, to: number) {
  const p = pct(progress)
  if (to <= from) return p >= from ? 1 : 0
  if (p <= from) return 0
  if (p >= to) return 1
  return (p - from) / (to - from)
}

/** Scale a part in gently after it unlocks. */
export function growSize(
  progress: number,
  at: number,
  fade = 12,
  min = 0.55,
  max = 1,
) {
  return lerp(min, max, appear(progress, at, fade))
}

/** Soil-anchored stem tip Y (lower Y = taller plant). */
export function stemTopY(progress: number, matureTop = 54, soilY = 194) {
  return lerp(soilY - 6, matureTop, t01(progress))
}

export function stemPath(progress: number, matureTop = 54, soilY = 194) {
  const top = stemTopY(progress, matureTop, soilY)
  // Start slightly above the soil line so the stem stroke doesn't bleed onto the pot.
  const start = soilY - 1.5
  const mid = lerp(start, top, 0.48)
  return `M120 ${start} Q120 ${mid} 120 ${top}`
}

/** Leaf / bloom scale that ticks every 1%. */
export function partSize(progress: number, min = 0.28, max = 1) {
  return lerp(min, max, t01(progress))
}

/**
 * @deprecated Whole-canopy scale morph removed — parts grow individually.
 * Kept as identity for any lingering callers.
 */
export function canopyTransform(_progress: number) {
  return undefined
}
