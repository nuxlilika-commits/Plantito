/** Routes that hide the docked member bottom nav (stack / sheet pages). */
export function hidesUserBottomNav(pathname: string) {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname

  return (
    path === "/user" ||
    path.startsWith("/user/plant") ||
    path.startsWith("/user/auth") ||
    path.startsWith("/user/profile") ||
    path.startsWith("/user/settings") ||
    path.startsWith("/user/referral") ||
    path.startsWith("/user/e-wallets") ||
    path.startsWith("/user/service-center") ||
    path.startsWith("/user/notifications") ||
    path.startsWith("/user/payment") ||
    path.startsWith("/user/wallet/deposit") ||
    path.startsWith("/user/wallet/withdrawal")
  )
}
