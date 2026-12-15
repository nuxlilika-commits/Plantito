"use client"

import { useMemo, useState } from "react"
import { Minus, Plus, RotateCcw, X } from "lucide-react"
import {
  TransformComponent,
  TransformWrapper,
  useControls,
} from "react-zoom-pan-pinch"

import { MemberAvatar } from "@/components/user/member-avatar"
import type { ReferralInvitee } from "@/lib/supabase/data"
import { cn } from "cn"

const pesoFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
})

const joinedFormatter = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

type TreeNode = {
  id: string
  displayName: string
  username: string
  avatarUrl: string | null
  joinedAt: string | null
  level: number | null
  earnedAmount: number
  claimedAmount: number
  isDirect: boolean
  isRoot?: boolean
  children: TreeNode[]
}

function buildTree(
  invitees: ReferralInvitee[],
  rootUsername: string,
  rootDisplayName: string,
  rootAvatarUrl: string | null,
): TreeNode {
  const byId = new Map<string, TreeNode>()

  for (const invitee of invitees) {
    byId.set(invitee.userId, {
      id: invitee.userId,
      displayName: invitee.displayName,
      username: invitee.username,
      avatarUrl: invitee.avatarUrl,
      joinedAt: invitee.joinedAt,
      level: invitee.level,
      earnedAmount: invitee.earnedAmount,
      claimedAmount: invitee.claimedAmount,
      isDirect: invitee.isDirect,
      children: [],
    })
  }

  const roots: TreeNode[] = []
  const inviteeIds = new Set(invitees.map((item) => item.userId))

  for (const invitee of invitees) {
    const node = byId.get(invitee.userId)
    if (!node) continue

    const parentId = invitee.referredById
    const parentInTree =
      parentId != null && inviteeIds.has(parentId) ? byId.get(parentId) : null

    if (parentInTree && parentId !== invitee.userId) {
      parentInTree.children.push(node)
    } else {
      roots.push(node)
    }
  }

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.displayName.localeCompare(b.displayName))
    for (const child of nodes) sortNodes(child.children)
  }
  sortNodes(roots)

  return {
    id: "__root__",
    displayName: rootDisplayName || "You",
    username: rootUsername,
    avatarUrl: rootAvatarUrl,
    joinedAt: null,
    level: 0,
    earnedAmount: 0,
    claimedAmount: 0,
    isDirect: false,
    isRoot: true,
    children: roots,
  }
}

function countDescendants(node: TreeNode): number {
  return node.children.reduce(
    (sum, child) => sum + 1 + countDescendants(child),
    0,
  )
}

function firstName(name: string) {
  const part = name.trim().split(/\s+/)[0]
  return part || name
}

function OrgPerson({
  node,
  selected,
  onSelect,
}: {
  node: TreeNode
  selected: boolean
  onSelect: (node: TreeNode) => void
}) {
  const label = node.isRoot ? "You" : firstName(node.displayName)
  const amountLabel = node.isRoot
    ? null
    : pesoFormatter.format(Math.round(node.earnedAmount))

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        onSelect(node)
      }}
      onPointerDown={(event) => event.stopPropagation()}
      className={cn(
        "org-person relative z-[1] flex w-[4.5rem] flex-col items-center gap-0.5 rounded-sm outline-none transition-opacity",
        selected ? "opacity-100" : "opacity-90 hover:opacity-100",
      )}
      aria-pressed={selected}
      aria-label={
        amountLabel
          ? `${node.displayName}, @${node.username}, ${amountLabel}`
          : `${node.displayName}, @${node.username}`
      }
    >
      <MemberAvatar
        name={node.displayName}
        src={node.avatarUrl}
        fallback="initials"
        className={cn(
          "size-11 ring-2 shadow-[0_1px_3px_rgba(16,23,15,0.2)]",
          selected
            ? "ring-lime-400"
            : node.isRoot
              ? "ring-lime-400/70"
              : "ring-white",
        )}
        fallbackClassName="text-[11px]"
      />
      <p
        className={cn(
          "w-full truncate text-center text-[11px] font-semibold leading-tight text-slate-50",
          (node.isRoot || selected) && "text-lime-700",
        )}
        title={`@${node.username}`}
      >
        {label}
      </p>
      {amountLabel ? (
        <p
          className={cn(
            "w-full truncate text-center text-[10px] font-semibold tabular-nums leading-tight",
            node.earnedAmount > 0 ? "text-lime-700" : "text-slate-500",
          )}
        >
          {amountLabel}
        </p>
      ) : null}
    </button>
  )
}

