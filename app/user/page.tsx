import { Suspense } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

async function RedirectToPlant(): Promise<never> {
  await connection()
  redirect("/user/plant")
}

export default function UserIndexPage() {
  return (
    <Suspense fallback={null}>
      <RedirectToPlant />
    </Suspense>
  )
}
