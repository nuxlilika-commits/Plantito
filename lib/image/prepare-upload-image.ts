const DEFAULT_MAX_EDGE = 1600
const DEFAULT_MAX_BYTES = 1.5 * 1024 * 1024
const DEFAULT_QUALITY = 0.82

function extensionForMime(mime: string) {
  if (mime === "image/png") return "png"
  if (mime === "image/webp") return "webp"
  return "jpg"
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((next) => resolve(next), type, quality)
  })
  if (!blob) throw new Error("Could not process the image for upload.")
  return blob
}

/**
 * Downscales and re-encodes large camera photos so mobile uploads stay reliable.
 * Returns the original file when it is already small enough.
 */
export async function prepareUploadImage(
  file: File,
  options?: {
    maxEdge?: number
    maxBytes?: number
    quality?: number
  },
): Promise<File> {
  if (typeof window === "undefined") return file

  const maxEdge = options?.maxEdge ?? DEFAULT_MAX_EDGE
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_BYTES
  const quality = options?.quality ?? DEFAULT_QUALITY

  if (!file.type.startsWith("image/") && file.type !== "") return file
  if (file.size <= maxBytes && file.type && file.type !== "image/heic") {
    return file
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return file
  }

  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) {
    bitmap.close()
    return file
  }

  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  let outputType = "image/jpeg"
  if (file.type === "image/png" || file.type === "image/webp") {
    outputType = file.type
  }

  let blob = await canvasToBlob(canvas, outputType, quality)
  if (blob.size > maxBytes && outputType !== "image/jpeg") {
    outputType = "image/jpeg"
    blob = await canvasToBlob(canvas, outputType, quality)
  }

  let nextQuality = quality
  while (blob.size > maxBytes && nextQuality > 0.5) {
    nextQuality -= 0.1
    blob = await canvasToBlob(canvas, "image/jpeg", nextQuality)
    outputType = "image/jpeg"
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "receipt"
  return new File([blob], `${baseName}.${extensionForMime(outputType)}`, {
    type: outputType,
    lastModified: Date.now(),
  })
}
