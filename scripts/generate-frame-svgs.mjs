import fs from "node:fs"
import path from "node:path"

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function leaf(angle, radius, length, width, fill, className, delay) {
  const tip = polar(50, 50, radius + length, angle)
  const base = polar(50, 50, radius - 1, angle)
  const left = polar(50, 50, radius + length * 0.45, angle - width * 2.2)
  const right = polar(50, 50, radius + length * 0.45, angle + width * 2.2)
  const style = delay ? ` style="animation-delay:${delay}"` : ""
  return `<path class="${className}" d="M ${base.x} ${base.y} Q ${left.x} ${left.y} ${tip.x} ${tip.y} Q ${right.x} ${right.y} ${base.x} ${base.y} Z" fill="${fill}"${style}/>`
}

function thorn(angle, radius, length, fill, className, delay) {
  const tip = polar(50, 50, radius + length, angle)
  const left = polar(50, 50, radius + 0.5, angle - 4.5)
  const right = polar(50, 50, radius + 0.5, angle + 4.5)
  const style = delay ? ` style="animation-delay:${delay}"` : ""
  return `<path class="${className}" d="M ${left.x} ${left.y} L ${tip.x} ${tip.y} L ${right.x} ${right.y} Z" fill="${fill}"${style}/>`
}

function petal(angle, radius, length, spread, fill, className, delay) {
  const tip = polar(50, 50, radius + length, angle)
  const base = polar(50, 50, radius - 0.5, angle)
  const left = polar(50, 50, radius + length * 0.55, angle - spread)
  const right = polar(50, 50, radius + length * 0.55, angle + spread)
  const style = delay ? ` style="animation-delay:${delay}"` : ""
  return `<path class="${className}" d="M ${base.x} ${base.y} C ${left.x} ${left.y} ${left.x} ${left.y} ${tip.x} ${tip.y} C ${right.x} ${right.y} ${right.x} ${right.y} ${base.x} ${base.y} Z" fill="${fill}"${style}/>`
}

function vine(radius, stroke, strokeWidth = 1.6, className = "") {
  const cls = className ? ` class="${className}"` : ""
  return `<circle${cls} cx="50" cy="50" r="${radius}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round"/>`
}

function spark(angle, radius, fill, size, delay) {
  const point = polar(50, 50, radius, angle)
  const style = delay ? ` style="animation-delay:${delay}"` : ""
  return `<circle class="badge-spark" cx="${point.x}" cy="${point.y}" r="${size}" fill="${fill}"${style}/>`
}

const sharedCss = `
@keyframes badge-orbit{to{transform:rotate(360deg)}}
@keyframes badge-orbit-reverse{to{transform:rotate(-360deg)}}
@keyframes badge-breathe{0%,100%{opacity:.4;transform:scale(.97)}50%{opacity:1;transform:scale(1.04)}}
@keyframes badge-sway{0%,100%{transform:rotate(-4deg) scale(1)}50%{transform:rotate(4deg) scale(1.04)}}
@keyframes badge-petal-pulse{0%,100%{transform:scale(.9);opacity:.72}50%{transform:scale(1.1);opacity:1}}
@keyframes badge-thorn-glint{0%,100%{opacity:.5}35%{opacity:1}55%{opacity:.65}}
@keyframes badge-vine-draw{0%{stroke-dashoffset:140}100%{stroke-dashoffset:0}}
@keyframes badge-spark{0%,100%{opacity:.35;transform:scale(.7)}50%{opacity:1;transform:scale(1.25)}}
.badge-orbit,.badge-orbit-fast,.badge-orbit-reverse,.badge-breathe{transform-box:view-box;transform-origin:center}
.badge-sway,.badge-petal,.badge-spark{transform-box:fill-box;transform-origin:center}
.badge-orbit{animation:badge-orbit 14s linear infinite}
.badge-orbit--slow{animation-duration:20s}
.badge-orbit--fast,.badge-orbit-fast{animation:badge-orbit 8s linear infinite}
.badge-orbit-reverse{animation:badge-orbit-reverse 18s linear infinite}
.badge-breathe{animation:badge-breathe 3s ease-in-out infinite}
.badge-breathe--strong{animation-duration:2.2s}
.badge-sway{animation:badge-sway 2.6s ease-in-out infinite}
.badge-petal{animation:badge-petal-pulse 2.2s ease-in-out infinite}
.badge-thorn{animation:badge-thorn-glint 2.4s ease-in-out infinite}
.badge-vine{stroke-dasharray:140;animation:badge-vine-draw 4s ease-in-out infinite alternate}
.badge-spark{animation:badge-spark 1.8s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.badge-orbit,.badge-orbit--slow,.badge-orbit--fast,.badge-orbit-fast,.badge-orbit-reverse,.badge-breathe,.badge-sway,.badge-petal,.badge-thorn,.badge-vine,.badge-spark{animation:none!important}}
`.replace(/\n/g, "")

