import type { ReactNode } from "react"

import { UserShell } from "@/components/user/user-shell"

export default function UserLayout({ children }: { children: ReactNode }) {
  return <UserShell>{children}</UserShell>
}
