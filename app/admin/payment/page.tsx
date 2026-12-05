"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react"
import { cn } from "cn"
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import QRCode from "qrcode"
import { toast } from "sonner"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import { PaymentModeIcon } from "@/components/payment-mode-icon"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  paymentKindLabel,
  PAYMENT_KIND_OPTIONS,
  type PaymentKind,
  type PaymentMode,
} from "@/lib/mock/payment-modes"
import {
  APP_DATA_UPDATED_EVENT,
  deletePaymentMethod,
  loadPaymentMethods,
  savePaymentMethod,
  setPaymentMethodStatus,
} from "@/lib/supabase/data"

type PaymentFormState = {
  name: string
  kind: PaymentKind
  accountName: string
  accountNumber: string
  instructions: string
}

const PAGE_SIZE = 7
const KIND_OPTIONS = PAYMENT_KIND_OPTIONS

const emptyForm: PaymentFormState = {
  name: "",
  kind: "gcash",
  accountName: "",
  accountNumber: "",
  instructions: "",
}

function kindLabel(kind: PaymentKind) {
  return paymentKindLabel(kind)
}

function ModeIcon({ kind }: { kind: PaymentKind }) {
  return <PaymentModeIcon kind={kind} size="md" />
}

function modeToForm(mode: PaymentMode): PaymentFormState {
  return {
    name: mode.name,
    kind: mode.kind,
    accountName: mode.accountName,
    accountNumber: mode.accountNumber,
    instructions: mode.instructions,
  }
}

function useIsMdUp() {
  const [isMdUp, setIsMdUp] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)")
    const sync = () => setIsMdUp(media.matches)
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [])

  return isMdUp
}

function buildPaymentQrPayload(accountName: string, accountNumber: string) {
  const name = accountName.trim()
  const number = accountNumber.trim()
  if (!name || !number) return null
  return `Account name: ${name}\nAccount number: ${number}`
}

function usePaymentQr(accountName: string, accountNumber: string) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const payload = useMemo(
    () => buildPaymentQrPayload(accountName, accountNumber),
    [accountName, accountNumber],
  )

  useEffect(() => {
    if (!payload) {
      return
    }

    let cancelled = false
    void QRCode.toDataURL(payload, {
      width: 200,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#020617",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null)
      })

    return () => {
      cancelled = true
    }
  }, [payload])

  return payload ? dataUrl : null
}

