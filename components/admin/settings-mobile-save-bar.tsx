import type { ReactNode } from "react"

export function SettingsMobileSaveBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800/80 bg-slate-900/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
        {children}
      </div>
      <div className="h-[4.75rem] sm:hidden" aria-hidden="true" />
    </>
  )
}
