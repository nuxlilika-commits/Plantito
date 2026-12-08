"use client"

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { cn } from "cn"
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react"
import { PaymentModeIcon } from "@/components/payment-mode-icon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  paymentKindLabel,
  type PaymentMode,
} from "@/lib/mock/payment-modes"

/** Matches measured desktop payment row height (`py-3` / `lg:py-5` + content). */
const ROW_HEIGHT_PX = 81
const MIN_PAGE_SIZE = 5

function compareModeOrder(left: PaymentMode[], right: PaymentMode[]) {
  if (left.length !== right.length) return false
  return left.every((mode, index) => mode.id === right[index]?.id)
}

function moveModeToIndex(
  modes: PaymentMode[],
  sourceId: string,
  insertAt: number,
) {
  const from = modes.findIndex((mode) => mode.id === sourceId)
  if (from < 0) return modes
  const next = [...modes]
  const [moved] = next.splice(from, 1)
  if (!moved) return modes
  const clamped = Math.max(0, Math.min(insertAt, next.length))
  next.splice(clamped, 0, moved)
  return next
}

function insertIndexFromPointer(
  container: HTMLElement,
  clientY: number,
  draggingId: string,
) {
  const rows = Array.from(
    container.querySelectorAll<HTMLElement>("[data-payment-row-id]"),
  ).filter((row) => row.dataset.paymentRowId !== draggingId)

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]
    if (!row) continue
    const rect = row.getBoundingClientRect()
    if (clientY < rect.top + rect.height / 2) return index
  }
  return rows.length
}

function LoadingRows() {
  return (
    <>
      {Array.from({ length: 4 }, (_, index) => (
        <TableRow
          key={`loading-${index}`}
          className="border-slate-800/80 hover:bg-transparent"
        >
          <TableCell colSpan={5} className="px-4 py-4 sm:px-5">
            <div className="flex items-center gap-3">
              <div className="size-9 animate-pulse rounded-lg bg-slate-800/80" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-36 max-w-full animate-pulse rounded bg-slate-800/80" />
                <div className="h-3 w-24 max-w-[50%] animate-pulse rounded bg-slate-800/60" />
              </div>
              <div className="h-5 w-16 animate-pulse rounded bg-slate-800/70" />
            </div>
          </TableCell>
        </TableRow>
      ))}
    </>
  )
}

