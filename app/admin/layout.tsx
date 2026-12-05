import type { ReactNode } from "react"

import { ThemeScript } from "@/components/admin/theme-script"
import { AdminShell } from "@/components/admin/admin-shell"
import { DEFAULT_THEME_ID } from "@/lib/themes"

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-admin-theme-root=""
      data-theme={DEFAULT_THEME_ID}
      suppressHydrationWarning
    >
      <ThemeScript />
      <AdminShell>{children}</AdminShell>
    </div>
  )
}
