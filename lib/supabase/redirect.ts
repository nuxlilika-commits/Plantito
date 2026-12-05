const DEFAULT_USER_REDIRECT = "/user/package"
const DEFAULT_ADMIN_REDIRECT = "/admin/overview"
const SAFE_ORIGIN = "https://plantito.invalid"

export function getSafeUserRedirect(value: string | null) {
  if (!value) return DEFAULT_USER_REDIRECT

  const url = new URL(value, SAFE_ORIGIN)
  if (
    url.origin !== SAFE_ORIGIN ||
    !url.pathname.startsWith("/user/") ||
    url.pathname.startsWith("/user/auth")
  ) {
    return DEFAULT_USER_REDIRECT
  }

  return `${url.pathname}${url.search}${url.hash}`
}

export function getSafeAdminRedirect(value: string | null) {
  if (!value) return DEFAULT_ADMIN_REDIRECT

  const url = new URL(value, SAFE_ORIGIN)
  if (
    url.origin !== SAFE_ORIGIN ||
    (url.pathname !== "/admin" && !url.pathname.startsWith("/admin/")) ||
    url.pathname.startsWith("/admin/auth")
  ) {
    return DEFAULT_ADMIN_REDIRECT
  }

  return url.pathname === "/admin"
    ? DEFAULT_ADMIN_REDIRECT
    : `${url.pathname}${url.search}${url.hash}`
}
