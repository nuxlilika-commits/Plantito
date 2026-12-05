"use client"

export const HOW_IT_WORKS_LOGIN_QUEUE_KEY = "plantito-how-it-works-login"
export const HOW_IT_WORKS_INTERVAL_MS = 15 * 60 * 1000
export const HOW_IT_WORKS_ACTIVE_TIME_KEY = "plantito-how-it-works-active-time"

export function queueHowItWorksAfterLogin() {
  if (typeof window === "undefined") return
  window.sessionStorage.setItem(HOW_IT_WORKS_LOGIN_QUEUE_KEY, "1")
  window.sessionStorage.setItem(HOW_IT_WORKS_ACTIVE_TIME_KEY, "0")
}

function isLoginQueued() {
  if (typeof window === "undefined") return false
  return window.sessionStorage.getItem(HOW_IT_WORKS_LOGIN_QUEUE_KEY) === "1"
}

function isIntervalDue() {
  if (typeof window === "undefined") return false
  const raw = window.sessionStorage.getItem(HOW_IT_WORKS_ACTIVE_TIME_KEY)
  if (raw === null) return true
  const activeTime = Number(raw)
  return (
    !Number.isFinite(activeTime) ||
    activeTime < 0 ||
    activeTime >= HOW_IT_WORKS_INTERVAL_MS
  )
}

export function shouldShowHowItWorks() {
  return isLoginQueued() || isIntervalDue()
}

export function markHowItWorksShown() {
  if (typeof window === "undefined") return
  window.sessionStorage.removeItem(HOW_IT_WORKS_LOGIN_QUEUE_KEY)
  window.sessionStorage.setItem(HOW_IT_WORKS_ACTIVE_TIME_KEY, "0")
}
