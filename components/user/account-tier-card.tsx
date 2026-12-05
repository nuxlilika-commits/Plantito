import Image from "next/image"
import Link from "next/link"
import { Package, ShieldAlert, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { accountStatusMeta } from "@/lib/mock/account"
import type { MemberStatus } from "@/lib/mock/members"
import { cn } from "cn"

const statusOrder: MemberStatus[] = ["inactive", "active", "suspended"]

const statusIcons = {
  inactive: Package,
  active: Sparkles,
  suspended: ShieldAlert,
} as const

type AccountTierCardProps = {
  status: MemberStatus
  packagesBought: number
  className?: string
}

/** Put the current status in the middle; remaining tiers flank left/right. */
function centeredStatusOrder(current: MemberStatus): MemberStatus[] {
  const others = statusOrder.filter((step) => step !== current)
  return [others[0], current, others[1]]
}

export function AccountTierCard({
  status,
  packagesBought,
  className,
}: AccountTierCardProps) {
  const meta = accountStatusMeta[status]
  const displayOrder = centeredStatusOrder(status)

  return (
    <section
      aria-label="Account status"
      className={cn(
        "login-enter login-enter-form relative overflow-hidden rounded-[1.75rem]",
        "bg-gradient-to-br ring-1 ring-slate-700/80",
        "shadow-[0_18px_40px_rgba(0,0,0,0.28)]",
        meta.toneClass,
        className,
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -right-8 -top-10 size-40 rounded-full blur-3xl",
          meta.glowClass,
        )}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-12 -left-10 size-44 rounded-full bg-cyan-400/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
      />

      <div className="relative z-10 space-y-4 p-4 pt-6 pb-5">
        <ol className="flex items-end justify-center gap-2 sm:gap-3">
          {displayOrder.map((step) => {
            const item = accountStatusMeta[step]
            const StepIcon = statusIcons[step]
            const current = step === status

            return (
              <li
                key={step}
                aria-current={current ? "true" : undefined}
                className={cn(
                  "flex flex-col items-center transition-all duration-300",
                  current
                    ? "z-10 scale-100 opacity-100"
                    : "scale-[0.82] opacity-35 blur-[0.3px]",
                )}
              >
                <div className="relative">
                  {current ? (
                    <div
                      aria-hidden
                      className={cn(
                        "absolute inset-0 animate-pulse rounded-full blur-md",
                        item.glowClass,
                      )}
                    />
                  ) : null}
                  <div
                    className={cn(
                      "relative flex items-center justify-center rounded-full bg-gradient-to-br p-[2.5px]",
                      item.ringClass,
                      current ? "size-[5.25rem]" : "size-14",
                    )}
                  >
                    <div className="flex size-full items-center justify-center rounded-full bg-slate-950/92 ring-1 ring-white/10">
                      <div
                        className={cn(
                          "flex items-center justify-center rounded-full bg-gradient-to-br shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]",
                          item.sealClass,
                          current ? "size-14" : "size-9",
                        )}
                      >
                        {step === "active" ? (
                          <Image
                            src="/icons/leaf.png"
                            alt=""
                            width={current ? 30 : 20}
                            height={current ? 30 : 20}
                            className={cn(
                              "object-contain",
                              current ? "size-7" : "size-5",
                            )}
                            aria-hidden
                          />
                        ) : (
                          <StepIcon
                            className={current ? "size-6" : "size-4"}
                            aria-hidden
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <p
                  className={cn(
                    "mt-2.5 font-brand font-semibold tracking-[0.14em] uppercase",
                    current
                      ? cn("text-lg", item.wordmarkClass)
                      : "text-[11px] text-slate-400",
                  )}
                >
                  {item.label}
                </p>
              </li>
            )
          })}
        </ol>

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-950/45 px-3.5 py-3 ring-1 ring-white/5 backdrop-blur-sm">
          <div>
            <p className="text-[10px] font-medium tracking-[0.14em] text-slate-500 uppercase">
              Plans started
            </p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-100">
              {packagesBought}
            </p>
          </div>
          <p className="max-w-[9.5rem] text-right text-[11px] leading-snug text-slate-500">
            {status === "active"
              ? "Plans keep you Active"
              : status === "inactive"
                ? "First plan unlocks Active"
                : "Admin control only"}
          </p>
        </div>

        {status === "inactive" ? (
          <Button
            asChild
            type="button"
            className="h-11 w-full bg-lime-400 text-slate-950 shadow-[0_10px_28px_rgba(163,230,53,0.28)] hover:bg-lime-300"
          >
            <Link href="/user/package">Browse plans to activate</Link>
          </Button>
        ) : null}
      </div>
    </section>
  )
}
