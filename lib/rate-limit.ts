type RateLimitEntry = {
  count: number
  resetAt: number
}

export type RateLimitResult = {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterSec: number
}

/**
 * Fixed-window counter for Proxy / local Node instances.
 * Not shared across serverless isolates — pair with Vercel Firewall for prod.
 */
const buckets = new Map<string, RateLimitEntry>()

const MAX_KEYS = 5_000

function pruneExpired(now: number) {
  if (buckets.size < MAX_KEYS) return
  for (const [key, entry] of Array.from(buckets.entries())) {
    if (entry.resetAt <= now) buckets.delete(key)
  }
  if (buckets.size < MAX_KEYS) return
  // Drop oldest windows if still over capacity.
  const overflow = buckets.size - Math.floor(MAX_KEYS * 0.8)
  let removed = 0
  for (const key of Array.from(buckets.keys())) {
    buckets.delete(key)
    removed += 1
    if (removed >= overflow) break
  }
}

export function takeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitResult {
  pruneExpired(now)

  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs
    buckets.set(key, { count: 1, resetAt })
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      retryAfterSec: Math.ceil(windowMs / 1000),
    }
  }

  existing.count += 1
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
  if (existing.count > limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSec,
    }
  }

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec,
  }
}

export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  }
  return (
    headers.get("x-real-ip")?.trim() ||
    headers.get("cf-connecting-ip")?.trim() ||
    "unknown"
  )
}

export function readPositiveInt(
  value: string | undefined,
  fallback: number,
): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback
  return Math.floor(parsed)
}
