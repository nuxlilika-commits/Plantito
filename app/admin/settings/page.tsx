import { Suspense } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

async function SettingsRedirect(): Promise<never> {
  await connection()
  redirect("/admin/settings/appearance")
}

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsRedirect />
    </Suspense>
  )
}
