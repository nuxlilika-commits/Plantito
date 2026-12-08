"use client"

import type { ReactNode } from "react"

import { PayYamanLogo } from "@/components/admin/pay-yaman-logo"
import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { cn } from "cn"

type UserAuthFrameProps = {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
  alert?: ReactNode
  logoClassName?: string
}

/** Shared garden-theme chrome for member login / register. */
export function UserAuthFrame({
  title,
  subtitle,
  children,
  footer,
  alert,
  logoClassName,
}: UserAuthFrameProps) {
  return (
    <main className="pay-yaman-grid relative flex min-h-full flex-col px-4 pb-8 pt-8 text-slate-100">
      {alert}

      <div className="login-compose relative z-10 mx-auto flex w-full max-w-[22rem] flex-1 flex-col">
        <header className="login-enter login-enter-brand mb-6 text-center">
          <div className="mx-auto flex size-[4.75rem] items-center justify-center rounded-full bg-slate-950 shadow-[0_10px_28px_rgba(63,95,52,0.16)] ring-1 ring-slate-700/40 sm:size-[5.25rem]">
            <PayYamanLogo
              className={cn("size-[4.25rem] sm:size-[4.75rem]", logoClassName)}
            />
          </div>

          <div className="mt-4 flex flex-col items-center gap-2.5">
            <PlantitoBrand
              size="xl"
              tone="on-light"
              className="tracking-[0.18em]"
            />
            <div className="max-w-[16rem] space-y-1">
              <h1 className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-slate-500">
                {title}
              </h1>
              <p className="text-sm leading-snug text-slate-400">{subtitle}</p>
            </div>
          </div>
        </header>

        <div className="login-enter login-enter-form rounded-2xl border border-slate-700/55 bg-slate-950 px-5 py-6 shadow-[0_18px_40px_rgba(63,95,52,0.12)] sm:px-6 sm:py-7">
          {children}
        </div>

        <footer className="login-enter login-enter-footer mt-6 text-center text-sm text-slate-400">
          {footer}
        </footer>
      </div>
    </main>
  )
}

export const userAuthFieldClassName =
  "h-12 rounded-xl border border-slate-700/70 bg-slate-900 px-3.5 text-[15px] text-slate-100 shadow-none placeholder:text-slate-500 focus-visible:border-lime-400 focus-visible:ring-2 focus-visible:ring-lime-400/35 aria-invalid:border-rose-400 aria-invalid:ring-2 aria-invalid:ring-rose-400/40"

export const userAuthLabelClassName =
  "text-[13px] font-semibold text-slate-200"

export const userAuthErrorClassName = "text-xs font-medium text-rose-600"

export const userAuthSubmitClassName =
  "login-submit h-12 w-full rounded-xl bg-lime-400 text-[15px] font-semibold text-slate-950 transition-[background-color,transform] hover:bg-lime-300 focus-visible:ring-lime-400/40 active:scale-[0.98]"
