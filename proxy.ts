import { NextResponse, type NextRequest } from "next/server"

import {
  clientIpFromHeaders,
  readPositiveInt,
  takeRateLimit,
} from "@/lib/rate-limit"

/** Tighter than Firewall: catches refresh spam that still reaches the app. */
const DEFAULT_LIMIT = 60
const DEFAULT_WINDOW_MS = 10_000

function rateLimitDisabled() {
  const flag = process.env.RATE_LIMIT_DISABLED?.trim().toLowerCase()
  return flag === "1" || flag === "true" || flag === "yes"
}

function tooManyRequests(retryAfterSec: number, limit: number) {
  return new NextResponse("Too Many Requests", {
    status: 429,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": String(retryAfterSec),
      "X-RateLimit-Limit": String(limit),
      "X-RateLimit-Remaining": "0",
    },
  })
}

export function proxy(request: NextRequest) {
  if (rateLimitDisabled()) {
    return NextResponse.next()
  }

  const limit = readPositiveInt(process.env.RATE_LIMIT_MAX, DEFAULT_LIMIT)
  const windowMs = readPositiveInt(
    process.env.RATE_LIMIT_WINDOW_MS,
    DEFAULT_WINDOW_MS,
  )
  const ip = clientIpFromHeaders(request.headers)
  const scope = request.nextUrl.pathname.startsWith("/admin")
    ? "admin"
    : request.nextUrl.pathname.startsWith("/api")
      ? "api"
      : "user"
  const result = takeRateLimit(`${scope}:${ip}`, limit, windowMs)

  if (!result.allowed) {
    return tooManyRequests(result.retryAfterSec, result.limit)
  }

  const response = NextResponse.next()
  response.headers.set("X-RateLimit-Limit", String(result.limit))
  response.headers.set("X-RateLimit-Remaining", String(result.remaining))
  return response
}

export const config = {
  matcher: ["/user/:path*", "/admin/:path*", "/api/:path*"],
}
