import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { Separator } from "@/components/ui/separator"

export default function ActivityPage() {
  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-6 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand space-y-6">
          <AdminPageBanner page="activity" />
          <Separator className="bg-slate-800/80" />
        </div>
        <p className="text-sm text-slate-400">
          Review recent admin and member activity across the system.
        </p>
      </div>
    </div>
  )
}
