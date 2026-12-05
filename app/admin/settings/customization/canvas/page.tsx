import { CustomizationSettings } from "@/app/admin/settings/sub/customization"

export default function CustomizationCanvasPage() {
  return (
    <main className="h-svh w-full overflow-hidden bg-slate-900 p-2 text-slate-100 sm:p-3">
      <CustomizationSettings />
    </main>
  )
}