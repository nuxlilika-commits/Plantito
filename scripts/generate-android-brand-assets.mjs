import fs from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"

const root = process.cwd()
const svgPath = path.join(root, "app", "icon.svg")
const resRoot = path.join(root, "android", "app", "src", "main", "res")
const bg = { r: 15, g: 23, b: 42, alpha: 1 } // #0F172A
const splashBg = { r: 28, g: 36, b: 24, alpha: 1 } // #1c2418

const svg = await fs.readFile(svgPath)

async function renderLogo(size) {
  return sharp(svg, { density: 384 })
    .resize(size, size, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()
}

async function writeIcon(file, size, { round = false, pad = 0 } = {}) {
  const inner = Math.round(size * (1 - pad * 2))
  const logo = await renderLogo(inner)
  let img = sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: bg,
    },
  }).composite([{ input: logo, gravity: "centre" }])

  if (round) {
    const r = size / 2
    const mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r}" fill="#fff"/></svg>`,
    )
    img = img.composite([
      {
        input: await sharp(mask).png().toBuffer(),
        blend: "dest-in",
      },
    ])
  }

  await fs.mkdir(path.dirname(file), { recursive: true })
  await img.png().toFile(file)
  console.log("wrote", path.relative(root, file), `${size}x${size}`)
}

async function writeSplash(file, width, height) {
  const logoSize = Math.round(Math.min(width, height) * 0.42)
  const logo = await renderLogo(logoSize)
  await fs.mkdir(path.dirname(file), { recursive: true })
  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: splashBg,
    },
  })
    .composite([{ input: logo, gravity: "centre" }])
    .png()
    .toFile(file)
  console.log("wrote", path.relative(root, file), `${width}x${height}`)
}

const launcher = [
  ["mipmap-mdpi", 48],
  ["mipmap-hdpi", 72],
  ["mipmap-xhdpi", 96],
  ["mipmap-xxhdpi", 144],
  ["mipmap-xxxhdpi", 192],
]

const foreground = [
  ["mipmap-mdpi", 108],
  ["mipmap-hdpi", 162],
  ["mipmap-xhdpi", 216],
  ["mipmap-xxhdpi", 324],
  ["mipmap-xxxhdpi", 432],
]

for (const [dir, size] of launcher) {
  await writeIcon(path.join(resRoot, dir, "ic_launcher.png"), size, {
    pad: 0.06,
  })
  await writeIcon(path.join(resRoot, dir, "ic_launcher_round.png"), size, {
    round: true,
    pad: 0.06,
  })
}

for (const [dir, size] of foreground) {
  await writeIcon(path.join(resRoot, dir, "ic_launcher_foreground.png"), size, {
    pad: 0.12,
  })
}

const splashes = [
  ["drawable/splash.png", 480, 320],
  ["drawable-land-mdpi/splash.png", 480, 320],
  ["drawable-land-hdpi/splash.png", 800, 480],
  ["drawable-land-xhdpi/splash.png", 1280, 720],
  ["drawable-land-xxhdpi/splash.png", 1600, 960],
  ["drawable-land-xxxhdpi/splash.png", 1920, 1280],
  ["drawable-port-mdpi/splash.png", 320, 480],
  ["drawable-port-hdpi/splash.png", 480, 800],
  ["drawable-port-xhdpi/splash.png", 720, 1280],
  ["drawable-port-xxhdpi/splash.png", 960, 1600],
  ["drawable-port-xxxhdpi/splash.png", 1280, 1920],
]

for (const [rel, w, h] of splashes) {
  await writeSplash(path.join(resRoot, rel), w, h)
}

await fs.writeFile(
  path.join(resRoot, "values", "ic_launcher_background.xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#0F172A</color>
</resources>
`,
)

await fs.writeFile(
  path.join(resRoot, "drawable", "ic_launcher_background.xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#0F172A" />
</shape>
`,
)

console.log("done")
