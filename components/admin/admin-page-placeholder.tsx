import { PlantitoBrand } from "@/components/admin/plantito-brand"
import { Separator } from "@/components/ui/separator"

type AdminPagePlaceholderProps = {
  title: string
  description: string
}

export function AdminPagePlaceholder({
  title,
  description,
}: AdminPagePlaceholderProps) {
  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-6 px-3 py-10 sm:px-4 lg:px-6">
        <header className="space-y-1.5">
          <PlantitoBrand />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
            {title}
          </h1>
          <p className="max-w-xl text-sm text-slate-400">{description}</p>
        </header>
        <Separator className="bg-slate-800/80" />
      </div>
    </div>
  )
}
