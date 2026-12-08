import { Suspense } from "react"

import { LandingAuthGate } from "@/components/landing-page/landing-auth-gate"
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
    <LandingAuthGate>
      <Suspense fallback={<LandingShellFallback />}>
        <LandingWithPlants />
      </Suspense>
    </LandingAuthGate>
  )
}