const tierCss = {
  sprout: ".badge-orbit{animation-duration:22s}",
  leaf: ".badge-orbit{animation-duration:16s}",
  bloom:
    ".badge-orbit{animation-duration:12s}.badge-orbit-reverse{animation-duration:22s}",
  canopy:
    ".badge-orbit--fast{animation-duration:9s}.badge-orbit-reverse{animation-duration:15s}",
  ancient:
    ".badge-orbit--fast{animation-duration:7s}.badge-orbit-reverse{animation-duration:13s}.badge-spark{animation-duration:1.35s}",
}

function wrap(id, body) {
  // Slightly oversized viewBox so orbiting leaves/sparks are not clipped when used as <img>.
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 116 116" fill="none" role="img" aria-label="${id} frame">
  <style><![CDATA[${sharedCss}${tierCss[id]}]]></style>
${body}
</svg>
`
}

const frames = {}

{
  const parts = [
    `<circle class="badge-breathe" cx="50" cy="50" r="39" fill="none" stroke="rgba(163,230,53,0.22)" stroke-width="4"/>`,
    `<g class="badge-orbit badge-orbit--slow">`,
    `  ${vine(40, "#84cc16", 1.6, "badge-vine")}`,
  ]
  ;[0, 72, 144, 216, 288].forEach((angle, index) => {
    parts.push(
      `  ${leaf(angle, 40, index % 2 === 0 ? 7.5 : 6, 3.4, index % 2 === 0 ? "#a3e635" : "#65a30d", "badge-sway", `${index * 0.18}s`)}`,
    )
  })
  parts.push(`</g>`)
  frames.sprout = wrap("sprout", parts.map((line) => `  ${line}`).join("\n"))
}

{
  const parts = [
    `<circle class="badge-breathe" cx="50" cy="50" r="40" fill="none" stroke="rgba(34,211,238,0.2)" stroke-width="5.5"/>`,
    `<g class="badge-orbit">`,
    `  ${vine(40, "#16a34a", 1.8)}`,
  ]
  for (let index = 0; index < 10; index += 1) {
    const angle = index * 36
    parts.push(
      `  ${leaf(angle, 40, index % 2 === 0 ? 9 : 7, 3.8, index % 2 === 0 ? "#4ade80" : "#22d3ee", "badge-sway", `${index * 0.1}s`)}`,
    )
  }
  parts.push(`</g>`)
  ;[18, 90, 162, 234, 306].forEach((angle, index) => {
    parts.push(spark(angle, 46, "#86efac", 1.2, `${index * 0.22}s`))
  })
  frames.leaf = wrap("leaf", parts.map((line) => `  ${line}`).join("\n"))
}

{
  const parts = [
    `<circle class="badge-breathe" cx="50" cy="50" r="41" fill="none" stroke="rgba(251,191,36,0.24)" stroke-width="6.5"/>`,
    `<g class="badge-orbit-reverse badge-orbit--slow">`,
  ]
  ;[0, 60, 120, 180, 240, 300].forEach((angle, index) => {
    parts.push(
      `  ${leaf(angle, 33, 5, 2.8, "#86efac", "badge-sway", `${index * 0.14}s`)}`,
    )
  })
  parts.push(`</g>`, `<g class="badge-orbit">`, `  ${vine(39, "#ca8a04", 1.9)}`)
  for (let index = 0; index < 8; index += 1) {
    const angle = index * 45
    parts.push(
      `  ${petal(angle, 39, 10, 9.5, index % 2 === 0 ? "#fbbf24" : "#f472b6", "badge-petal", `${index * 0.1}s`)}`,
    )
  }
  for (let index = 0; index < 8; index += 1) {
    const angle = index * 45 + 22.5
    parts.push(`  ${spark(angle, 48, "#fde68a", 1.7, `${index * 0.12}s`)}`)
  }
  parts.push(`</g>`)
  frames.bloom = wrap("bloom", parts.map((line) => `  ${line}`).join("\n"))
}

{
  const parts = [
    `<circle class="badge-breathe" cx="50" cy="50" r="42" fill="none" stroke="rgba(52,211,153,0.3)" stroke-width="7.5"/>`,
    `<g class="badge-orbit-reverse">`,
    `  ${vine(34, "#0f766e", 1.4, "badge-vine")}`,
  ]
  for (let index = 0; index < 8; index += 1) {
    const angle = index * 45
    parts.push(
      `  <g>`,
      `    ${thorn(angle, 34, 5.5, "#134e4a", "badge-thorn", `${index * 0.14}s`)}`,
      `    ${leaf(angle + 22.5, 33, 5.2, 2.8, "#6ee7b7", "badge-sway", `${index * 0.11}s`)}`,
      `  </g>`,
    )
  }
  parts.push(
    `</g>`,
    `<g class="badge-orbit badge-orbit--fast">`,
    `  ${vine(41, "#059669", 2.1)}`,
  )
  for (let index = 0; index < 12; index += 1) {
    const angle = index * 30
    parts.push(
      `  <g>`,
      `    ${thorn(angle, 41, index % 2 === 0 ? 9.5 : 7.5, "#115e59", "badge-thorn", `${index * 0.08}s`)}`,
      `    ${leaf(angle + 15, 40, index % 3 === 0 ? 8.5 : 6.8, 3.5, index % 2 === 0 ? "#34d399" : "#a3e635", "badge-sway", `${index * 0.07}s`)}`,
      `  </g>`,
    )
  }
  ;[7.5, 67.5, 127.5, 187.5, 247.5, 307.5].forEach((angle, index) => {
    parts.push(`  ${spark(angle, 51, "#5eead4", 1.5, `${index * 0.16}s`)}`)
  })
  parts.push(`</g>`)
  frames.canopy = wrap("canopy", parts.map((line) => `  ${line}`).join("\n"))
}

{
  const parts = [
    `<circle class="badge-breathe badge-breathe--strong" cx="50" cy="50" r="43.5" fill="none" stroke="rgba(251,146,60,0.38)" stroke-width="10"/>`,
    `<circle class="badge-breathe" cx="50" cy="50" r="36" fill="none" stroke="rgba(251,113,133,0.18)" stroke-width="4" style="animation-delay:0.6s"/>`,
    `<g class="badge-orbit-reverse badge-orbit--slow">`,
  ]
  for (let index = 0; index < 10; index += 1) {
    const angle = index * 36
    parts.push(
      `  <g>`,
      `    ${leaf(angle, 31, 5.8, 3, "#854d0e", "badge-sway", `${index * 0.09}s`)}`,
      `    ${thorn(angle + 18, 31, 4.8, "#431407", "badge-thorn", `${index * 0.11}s`)}`,
      `  </g>`,
    )
  }
  parts.push(
    `</g>`,
    `<g class="badge-orbit badge-orbit--fast">`,
    `  ${vine(41.5, "#9a3412", 2.4, "badge-vine")}`,
  )
  for (let index = 0; index < 16; index += 1) {
    const angle = index * 22.5
    parts.push(
      `  ${thorn(angle, 41.5, index % 2 === 0 ? 11 : 8, index % 3 === 0 ? "#7c2d12" : "#9a3412", "badge-thorn", `${index * 0.05}s`)}`,
    )
  }
  for (let index = 0; index < 8; index += 1) {
    const angle = index * 45 + 11
    parts.push(
      `  ${petal(angle, 39.5, 10, 8.5, index % 2 === 0 ? "#fb7185" : "#fb923c", "badge-petal", `${index * 0.12}s`)}`,
    )
  }
  for (let index = 0; index < 8; index += 1) {
    const angle = index * 45 + 33.5
    parts.push(
      `  ${leaf(angle, 40, 6.5, 3, "#a3e635", "badge-sway", `${index * 0.1}s`)}`,
    )
  }
  ;[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].forEach(
    (angle, index) => {
      parts.push(
        `  ${spark(angle, 53, index % 2 === 0 ? "#fdba74" : "#fecdd3", index % 3 === 0 ? 1.9 : 1.3, `${index * 0.08}s`)}`,
      )
    },
  )
  parts.push(`</g>`)
  frames.ancient = wrap("ancient", parts.map((line) => `  ${line}`).join("\n"))
}

const outDir = path.join(process.cwd(), "public", "frames")
fs.mkdirSync(outDir, { recursive: true })

for (const [id, svg] of Object.entries(frames)) {
  const file = path.join(outDir, `${id}.svg`)
  fs.writeFileSync(file, svg, "utf8")
  console.log(`wrote ${path.relative(process.cwd(), file)} (${Buffer.byteLength(svg)} bytes)`)
}