function OrgBranch({
  node,
  isRootBranch = false,
  selectedId,
  onSelect,
}: {
  node: TreeNode
  isRootBranch?: boolean
  selectedId: string | null
  onSelect: (node: TreeNode) => void
}) {
  const hasChildren = node.children.length > 0

  return (
    <li
      className={cn(
        "relative flex flex-col items-center",
        !isRootBranch && "pt-4",
        !isRootBranch &&
          "before:absolute before:top-0 before:left-1/2 before:h-4 before:w-px before:-translate-x-1/2 before:bg-[#d1d5db] before:content-['']",
        !isRootBranch &&
          "after:absolute after:top-0 after:right-0 after:left-0 after:h-px after:bg-[#d1d5db] after:content-['']",
        !isRootBranch && "first:after:left-1/2",
        !isRootBranch && "last:after:right-1/2",
        !isRootBranch && "only:after:hidden",
      )}
    >
      <OrgPerson
        node={node}
        selected={selectedId === node.id}
        onSelect={onSelect}
      />

      {hasChildren ? (
        <>
          <div aria-hidden className="h-4 w-px shrink-0 bg-[#d1d5db]" />
          <ul className="flex items-start justify-center">
            {node.children.map((child) => (
              <OrgBranch
                key={child.id}
                node={child}
                selectedId={selectedId}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </>
      ) : null}
    </li>
  )
}

function CanvasControls() {
  const { zoomIn, zoomOut, resetTransform } = useControls()

  return (
    <div className="absolute top-2 right-2 z-10 flex gap-1">
      <button
        type="button"
        onClick={() => zoomIn()}
        aria-label="Zoom in"
        className="inline-flex size-8 items-center justify-center border border-[#d1d5db] bg-white text-slate-50 shadow-sm transition-colors hover:bg-[#f4f7f0]"
      >
        <Plus className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => zoomOut()}
        aria-label="Zoom out"
        className="inline-flex size-8 items-center justify-center border border-[#d1d5db] bg-white text-slate-50 shadow-sm transition-colors hover:bg-[#f4f7f0]"
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => resetTransform()}
        aria-label="Reset view"
        className="inline-flex size-8 items-center justify-center border border-[#d1d5db] bg-white text-slate-50 shadow-sm transition-colors hover:bg-[#f4f7f0]"
      >
        <RotateCcw className="size-3.5" aria-hidden />
      </button>
    </div>
  )
}

function MemberDetailPanel({
  node,
  onClose,
}: {
  node: TreeNode
  onClose: () => void
}) {
  const downline = countDescendants(node)
  const joinedLabel = (() => {
    if (!node.joinedAt) return null
    const date = new Date(node.joinedAt)
    if (Number.isNaN(date.getTime())) return null
    return joinedFormatter.format(date)
  })()

  const relation = node.isRoot
    ? null
    : node.isDirect
      ? "Direct invite"
      : node.level != null
        ? `Level ${node.level}`
        : "Network"

  const metaParts = [
    relation,
    joinedLabel ? `Joined ${joinedLabel}` : null,
    downline > 0
      ? `${downline} in downline`
      : node.isRoot
        ? null
        : "No downline",
  ].filter(Boolean)

  const unclaimed = Math.max(0, node.earnedAmount - node.claimedAmount)
  const earningsLabel = node.isRoot
    ? null
    : node.earnedAmount <= 0
      ? "No earnings from them yet"
      : unclaimed > 0
        ? `${pesoFormatter.format(node.earnedAmount)} earned · ${pesoFormatter.format(unclaimed)} left to claim`
        : `${pesoFormatter.format(node.earnedAmount)} earned`

  return (
    <aside
      aria-label="Member details"
      className="border border-[#d1d5db] bg-white p-3.5 shadow-[0_4px_14px_rgba(15,23,42,0.06)]"
    >
      <div className="flex items-start gap-3">
        <MemberAvatar
          name={node.displayName}
          src={node.avatarUrl}
          fallback="initials"
          className="size-12 shrink-0 ring-2 ring-white shadow-[0_1px_3px_rgba(16,23,15,0.2)]"
          fallbackClassName="text-sm"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-slate-50">
                {node.isRoot ? "You" : node.displayName}
              </p>
              <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                @{node.username}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close member details"
              className="inline-flex size-8 shrink-0 items-center justify-center text-slate-500 transition-colors hover:bg-[#f4f7f0] hover:text-slate-50"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          {node.isRoot ? (
            <p className="mt-2 text-sm text-slate-500">
              {node.children.length} direct · {downline} in your network
            </p>
          ) : (
            <div className="mt-2 space-y-1">
              {metaParts.length > 0 ? (
                <p className="text-sm text-slate-500">{metaParts.join(" · ")}</p>
              ) : null}
              {earningsLabel ? (
                <p
                  className={cn(
                    "text-sm font-semibold",
                    node.earnedAmount > 0 ? "text-lime-700" : "text-slate-500",
                  )}
                >
                  {earningsLabel}
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}

export function ReferralNetworkTree({
  invitees,
  rootUsername,
  rootDisplayName = "You",
  rootAvatarUrl = null,
}: {
  invitees: ReferralInvitee[]
  rootUsername: string
  rootDisplayName?: string
  rootAvatarUrl?: string | null
}) {
  const [selected, setSelected] = useState<TreeNode | null>(null)

  const tree = useMemo(
    () => buildTree(invitees, rootUsername, rootDisplayName, rootAvatarUrl),
    [invitees, rootUsername, rootDisplayName, rootAvatarUrl],
  )

  return (
    <div className="space-y-3">
      <div
        aria-label="Referral organization chart"
        className="relative h-[min(40rem,72vh)] overflow-hidden border border-[#d1d5db] bg-white shadow-[0_4px_14px_rgba(15,23,42,0.06)]"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(209,213,219,0.9) 1px, transparent 0)",
            backgroundSize: "16px 16px",
          }}
        />
        <TransformWrapper
          initialScale={1}
          minScale={0.35}
          maxScale={2.5}
          centerOnInit
          limitToBounds={false}
          wheel={{ step: 0.08 }}
          doubleClick={{ mode: "reset" }}
          panning={{ velocityDisabled: true, excluded: ["org-person"] }}
        >
          <CanvasControls />
          <TransformComponent
            wrapperClass="!h-full !w-full"
            contentClass="!flex !min-h-full !min-w-full !items-start !justify-center !pt-6 !pb-10 !px-8"
          >
            <ul className="inline-flex justify-center">
              <OrgBranch
                node={tree}
                isRootBranch
                selectedId={selected?.id ?? null}
                onSelect={setSelected}
              />
            </ul>
          </TransformComponent>
        </TransformWrapper>
        <p className="pointer-events-none absolute bottom-2 left-2 z-10 text-[10px] font-medium text-slate-500">
          Tap a member · Drag to pan · Scroll to zoom
        </p>
      </div>

      {selected ? (
        <MemberDetailPanel
          node={selected}
          onClose={() => setSelected(null)}
        />
      ) : (
        <p className="px-1 text-sm text-slate-500">
          Tap someone on the chart to see their details here.
        </p>
      )}
    </div>
  )
}
