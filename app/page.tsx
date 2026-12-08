import { Suspense } from "react"

import { PublicLandingPage } from "@/components/landing-page/public-landing-page"
import { loadEnabledLandingPlants } from "@/lib/supabase/landing-plants"

async function LandingWithPlants() {
  const plants = await loadEnabledLandingPlants().catch(() => [])
  return <PublicLandingPage plants={plants} />
}

function LandingShellFallback() {
  return <PublicLandingPage plants={[]} />
}

export default function Home() {
  return (
    <Suspense fallback={<LandingShellFallback />}>
      <LandingWithPlants />
    </Suspense>
  )
}
