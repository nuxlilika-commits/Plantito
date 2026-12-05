import {
  DEFAULT_LANDING_PAGE,
  LANDING_IMAGE_MAX_BYTES,
  LANDING_VIDEO_MAX_BYTES,
  parseLandingPageContent,
  type LandingPageContent,
} from "@/lib/landing-page"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"

export type LandingPageDraftVersion = {
  id: string
  content: LandingPageContent
  updatedAt: string
}

export type LandingMediaAsset = {
  name: string
  url: string
}

export async function loadLandingDraft(): Promise<LandingPageContent> {
  const supabase = getSupabaseBrowserClient()
  const { data: draft, error: draftError } = await supabase
    .from("landing_page_drafts")
    .select("content")
    .eq("id", 1)
    .maybeSingle()
  if (draftError) throw new Error(draftError.message)
  if (draft) return parseLandingPageContent(draft.content)

  const { data: published, error: publishedError } = await supabase
    .from("landing_page_published")
    .select("content")
    .eq("id", 1)
    .maybeSingle()
  if (publishedError) throw new Error(publishedError.message)
  return published
    ? parseLandingPageContent(published.content)
    : structuredClone(DEFAULT_LANDING_PAGE)
}

export async function listLandingDraftVersions(): Promise<
  LandingPageDraftVersion[]
> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("landing_page_draft_versions")
    .select("id, content, updated_at")
    .order("updated_at", { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []).map((draft) => ({
    id: draft.id,
    content: parseLandingPageContent(draft.content),
    updatedAt: draft.updated_at,
  }))
}

export async function loadLandingDraftVersion(
  id: string,
): Promise<LandingPageDraftVersion> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("landing_page_draft_versions")
    .select("id, content, updated_at")
    .eq("id", id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) throw new Error("Saved landing page draft not found.")
  return {
    id: data.id,
    content: parseLandingPageContent(data.content),
    updatedAt: data.updated_at,
  }
}

export async function saveLandingDraft(
  content: LandingPageContent,
  draftId: string | null,
): Promise<string> {
  const supabase = getSupabaseBrowserClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError) throw new Error(userError.message)
  if (!user) throw new Error("Sign in as an admin to save the landing page.")

  const { data, error } = draftId
    ? await supabase.rpc("save_landing_page_draft", {
        p_content: content,
        p_draft_id: draftId,
      })
    : await supabase.rpc("save_landing_page_draft", { p_content: content })
  if (error) throw new Error(error.message)
  if (!data) throw new Error("Unable to save the landing page draft.")
  return data
}

export async function restoreLandingDraftVersion(id: string) {
  const { error } = await getSupabaseBrowserClient().rpc(
    "restore_landing_page_draft_version",
    { p_draft_id: id },
  )
  if (error) throw new Error(error.message)
}

export async function deleteLandingDraftVersion(id: string) {
  const { error } = await getSupabaseBrowserClient().rpc(
    "delete_landing_page_draft_version",
    { p_draft_id: id },
  )
  if (error) throw new Error(error.message)
}

export async function publishLandingDraft() {
  const { error } = await getSupabaseBrowserClient().rpc(
    "publish_landing_page_draft",
  )
  if (error) throw new Error(error.message)
}

export async function loadPublishedLandingPage(): Promise<LandingPageContent> {
  const { data, error } = await getSupabaseBrowserClient()
    .from("landing_page_published")
    .select("content")
    .eq("id", 1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
    ? parseLandingPageContent(data.content)
    : structuredClone(DEFAULT_LANDING_PAGE)
}

export function subscribeToPublishedLandingPage(
  onChange: (content: LandingPageContent) => void,
  onError: (message: string) => void,
) {
  const supabase = getSupabaseBrowserClient()
  const channel = supabase
    .channel("published-landing-page")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "landing_page_published",
        filter: "id=eq.1",
      },
      (payload) => {
        try {
          if (payload.eventType === "DELETE") {
            onChange(structuredClone(DEFAULT_LANDING_PAGE))
            return
          }
          onChange(
            parseLandingPageContent(
              (payload.new as { content?: unknown }).content,
            ),
          )
        } catch (error) {
          onError(
            error instanceof Error
              ? error.message
              : "Published landing page content is invalid.",
          )
        }
      },
    )
    .subscribe((status, error) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        onError(error?.message ?? "Live landing page updates are unavailable.")
      }
    })

  return () => {
    void supabase.removeChannel(channel)
  }
}

export async function uploadLandingMedia(
  file: File,
  kind: "image" | "video",
): Promise<string> {
  const allowedTypes =
    kind === "image"
      ? ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]
      : ["video/mp4", "video/webm", "video/quicktime"]
  const maxBytes =
    kind === "image" ? LANDING_IMAGE_MAX_BYTES : LANDING_VIDEO_MAX_BYTES

  if (!allowedTypes.includes(file.type)) {
    throw new Error(
      kind === "image"
        ? "Choose a JPEG, PNG, WebP, GIF, or AVIF image."
        : "Choose an MP4, WebM, or QuickTime video.",
    )
  }
  if (file.size > maxBytes) {
    throw new Error(
      `${kind === "image" ? "Images" : "Videos"} must be ${kind === "image" ? "10" : "50"} MB or smaller.`,
    )
  }

  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
  }
  const bucket =
    kind === "image" ? "landing-page-images" : "landing-page-videos"
  const path = `${crypto.randomUUID()}.${extensions[file.type]}`
  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return supabase.storage.from(bucket).getPublicUrl(data.path).data.publicUrl
}

export async function listLandingMedia(
  kind: "image" | "video",
): Promise<LandingMediaAsset[]> {
  const bucket =
    kind === "image" ? "landing-page-images" : "landing-page-videos"
  const storage = getSupabaseBrowserClient().storage.from(bucket)
  const { data, error } = await storage.list("", {
    limit: 50,
    sortBy: { column: "created_at", order: "desc" },
  })
  if (error) throw new Error(error.message)
  return (data ?? [])
    .filter((asset) => asset.id !== null)
    .map((asset) => ({
      name: asset.name,
      url: storage.getPublicUrl(asset.name).data.publicUrl,
    }))
}