function PaymentForm({
  form,
  setForm,
  onSubmit,
  onCancel,
  layout,
  mode,
}: {
  form: PaymentFormState
  setForm: Dispatch<SetStateAction<PaymentFormState>>
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
  layout: "modal" | "panel"
  mode: "create" | "edit" | "view"
}) {
  const compact = layout === "modal"
  const isEdit = mode === "edit"
  const isView = mode === "view"
  const labelClass = "text-xs text-slate-400"
  const fieldClass = cn(
    "h-9 border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15",
    isView && "disabled:cursor-default disabled:opacity-100",
  )
  const title = isView
    ? "View Payment Mode"
    : isEdit
      ? "Edit Payment Mode"
      : "New Payment Mode"
  const description = isView
    ? "Account details members see for this channel"
    : isEdit
      ? "Update account details members will use"
      : "Add a deposit or payout channel"
  const canShowQr = isEdit
  const qrDataUrl = usePaymentQr(
    canShowQr ? form.accountName : "",
    canShowQr ? form.accountNumber : "",
  )

  function downloadQr() {
    if (!qrDataUrl) return
    const link = document.createElement("a")
    const safeName = form.accountName.trim().replace(/[^\w.-]+/g, "-") || "payment"
    link.href = qrDataUrl
    link.download = `${safeName}-qr.png`
    link.click()
  }

  return (
    <form
      onSubmit={isView ? (event) => event.preventDefault() : onSubmit}
      className={cn("flex h-full flex-col", layout === "panel" && "min-h-0")}
    >
      <div
        className={cn(
          "border-b border-slate-800",
          compact ? "px-3.5 py-3" : "px-5 py-4",
        )}
      >
        <h2 className="text-sm font-medium text-slate-50 sm:text-base">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">{description}</p>
      </div>

      <div
        className={cn(
          "flex-1 space-y-3",
          compact ? "px-3.5 py-3.5" : "overflow-y-auto px-5 py-4",
        )}
      >
        <div className="space-y-1.5">
          <Label htmlFor={`payment-name-${layout}`} className={labelClass}>
            Display name
          </Label>
          <Input
            id={`payment-name-${layout}`}
            value={form.name}
            readOnly={isView}
            disabled={isView}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
            placeholder="e.g. GCash Business"
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <Label className={labelClass}>Channel type</Label>
          <div className="flex items-center gap-2.5">
            <ModeIcon kind={form.kind} />
            <Select
              value={form.kind}
              disabled={isView}
              onValueChange={(value) => {
                if (!value || isView) return
                setForm((current) => ({
                  ...current,
                  kind: value as PaymentKind,
                }))
              }}
            >
              <SelectTrigger
                className={cn(
                  "h-9 w-full border-slate-700 bg-slate-900 text-sm text-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800",
                  isView && "disabled:cursor-default disabled:opacity-100",
                )}
              >
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent className="border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700">
                {KIND_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="focus:bg-slate-800 focus:text-slate-50"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor={`payment-account-name-${layout}`}
            className={labelClass}
          >
            Account name
          </Label>
          <Input
            id={`payment-account-name-${layout}`}
            value={form.accountName}
            readOnly={isView}
            disabled={isView}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                accountName: event.target.value,
              }))
            }
            placeholder="Registered account holder"
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor={`payment-account-number-${layout}`}
            className={labelClass}
          >
            Account / mobile number
          </Label>
          <Input
            id={`payment-account-number-${layout}`}
            value={form.accountNumber}
            readOnly={isView}
            disabled={isView}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                accountNumber: event.target.value,
              }))
            }
            placeholder="09XX XXX XXXX or bank account"
            className={fieldClass}
          />
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor={`payment-instructions-${layout}`}
            className={labelClass}
          >
            Member instructions
          </Label>
          <Textarea
            id={`payment-instructions-${layout}`}
            value={form.instructions}
            readOnly={isView}
            disabled={isView}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                instructions: event.target.value,
              }))
            }
            placeholder="Short note shown during deposit"
            rows={3}
            className={cn(
              "min-h-16 resize-none border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-400/50 focus-visible:ring-cyan-400/15",
              isView && "disabled:cursor-default disabled:opacity-100",
            )}
          />
        </div>

        {canShowQr && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label className={labelClass}>QR code</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!qrDataUrl}
                onClick={downloadQr}
                className="h-7 border-slate-700 bg-transparent px-2 text-xs text-slate-300 hover:bg-slate-900 hover:text-slate-100 disabled:opacity-40"
              >
                <Download aria-hidden="true" className="size-3.5" />
                Download
              </Button>
            </div>
            <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR code for account name and number"
                  className="size-36 shrink-0 rounded-md bg-white p-1.5"
                />
              ) : (
                <div className="flex size-36 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-700 bg-slate-950/80 px-3 text-center text-xs text-slate-500">
                  Enter account name and number
                </div>
              )}
              <p className="min-w-0 pt-0.5 text-xs leading-relaxed text-slate-500">
                Encodes the account name and account number so members can scan
                payment details.
              </p>
            </div>
          </div>
        )}
      </div>

      <div
        className={cn(
          "mt-auto border-t border-slate-800",
          isView ? "flex" : "grid grid-cols-2 gap-2",
          compact ? "px-3.5 py-3" : "px-5 py-3.5",
        )}
      >
        {isView ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
            onClick={onCancel}
          >
            Close
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-9 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-900 hover:text-slate-100"
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-9 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
            >
              {isEdit ? "Save changes" : "Save"}
            </Button>
          </>
        )}
      </div>
    </form>
  )
}

