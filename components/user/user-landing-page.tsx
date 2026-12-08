"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { ArrowRight, LoaderCircle } from "lucide-react"

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel"
import { USER_AUTH_PLANTS } from "@/lib/user-auth-plants"
import { useAppRole } from "@/lib/supabase/use-app-role"
import { cn } from "cn"

/** Mobile welcome — always first on APK; CTA routes by session. */
export function UserLandingPage() {
  const router = useRouter()
  const authState = useAppRole()
  const [api, setApi] = useState<CarouselApi>()
  const [index, setIndex] = useState(0)
  const [isContinuing, setIsContinuing] = useState(false)

  useEffect(() => {
    if (!api) return
    const onSelect = () => setIndex(api.selectedScrollSnap())
    onSelect()
    api.on("select", onSelect)
    api.on("reInit", onSelect)
    return () => {
      api.off("select", onSelect)
      api.off("reInit", onSelect)
    }
  }, [api])

  const current = USER_AUTH_PLANTS[index] ?? USER_AUTH_PLANTS[0]
  const authReady = authState.status !== "checking"

  function handleContinue() {
    if (!authReady || isContinuing) return
    setIsContinuing(true)

    if (authState.status === "signed-in" && authState.role === "member") {
      router.push("/user/home")
      return
    }
    if (authState.status === "signed-in" && authState.role === "admin") {
      router.push("/admin/overview")
      return
    }
    router.push("/user/auth/login")
  }

  return (
    <main className="relative flex min-h-full flex-col bg-white px-6 pb-10 pt-8 text-[#1a1a1a]">
      <div className="login-enter login-enter-brand flex flex-1 flex-col items-center justify-center">
        <Carousel
          opts={{ align: "center", loop: true }}
          setApi={setApi}
          className="w-full max-w-[20rem]"
          aria-label="Plant album"
        >
          <CarouselContent className="-ml-0">
            {USER_AUTH_PLANTS.map((plant, slideIndex) => {
              const active = slideIndex === index
              return (
                <CarouselItem key={plant.id} className="basis-full pl-0">
                  <div className="relative mx-auto aspect-[4/5] w-full max-w-[17.5rem]">
                    <Image
                      src={plant.src}
                      alt={plant.name}
                      fill
                      priority={slideIndex === 0}
                      unoptimized
                      sizes="280px"
                      className={cn(
                        "object-contain object-bottom transition-opacity duration-300",
                        active ? "opacity-100" : "opacity-40",
                      )}
                    />
                  </div>
                </CarouselItem>
              )
            })}
          </CarouselContent>
        </Carousel>

        <div
          className="mt-5 flex items-center gap-1.5"
          role="tablist"
          aria-label="Plant album slides"
        >
          {USER_AUTH_PLANTS.map((plant, dotIndex) => (
            <button
              key={plant.id}
              type="button"
              role="tab"
              aria-selected={dotIndex === index}
              aria-label={`Show ${plant.name}`}
              className={cn(
                "h-1.5 rounded-full transition-all",
                dotIndex === index
                  ? "w-5 bg-[#82A767]"
                  : "w-1.5 bg-[#d9d9d9] hover:bg-[#bdbdbd]",
              )}
              onClick={() => api?.scrollTo(dotIndex)}
            />
          ))}
        </div>

        <p className="mt-3 text-xs font-medium uppercase tracking-[0.18em] text-[#9aa0a6]">
          {current.name}
        </p>

        <h1 className="login-enter login-enter-form mt-4 max-w-[14rem] text-center text-[1.65rem] font-semibold leading-snug tracking-tight text-[#1c1c1c]">
          Enjoy your Life with{" "}
          <span className="font-extrabold">Plants</span>
        </h1>
      </div>

      <div className="login-enter login-enter-footer flex justify-center pt-6">
        <button
          type="button"
          aria-label={
            authState.status === "signed-in"
              ? "Continue to home"
              : "Continue to log in"
          }
          disabled={!authReady || isContinuing}
          onClick={handleContinue}
          className="inline-flex size-14 items-center justify-center rounded-full bg-[#82A767] text-white shadow-[0_10px_24px_rgba(130,167,103,0.35)] transition-transform hover:scale-[1.03] active:scale-95 disabled:pointer-events-none disabled:opacity-70"
        >
          {authReady && !isContinuing ? (
            <ArrowRight className="size-6" strokeWidth={2.5} aria-hidden />
          ) : (
            <LoaderCircle className="size-6 animate-spin" aria-hidden />
          )}
        </button>
      </div>
    </main>
  )
}