export function PaymentModesSection(props: {
  modes: PaymentMode[]
  hasLoaded: boolean
  statusBusyId: string | null
  reorderBusy: boolean
  onCreate: () => void
  onView: (mode: PaymentMode) => void
  onEdit: (mode: PaymentMode) => void
  onDelete: (mode: PaymentMode) => void
  onToggleStatus: (mode: PaymentMode, active: boolean) => void
  onReorder: (orderedIds: string[]) => Promise<void>
}) {
  const {
    modes,
    hasLoaded,
    statusBusyId,
    reorderBusy,
    onCreate,
    onView,
    onEdit,
    onDelete,
    onToggleStatus,
    onReorder,
  } = props

  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(MIN_PAGE_SIZE)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [previewModes, setPreviewModes] = useState<PaymentMode[] | null>(null)
  const [dragGhost, setDragGhost] = useState<{
    name: string
    x: number
    y: number
  } | null>(null)

  const tableListRef = useRef<HTMLElement | null>(null)
  const tableViewportRef = useRef<HTMLDivElement | null>(null)
  const dragBaselineRef = useRef<PaymentMode[]>([])
  const draggingIdRef = useRef<string | null>(null)
  const previewIndexRef = useRef<number | null>(null)
  const previewModesRef = useRef<PaymentMode[] | null>(null)

  const orderedModes = useMemo(
    () =>
      [...modes].sort((left, right) => {
        if (left.sortOrder !== right.sortOrder) {
          return left.sortOrder - right.sortOrder
        }
        return left.name.localeCompare(right.name)
      }),
    [modes],
  )

  const displayModes = previewModes ?? orderedModes
  const reorderActive = draggingId != null
  const filtersLocked = reorderActive || reorderBusy

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return displayModes.filter((mode) => {
      if (!q) return true
      return (
        mode.name.toLowerCase().includes(q) ||
        mode.accountName.toLowerCase().includes(q) ||
        mode.accountNumber.toLowerCase().includes(q) ||
        paymentKindLabel(mode.kind).toLowerCase().includes(q) ||
        mode.instructions.toLowerCase().includes(q)
      )
    })
  }, [displayModes, query])

  const filtersClear = !query.trim()
  // Show the full list while filters are clear so drag-reorder keeps global order.
  const paginate = !filtersClear
  const totalPages = paginate
    ? Math.max(1, Math.ceil(filtered.length / pageSize))
    : 1
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const pageItems = useMemo(() => {
    if (!paginate) return filtered
    const start = (currentPage - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, currentPage, pageSize, paginate])

  const listKey = `${query.trim().toLowerCase()}|${currentPage}|${paginate}|${pageSize}`

  useEffect(() => {
    const node = tableViewportRef.current
    if (!node || typeof ResizeObserver === "undefined") return

    const updatePageSize = () => {
      const thead = node.querySelector("thead")
      const theadHeight = thead?.getBoundingClientRect().height ?? 40
      const available = node.clientHeight - theadHeight
      const next = Math.max(
        MIN_PAGE_SIZE,
        Math.floor(available / ROW_HEIGHT_PX),
      )
      setPageSize((prev) => (prev === next ? prev : next))
    }

    const observer = new ResizeObserver(updatePageSize)
    observer.observe(node)
    updatePageSize()
    return () => observer.disconnect()
  }, [])

  function clearReorderVisuals() {
    draggingIdRef.current = null
    previewIndexRef.current = null
    previewModesRef.current = null
    dragBaselineRef.current = []
    document.body.classList.remove("payment-reorder-dragging")
    setDraggingId(null)
    setPreviewModes(null)
    setDragGhost(null)
  }

  function previewReorderAtPointer(clientY: number) {
    const id = draggingIdRef.current
    const list = tableListRef.current
    if (!id || !list) return

    const insertAt = insertIndexFromPointer(list, clientY, id)
    if (insertAt === previewIndexRef.current) return

    const next = moveModeToIndex(dragBaselineRef.current, id, insertAt)
    previewIndexRef.current = insertAt
    previewModesRef.current = next
    setPreviewModes(next)
  }

  async function commitReorder(nextModes: PaymentMode[]) {
    const withOrder = nextModes.map((mode, index) => ({
      ...mode,
      sortOrder: (index + 1) * 10,
    }))
    if (compareModeOrder(withOrder, orderedModes)) {
      clearReorderVisuals()
      return
    }

    clearReorderVisuals()
    try {
      await onReorder(withOrder.map((mode) => mode.id))
    } catch {
      // Caller shows toast and may refresh.
    }
  }

  function handleReorderPointerDown(
    modeId: string,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (reorderBusy || !filtersClear) return
    event.preventDefault()

    const baseline = orderedModes
    const startIndex = baseline.findIndex((mode) => mode.id === modeId)
    const mode = baseline[startIndex]
    if (!mode || startIndex < 0) return

    dragBaselineRef.current = baseline
    draggingIdRef.current = modeId
    previewIndexRef.current = startIndex
    previewModesRef.current = baseline
    setDraggingId(modeId)
    setPreviewModes(baseline)
    setDragGhost({
      name: mode.name,
      x: event.clientX,
      y: event.clientY,
    })

    const pointerId = event.pointerId
    document.body.classList.add("payment-reorder-dragging")
    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      if (draggingIdRef.current == null) return
      previewReorderAtPointer(moveEvent.clientY)
      setDragGhost({
        name: mode.name,
        x: moveEvent.clientX,
        y: moveEvent.clientY,
      })
    }
    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      const next = previewModesRef.current ?? dragBaselineRef.current
      void commitReorder(next)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
  }

  const canDragReorder =
    !reorderBusy &&
    filtersClear &&
    hasLoaded &&
    modes.length > 1

  return (
    <div className="login-enter login-enter-form flex min-h-0 flex-1 flex-col">
    <section
      ref={tableListRef}
      aria-label="Payment modes"
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-slate-950/55 ring-1 ring-slate-800/80 backdrop-blur-sm transition-[box-shadow,ring-color] duration-150",
        reorderActive &&
          "select-none ring-lime-400/35 shadow-[0_0_0_1px_rgb(163_230_53_/_0.14)]",
      )}
    >
      <div className="flex shrink-0 flex-col gap-3 border-b border-slate-800/80 px-4 py-4 sm:px-5">
        <div className="flex w-full items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-500"
            />
            <Input
              value={query}
              disabled={filtersLocked}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Search name, account, or type"
              className="h-9 border-slate-700 bg-slate-900/60 pr-3 pl-9 text-slate-100 placeholder:text-slate-500 focus-visible:border-slate-700 focus-visible:ring-0"
              aria-label="Search payment modes"
            />
          </div>
          <Button
            type="button"
            className="ml-auto h-9 shrink-0 bg-lime-400 font-medium text-slate-950 hover:bg-lime-300"
            onClick={onCreate}
          >
            <Plus aria-hidden="true" className="size-4" />
            New Payment Mode
          </Button>
        </div>

        {!canDragReorder && hasLoaded && modes.length > 1 ? (
          <p className="text-xs text-slate-500">
            Clear search to drag-reorder channels for members.
          </p>
        ) : null}
      </div>

      <div ref={tableViewportRef} className="min-h-0 flex-1 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="border-slate-800/80 hover:bg-transparent">
            <TableHead className="px-4 text-slate-400 sm:px-5">Mode</TableHead>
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
          {!hasLoaded ? (
            <LoadingRows />
          ) : pageItems.length === 0 ? (
            <TableRow className="members-row-enter border-0 hover:bg-transparent">
              <TableCell
                colSpan={5}
                className="h-32 px-4 text-center align-middle text-sm text-slate-500 sm:px-5"
              >
                {modes.length === 0
                  ? "No payment modes yet. Add one to get started."
                  : "No payment modes match this search."}
              </TableCell>
            </TableRow>
          ) : (
            pageItems.map((mode, index) => {
              const isActive = mode.status === "active"
              const isDragging = draggingId === mode.id
              const statusBusy = statusBusyId === mode.id

              return (
                <TableRow
                  key={mode.id}
                  data-payment-row-id={mode.id}
                  data-dragging={isDragging ? "true" : undefined}
                  tabIndex={0}
                  aria-label={`View ${mode.name}`}
                  className={cn(
                    "border-slate-800/80",
                    !reorderActive &&
                      "members-row-enter cursor-pointer hover:bg-slate-900/40",
                    !isActive && "bg-slate-950/30",
                    isDragging && "relative z-10 opacity-60",
                  )}
                  style={{
                    animationDelay: reorderActive ? "0ms" : `${index * 45}ms`,
                  }}
                  onClick={() => {
                    if (reorderActive || reorderBusy) return
                    onView(mode)
                  }}
                  onKeyDown={(event) => {
                    if (reorderActive || reorderBusy) return
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      onView(mode)
                    }
                  }}
                >
                  <TableCell
                    className={cn(
                      "px-4 py-3 transition-opacity duration-200 sm:px-5 lg:py-5",
                      !isActive && "opacity-40",
                    )}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        title={
                          canDragReorder
                            ? "Drag to reorder"
                            : "Clear filters to reorder"
                        }
                        aria-label={`Drag to reorder ${mode.name}`}
                        disabled={!canDragReorder}
                        onClick={(event) => event.stopPropagation()}
                        onPointerDown={(event) => {
                          event.stopPropagation()
                          if (!canDragReorder || event.button !== 0) return
                          handleReorderPointerDown(mode.id, event)
                        }}
                        className={cn(
                          "inline-flex size-8 shrink-0 touch-none items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40",
                          canDragReorder && "cursor-grab",
                        )}
                      >
                        <GripVertical
                          aria-hidden="true"
                          className="size-4"
                        />
                      </button>
                      <PaymentModeIcon kind={mode.kind} size="md" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-50">
                          {mode.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 tabular-nums">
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
                    {paymentKindLabel(mode.kind)}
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
                  <TableCell
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={isActive}
                        disabled={statusBusy || reorderBusy}
                        onCheckedChange={(checked) =>
                          onToggleStatus(mode, checked)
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
                        {statusBusy ? "Saving…" : isActive ? "Active" : "Off"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell
                    className="px-4 text-right sm:px-5"
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={reorderBusy}
                        aria-label={`Edit ${mode.name}`}
                        className="text-slate-400 hover:bg-transparent hover:text-slate-100"
                        onClick={() => onEdit(mode)}
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={reorderBusy}
                        aria-label={`Delete ${mode.name}`}
                        className="text-rose-300/80 hover:bg-transparent hover:text-rose-200"
                        onClick={() => onDelete(mode)}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )
            })
          )}
          {hasLoaded && pageItems.length > 0
            ? Array.from(
                { length: Math.max(0, pageSize - pageItems.length) },
                (_, index) => (
                  <TableRow
                    key={`payment-pad-${index}`}
                    className="border-0 hover:bg-transparent"
                  >
                    <TableCell
                      colSpan={5}
                      className="h-[81px] px-4 py-2 sm:px-5"
                    />
                  </TableRow>
                ),
              )
            : null}
        </TableBody>
      </Table>
      </div>
    </section>

      <nav
        aria-label="Payment mode pages"
        className="mt-3 flex shrink-0 flex-col gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-xs text-slate-500 tabular-nums">
          Page {currentPage} of {totalPages} · {pageSize} per page
        </p>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 1 || filtered.length === 0 || reorderBusy}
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
                disabled={filtered.length === 0 || reorderBusy}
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
            disabled={
              currentPage >= totalPages || filtered.length === 0 || reorderBusy
            }
            aria-label="Next page"
            className="border-slate-700 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40"
            onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
          >
            Next
            <ChevronRight aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      </nav>

      {dragGhost ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg ring-1 ring-slate-700"
          style={{
            left: dragGhost.x + 16,
            top: dragGhost.y + 12,
          }}
        >
          {dragGhost.name}
        </div>
      ) : null}
    </div>
  )
}