export default function PaymentPage() {
  const isMdUp = useIsMdUp()
  const [modes, setModes] = useState<PaymentMode[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorIntent, setEditorIntent] = useState<"create" | "edit" | "view">(
    "create",
  )
  const [deletingMode, setDeletingMode] = useState<PaymentMode | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [page, setPage] = useState(1)
  const formMode = editorIntent

  const refreshModes = useCallback(async () => {
    try {
      setModes(await loadPaymentMethods())
      setLoadError(null)
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load payment modes.",
      )
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(refreshModes)
    window.addEventListener(APP_DATA_UPDATED_EVENT, refreshModes)
    window.addEventListener("focus", refreshModes)
    return () => {
      window.removeEventListener(APP_DATA_UPDATED_EVENT, refreshModes)
      window.removeEventListener("focus", refreshModes)
    }
  }, [refreshModes])

  const totalPages = Math.max(1, Math.ceil(modes.length / PAGE_SIZE))
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const activeCount = modes.filter((mode) => mode.status === "active").length

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return modes.slice(start, start + PAGE_SIZE)
  }, [modes, currentPage])

  const listKey = `page-${currentPage}`

  async function setModeActive(id: string, active: boolean) {
    try {
      await setPaymentMethodStatus(id, active ? "active" : "unavailable")
    } catch (error) {
      toast.error("Payment mode could not be updated", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    }
  }

  function openCreate() {
    setEditingId(null)
    setEditorIntent("create")
    setForm(emptyForm)
    setEditorOpen(true)
  }

  function openEdit(mode: PaymentMode) {
    setEditingId(mode.id)
    setEditorIntent("edit")
    setForm(modeToForm(mode))
    setEditorOpen(true)
  }

  function openView(mode: PaymentMode) {
    setEditingId(mode.id)
    setEditorIntent("view")
    setForm(modeToForm(mode))
    setEditorOpen(true)
  }

  function closeEditor() {
    setEditorOpen(false)
    setEditingId(null)
    setEditorIntent("create")
    setForm(emptyForm)
  }

  async function confirmDeleteMode() {
    if (!deletingMode) return
    const removed = deletingMode
    try {
      await deletePaymentMethod(removed.id)
    } catch (error) {
      toast.error("Payment mode could not be deleted", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    setDeletingMode(null)
    if (editingId === removed.id) closeEditor()
    toast.success("Payment mode deleted", {
      description: `"${removed.name}" was removed.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
  }

  async function handlePaymentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (editorIntent === "view") return

    const name = form.name.trim()
    const accountName = form.accountName.trim()
    const accountNumber = form.accountNumber.trim()
    const instructions =
      form.instructions.trim() || "Follow the account details above."
    const missing: string[] = []

    if (!name) missing.push("display name")
    if (!accountName) missing.push("account name")
    if (!accountNumber) missing.push("account / mobile number")

    if (missing.length > 0) {
      toast.error("Incomplete payment details", {
        description: `Please fill in: ${missing.join(", ")}.`,
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }

    if (editingId) {
      const current = modes.find((mode) => mode.id === editingId)
      const unchanged =
        current &&
        current.name === name &&
        current.kind === form.kind &&
        current.accountName === accountName &&
        current.accountNumber === accountNumber &&
        current.instructions === instructions

      if (unchanged) {
        closeEditor()
        return
      }

      try {
        await savePaymentMethod({
          id: editingId,
          name,
          kind: form.kind,
          accountName,
          accountNumber,
          instructions,
          status: current?.status ?? "active",
        })
      } catch (error) {
        toast.error("Payment mode could not be updated", {
          description:
            error instanceof Error ? error.message : "Please try again.",
        })
        return
      }
      await refreshModes()
      closeEditor()
      toast.success("Payment mode updated", {
        description: `"${name}" details were saved.`,
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
      return
    }

    const nextMode: Omit<PaymentMode, "id"> = {
      name,
      kind: form.kind,
      accountName,
      accountNumber,
      instructions,
      status: "active",
    }

    try {
      await savePaymentMethod(nextMode)
      await refreshModes()
    } catch (error) {
      toast.error("Payment mode could not be added", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    }
    closeEditor()
    toast.success("Payment mode added", {
      description: `"${name}" is available for members.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
  }

  return (
    <div className="pay-yaman-grid min-h-[100svh] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand space-y-6">
          <AdminPageBanner page="payment" />
          {loadError ? (
            <p className="text-sm text-rose-300" role="alert">
              Could not load payment modes: {loadError}
              <button
                type="button"
                onClick={() => void refreshModes()}
                className="ml-2 underline"
              >
                Retry
              </button>
            </p>
          ) : null}
          <header className="flex justify-end">
            <Button
              type="button"
              className="h-9 shrink-0 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
              onClick={openCreate}
            >
              <Plus aria-hidden="true" className="size-4" />
              New Payment Mode
            </Button>
          </header>
          <Separator className="bg-slate-800/80" />
        </div>

        {!isMdUp && (
          <Dialog
            open={editorOpen}
            onOpenChange={(open) => {
              if (open) setEditorOpen(true)
              else closeEditor()
            }}
          >
            <DialogContent
              showCloseButton={false}
              onEscapeKeyDown={(event) => {
                if (formMode !== "view") event.preventDefault()
              }}
              onPointerDownOutside={(event) => {
                if (formMode !== "view") event.preventDefault()
              }}
              onInteractOutside={(event) => {
                if (formMode !== "view") event.preventDefault()
              }}
              className="max-h-[min(88svh,36rem)] w-[calc(100%-1.5rem)] gap-0 overflow-y-auto border-0 bg-slate-950 p-0 text-slate-100 ring-1 ring-slate-700/80"
            >
              <DialogHeader className="sr-only">
                <DialogTitle>
                  {formMode === "view"
                    ? "View Payment Mode"
                    : formMode === "edit"
                      ? "Edit Payment Mode"
                      : "New Payment Mode"}
                </DialogTitle>
                <DialogDescription>
                  {formMode === "view"
                    ? "Review payment channel details."
                    : formMode === "edit"
                      ? "Update payment channel details."
                      : "Create a payment channel for members."}
                </DialogDescription>
              </DialogHeader>
              <PaymentForm
                form={form}
                setForm={setForm}
                onSubmit={handlePaymentSubmit}
                onCancel={closeEditor}
                layout="modal"
                mode={formMode}
              />
            </DialogContent>
          </Dialog>
        )}

        <section
          aria-label="Payment modes"
          className="login-enter login-enter-form overflow-hidden rounded-xl bg-slate-950/55 ring-1 ring-slate-800/80 backdrop-blur-sm"
        >
          <div className="flex flex-col gap-1 border-b border-slate-800/80 px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
            <div>
              <h2 className="text-base font-medium text-slate-50">
                Payment choices
              </h2>
              <p className="text-sm text-slate-400">
                {modes.length} modes · {activeCount} active for members
              </p>
            </div>
            <p className="font-mono text-xs tracking-wide text-slate-500 uppercase">
              Channels
            </p>
          </div>

          <Table>
            <TableHeader>
              <TableRow className="border-slate-800/80 hover:bg-transparent">
                <TableHead className="px-4 text-slate-400 sm:px-5">
                  Mode
                </TableHead>
                <TableHead className="hidden text-slate-400 md:table-cell">
                  Type
                </TableHead>
                <TableHead className="hidden text-slate-400 lg:table-cell">
                  Account
                </TableHead>
                <TableHead className="text-slate-400">Status</TableHead>
                <TableHead className="w-12 px-4 text-right text-slate-400 sm:px-5">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody key={listKey}>
              {pageItems.length === 0 ? (
                <TableRow className="members-row-enter border-0 hover:bg-transparent">
                  <TableCell
                    colSpan={5}
                    className="h-32 px-4 text-center align-middle text-sm text-slate-500 sm:px-5"
                  >
                    No payment modes yet. Add one to get started.
                  </TableCell>
                </TableRow>
              ) : (
                pageItems.map((mode, index) => {
                  const isActive = mode.status === "active"

                  return (
                    <TableRow
                      key={mode.id}
                      className={cn(
                        "members-row-enter border-slate-800/80 hover:bg-slate-900/40",
                        !isActive && "bg-slate-950/30",
                      )}
                      style={{ animationDelay: `${index * 45}ms` }}
                    >
                      <TableCell
                        className={cn(
                          "px-4 py-3 transition-opacity duration-200 sm:px-5 lg:py-5",
                          !isActive && "opacity-40",
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <ModeIcon kind={mode.kind} />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-50">
                              {mode.name}
                            </p>
                            <p className="truncate font-mono text-xs text-slate-500 tabular-nums">
                              {mode.accountNumber}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell
                        className={cn(
                          "hidden text-sm text-slate-300 transition-opacity duration-200 md:table-cell",
                          !isActive && "opacity-40",
                        )}
                      >
                        {kindLabel(mode.kind)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "hidden transition-opacity duration-200 lg:table-cell",
                          !isActive && "opacity-40",
                        )}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate text-sm text-slate-200">
                            {mode.accountName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {mode.instructions}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={isActive}
                            onCheckedChange={(checked) =>
                              setModeActive(mode.id, checked)
                            }
                            size="sm"
                            aria-label={`${mode.name}: ${isActive ? "Active" : "Off"}`}
                          />
                          <span
                            className={cn(
                              "w-[4.75rem] text-xs transition-colors duration-200",
                              isActive ? "text-slate-500" : "text-slate-600",
                            )}
                          >
                            {isActive ? "Active" : "Off"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 text-right sm:px-5">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon-sm"
                              aria-label={`${mode.name} actions`}
                              className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                            >
                              <MoreHorizontal
                                aria-hidden="true"
                                className="size-4"
                              />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="min-w-36 border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700"
                          >
                            <DropdownMenuItem
                              className="gap-2 focus:bg-slate-800 focus:text-slate-50"
                              onSelect={() => openView(mode)}
                            >
                              <Eye aria-hidden="true" className="size-3.5" />
                              View
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="gap-2 focus:bg-slate-800 focus:text-slate-50"
                              onSelect={() => openEdit(mode)}
                            >
                              <Pencil aria-hidden="true" className="size-3.5" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              className="gap-2"
                              onSelect={() => setDeletingMode(mode)}
                            >
                              <Trash2 aria-hidden="true" className="size-3.5" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>

          <div className="flex flex-col gap-3 border-t border-slate-800/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-xs text-slate-500 tabular-nums">
              Page {currentPage} of {totalPages} · {PAGE_SIZE} per page
            </p>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1 || modes.length === 0}
                aria-label="Previous page"
                className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
              >
                <ChevronLeft aria-hidden="true" className="size-3.5" />
                Prev
              </Button>
              {Array.from({ length: totalPages }, (_, index) => {
                const pageNumber = index + 1
                const isActive = pageNumber === currentPage
                return (
                  <Button
                    key={pageNumber}
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    disabled={modes.length === 0}
                    aria-label={`Page ${pageNumber}`}
                    aria-current={isActive ? "page" : undefined}
                    className={
                      isActive
                        ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-200 hover:bg-cyan-400/20 hover:text-cyan-100"
                        : "border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                    }
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </Button>
                )
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages || modes.length === 0}
                aria-label="Next page"
                className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
                onClick={() =>
                  setPage(Math.min(totalPages, currentPage + 1))
                }
              >
                Next
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </div>
        </section>

        {isMdUp && (
          <Sheet
            open={editorOpen}
            onOpenChange={(open) => {
              if (open) setEditorOpen(true)
              else closeEditor()
            }}
          >
            <SheetContent
              side="right"
              showCloseButton={false}
              onEscapeKeyDown={(event) => {
                if (formMode !== "view") event.preventDefault()
              }}
              onPointerDownOutside={(event) => {
                if (formMode !== "view") event.preventDefault()
              }}
              onInteractOutside={(event) => {
                if (formMode !== "view") event.preventDefault()
              }}
              className="w-full gap-0 border-l border-slate-800 bg-slate-950 p-0 text-slate-100 sm:max-w-md"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>
                  {formMode === "view"
                    ? "View Payment Mode"
                    : formMode === "edit"
                      ? "Edit Payment Mode"
                      : "New Payment Mode"}
                </SheetTitle>
                <SheetDescription>
                  {formMode === "view"
                    ? "Review payment channel details."
                    : formMode === "edit"
                      ? "Update payment channel details."
                      : "Create a payment channel for members."}
                </SheetDescription>
              </SheetHeader>
              <PaymentForm
                form={form}
                setForm={setForm}
                onSubmit={handlePaymentSubmit}
                onCancel={closeEditor}
                layout="panel"
                mode={formMode}
              />
            </SheetContent>
          </Sheet>
        )}

        <AlertDialog
          open={deletingMode !== null}
          onOpenChange={(open) => {
            if (!open) setDeletingMode(null)
          }}
        >
          <AlertDialogContent className="border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-slate-50">
                Delete payment mode?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400">
                {deletingMode
                  ? `"${deletingMode.name}" will be removed. This cannot be undone.`
                  : "This payment mode will be removed."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="border-slate-800 bg-slate-900/60">
              <AlertDialogCancel className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                className="bg-rose-500 text-white hover:bg-rose-400"
                onClick={confirmDeleteMode}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
