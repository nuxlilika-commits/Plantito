"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { AdminPageBanner } from "@/components/admin/admin-page-banner"
import {
  emptyPaymentForm,
  PaymentForm,
  type PaymentFormState,
} from "@/components/admin/payment/payment-form"
import { PaymentModeDetail } from "@/components/admin/payment/payment-mode-detail"
import { PaymentModesSection } from "@/components/admin/payment/payment-modes-section"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { PaymentMode } from "@/lib/mock/payment-modes"
import { validatePaymentAccountNumber } from "@/lib/payment/validate-account"
import {
  APP_DATA_UPDATED_EVENT,
  deletePaymentMethod,
  loadPaymentMethods,
  reorderPaymentMethods,
  savePaymentMethod,
  setPaymentMethodStatus,
  uploadPaymentQrImage,
} from "@/lib/supabase/data"

function modeToForm(mode: PaymentMode): PaymentFormState {
  return {
    name: mode.name,
    kind: mode.kind,
    accountName: mode.accountName,
    accountNumber: mode.accountNumber,
    instructions: mode.instructions,
    qrImageUrl: mode.qrImageUrl,
    qrFile: null,
  }
}

export default function PaymentPage() {
  const [modes, setModes] = useState<PaymentMode[]>([])
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editorIntent, setEditorIntent] = useState<"create" | "edit" | "view">(
    "create",
  )
  const [deletingMode, setDeletingMode] = useState<PaymentMode | null>(null)
  const [form, setForm] = useState(emptyPaymentForm)
  const [submitting, setSubmitting] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null)
  const [reorderBusy, setReorderBusy] = useState(false)
  const formMode = editorIntent

  const refreshModes = useCallback(async () => {
    try {
      setModes(await loadPaymentMethods())
      setLoadError(null)
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load payment modes.",
      )
    } finally {
      setHasLoaded(true)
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

  async function setModeActive(mode: PaymentMode, active: boolean) {
    const nextStatus = active ? "active" : "unavailable"
    if (mode.status === nextStatus) return

    const previous = modes
    setModes((current) =>
      current.map((item) =>
        item.id === mode.id ? { ...item, status: nextStatus } : item,
      ),
    )
    setStatusBusyId(mode.id)
    try {
      await setPaymentMethodStatus(mode.id, nextStatus)
    } catch (error) {
      setModes(previous)
      toast.error("Payment mode could not be updated", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
    } finally {
      setStatusBusyId(null)
    }
  }

  function openCreate() {
    setEditingId(null)
    setEditorIntent("create")
    setForm(emptyPaymentForm)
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
    setForm(emptyPaymentForm)
    setSubmitting(false)
  }

  async function confirmDeleteMode() {
    if (!deletingMode) return
    const removed = deletingMode
    setDeleteBusy(true)
    try {
      await deletePaymentMethod(removed.id)
    } catch (error) {
      toast.error("Payment mode could not be deleted", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      return
    } finally {
      setDeleteBusy(false)
    }
    setDeletingMode(null)
    if (editingId === removed.id) closeEditor()
    toast.success("Payment mode deleted", {
      description: `"${removed.name}" was removed.`,
      className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
    })
  }

  async function handleReorder(orderedIds: string[]) {
    const previous = modes
    setModes((current) => {
      const byId = new Map(current.map((mode) => [mode.id, mode]))
      return orderedIds
        .map((id, index) => {
          const mode = byId.get(id)
          return mode ? { ...mode, sortOrder: (index + 1) * 10 } : null
        })
        .filter((mode): mode is PaymentMode => mode != null)
    })
    setReorderBusy(true)
    try {
      await reorderPaymentMethods(orderedIds)
    } catch (error) {
      setModes(previous)
      toast.error("Could not reorder payment modes", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      })
      throw error
    } finally {
      setReorderBusy(false)
    }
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

    const accountError = validatePaymentAccountNumber(form.kind, accountNumber)
    if (accountError) {
      toast.error("Check account / mobile number", {
        description: accountError,
        className: "!bg-slate-700 !text-slate-100 !border-0 !opacity-100",
      })
      return
    }

    setSubmitting(true)
    try {
      let qrImageUrl = form.qrImageUrl
      if (form.qrFile) {
        qrImageUrl = await uploadPaymentQrImage(form.qrFile)
      }

      if (editingId) {
        const current = modes.find((mode) => mode.id === editingId)
        const unchanged =
          current &&
          current.name === name &&
          current.kind === form.kind &&
          current.accountName === accountName &&
          current.accountNumber === accountNumber &&
          current.instructions === instructions &&
          current.qrImageUrl === qrImageUrl &&
          !form.qrFile

        if (unchanged) {
          closeEditor()
          return
        }

        await savePaymentMethod({
          id: editingId,
          name,
          kind: form.kind,
          accountName,
          accountNumber,
          instructions,
          status: current?.status ?? "active",
          qrImageUrl,
        })
        await refreshModes()
        closeEditor()
        toast.success("Payment mode updated", {
          description: `"${name}" details were saved.`,
          className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
        })
        return
      }

      await savePaymentMethod({
        name,
        kind: form.kind,
        accountName,
        accountNumber,
        instructions,
        status: "active",
        qrImageUrl,
      })
      await refreshModes()
      closeEditor()
      toast.success("Payment mode added", {
        description: `"${name}" is available for members.`,
        className: "!bg-lime-400 !text-slate-950 !border-0 !opacity-100",
      })
    } catch (error) {
      toast.error(
        editingId
          ? "Payment mode could not be updated"
          : "Payment mode could not be added",
        {
          description:
            error instanceof Error ? error.message : "Please try again.",
        },
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="pay-yaman-grid flex h-full min-h-0 flex-col text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-900/80"
      />

      <div className="relative z-10 mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col gap-8 px-3 py-10 sm:px-4 lg:px-6">
        <div className="login-enter login-enter-brand shrink-0 space-y-6">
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
        </div>

        <Dialog
          open={editorOpen}
          onOpenChange={(open) => {
            if (open) setEditorOpen(true)
            else if (!submitting) closeEditor()
          }}
        >
          <DialogContent
            showCloseButton={false}
            onEscapeKeyDown={(event) => {
              if (formMode !== "view" || submitting) event.preventDefault()
            }}
            onPointerDownOutside={(event) => {
              if (formMode !== "view" || submitting) event.preventDefault()
            }}
            onInteractOutside={(event) => {
              if (formMode !== "view" || submitting) event.preventDefault()
            }}
            overlayClassName="bg-black/70 supports-backdrop-filter:backdrop-blur-sm"
            className="flex max-h-[min(92svh,44rem)] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden border-0 bg-slate-950 p-0 text-slate-100 ring-1 ring-slate-700/80 sm:max-w-2xl"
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
            {formMode === "view" ? (
              <PaymentModeDetail
                name={form.name}
                kind={form.kind}
                accountName={form.accountName}
                accountNumber={form.accountNumber}
                instructions={form.instructions}
                qrImageUrl={form.qrImageUrl}
                onClose={closeEditor}
              />
            ) : (
              <PaymentForm
                form={form}
                setForm={setForm}
                onSubmit={handlePaymentSubmit}
                onCancel={closeEditor}
                mode={formMode}
                submitting={submitting}
              />
            )}
          </DialogContent>
        </Dialog>

        <PaymentModesSection
          modes={modes}
          hasLoaded={hasLoaded}
          statusBusyId={statusBusyId}
          reorderBusy={reorderBusy}
          onCreate={openCreate}
          onView={openView}
          onEdit={openEdit}
          onDelete={setDeletingMode}
          onToggleStatus={(mode, active) => void setModeActive(mode, active)}
          onReorder={handleReorder}
        />

        <AlertDialog
          open={deletingMode !== null}
          onOpenChange={(open) => {
            if (!open && !deleteBusy) setDeletingMode(null)
          }}
        >
          <AlertDialogContent
            overlayClassName="bg-black/70 supports-backdrop-filter:backdrop-blur-sm"
            className="border-0 bg-slate-950 text-slate-100 ring-1 ring-slate-700"
          >
            <AlertDialogHeader>
              <AlertDialogTitle className="text-slate-50">
                Delete payment mode?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400">
                {deletingMode
                  ? `"${deletingMode.name}" will be removed. Modes with pending deposits cannot be deleted.`
                  : "This payment mode will be removed."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="border-slate-800 bg-slate-900/60">
              <AlertDialogCancel
                disabled={deleteBusy}
                className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-slate-100"
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={deleteBusy}
                className="bg-rose-500 text-white hover:bg-rose-400"
                onClick={(event) => {
                  event.preventDefault()
                  void confirmDeleteMode()
                }}
              >
                {deleteBusy ? "Deleting…" : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
