import { bundledFont, type BundledFace, type BundledFont } from '../core/fontStyle'

/** Where a bundled font's file is served (public/fonts, under the app's base path). */
function faceUrl(font: BundledFont, face: BundledFace): string {
  return `${import.meta.env.BASE_URL}fonts/${font.dir}/${face.file}`
}

const loading = new Map<string, Promise<void>>()

/** Loads every face of a bundled font into the page, once: the canvas that measures the
 *  labels and the SVG that draws them then use it. Resolves when all faces are ready. */
export function loadBundledFont(font: BundledFont): Promise<void> {
  let p = loading.get(font.family)
  if (!p) {
    p = Promise.all(
      font.faces.map(async (face) => {
        const ff = new FontFace(font.family, `url("${faceUrl(font, face)}")`, { style: face.style, weight: face.weight })
        await ff.load()
        document.fonts.add(ff)
      }),
    ).then(() => undefined)
    p.catch(() => loading.delete(font.family))
    loading.set(font.family, p)
  }
  return p
}

/** Whether a font of that family name is installed: text in it measures differently
 *  from the same text in a generic family it would otherwise fall back to. */
export function fontInstalled(family: string): boolean {
  if (bundledFont(family)) return true
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return true
  const sample = 'mmmmmmmmmmlllliiiWWQ@ 永あア'
  const name = `"${family.replace(/["\\]/g, '')}"`
  return ['monospace', 'serif', 'sans-serif'].some((generic) => {
    ctx.font = `72px ${generic}`
    const plain = ctx.measureText(sample).width
    ctx.font = `72px ${name}, ${generic}`
    return Math.abs(ctx.measureText(sample).width - plain) > 0.5
  })
}

function base64(bytes: ArrayBuffer): string {
  const u8 = new Uint8Array(bytes)
  let s = ''
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000))
  return btoa(s)
}

const fileCache = new Map<string, Promise<string>>()

/** A face as a data: URL, to be written into the SVG. */
function faceDataUrl(font: BundledFont, face: BundledFace): Promise<string> {
  const url = faceUrl(font, face)
  let p = fileCache.get(url)
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${url}: ${r.status}`)
        return r.arrayBuffer()
      })
      .then((b) => `data:font/${face.file.endsWith('.otf') ? 'otf' : 'woff2'};base64,${base64(b)}`)
    p.catch(() => fileCache.delete(url))
    fileCache.set(url, p)
  }
  return p
}

const covers = (face: BundledFace, style: 'normal' | 'italic', weight: number) => {
  const [lo, hi = lo] = face.weight.split(' ').map(Number)
  return face.style === style && lo <= weight && weight <= hi
}

/** The `@font-face` rules that carry, inside an SVG, the faces of the bundled font its
 *  labels are drawn in, so that the picture looks the same wherever it is opened (and
 *  in the PNG made from it, which can use no font the page loaded). Only the faces the
 *  labels use go in. Empty when the labels are in no bundled font. The OFL lets a font
 *  be embedded in a document in full (OFL-FAQ 1.12), as the others' licenses do. */
export async function embeddedFontRules(svg: SVGSVGElement): Promise<string> {
  const family = svg.getAttribute('data-dg-font')
  const font = family ? bundledFont(family) : undefined
  if (!font) return ''
  const italic = svg.querySelector('[font-style="italic"]') !== null
  const bold = svg.querySelector('[font-weight="bold"]') !== null
  const wanted: ['normal' | 'italic', number][] = [['normal', 400]]
  if (italic) wanted.push(['italic', 400])
  if (bold) wanted.push(['normal', 700])
  if (italic && bold) wanted.push(['italic', 700])
  const faces = [...new Set(wanted.map(([style, weight]) => font.faces.find((f) => covers(f, style, weight))).filter((f) => f !== undefined))]
  const rules = await Promise.all(
    faces.map(async (face) => {
      const src = await faceDataUrl(font, face)
      const format = face.file.endsWith('.otf') ? 'opentype' : 'woff2'
      return `@font-face{font-family:"${font.family}";src:url(${src}) format("${format}");font-style:${face.style};font-weight:${face.weight}}`
    }),
  )
  return rules.join('\n')
}
