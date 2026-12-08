"use client"

const U2NETP_MODEL_URL = "/models/u2netp.onnx"
const ORT_WASM_PATHS =
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.27.0/dist/"

type RmbgSession = Awaited<
  ReturnType<
    typeof import("@planby-tech/rmbg-webgpu").RmbgSession.create
  >
>

let sessionPromise: Promise<RmbgSession> | null = null

async function getSession() {
  if (!sessionPromise) {
    sessionPromise = import("@planby-tech/rmbg-webgpu")
      .then(({ RmbgSession }) =>
        RmbgSession.create({
          model: "u2netp",
          modelUrl: U2NETP_MODEL_URL,
          wasmPaths: ORT_WASM_PATHS,
          executionProviders: ["webgpu", "wasm"],
        }),
      )
      .catch((error) => {
        sessionPromise = null
        throw error
      })
  }
  return sessionPromise
}

function cutoutFileName(originalName: string) {
  const base = originalName.replace(/\.[^.]+$/, "").trim() || "plant"
  return `${base}-nobg.png`
}

/** Client-side background removal for custom plant uploads. */
export async function removePlantImageBackground(file: File): Promise<File> {
  const session = await getSession()
  const { outputBlob } = await session.remove(file, {
    mimeType: "image/png",
  })
  return new File([outputBlob], cutoutFileName(file.name), {
    type: "image/png",
    lastModified: Date.now(),
  })
}
