import type { LayoutOptions } from './layout'

/** What `\fontstyle[...]` says: the typeface of every label, its size and color. A part
 *  left out is not given. */
export interface FontStyle {
  /** A font's family name, or `serif` / `sans` for the defaults. */
  face?: string
  /** The family for Japanese (and other CJK) text, or `serif` / `sans`. */
  cjkFace?: string
  sizePt?: number
  /** 6 hex digits. */
  color?: string
}

/** The typeface the labels are drawn in, as each output needs it. */
export interface LabelFont {
  /** For CSS / SVG `font-family` (and canvas measurement). */
  css: string
  /** For Word: the font of Latin text, and of Japanese text. */
  latin: string
  eastAsia: string
  /** 6 hex digits; omitted for black. */
  color?: string
  /** The bundled font the latin family is, if it is one (see `BUNDLED_FONTS`). */
  bundled?: BundledFont
}

/** The size labels are drawn at when none is given: 12pt (16px). */
export const DEFAULT_FONT_SIZE_PT = 12

const SERIF = { css: ['"Times New Roman"'], cjkCss: ['"Yu Mincho"', '"YuMincho"', '"Hiragino Mincho ProN"'], latin: 'Times New Roman', eastAsia: 'Yu Mincho', generic: 'serif' }
const SANS = { css: ['Arial', '"Helvetica Neue"'], cjkCss: ['"Yu Gothic"', '"YuGothic"', '"Hiragino Sans"'], latin: 'Arial', eastAsia: 'Yu Gothic', generic: 'sans-serif' }

/** One file of a bundled font: a static face, or a variable one covering a weight range. */
export interface BundledFace {
  file: string
  style: 'normal' | 'italic'
  /** `400`, `700`, or a variable font's range such as `400 700`. */
  weight: string
}

/** A free font shipped with the app (under public/fonts), so that it can be used without
 *  being installed. Each is shipped as its makers distribute it, with its license, or
 *  only compressed into WOFF2 where its license names no reserved font name. */
export interface BundledFont {
  family: string
  /** Folder under fonts/. */
  dir: string
  faces: BundledFace[]
  generic: 'serif' | 'sans-serif'
}

const fourFaces = (prefix: string, ext: string, names = ['Regular', 'Italic', 'Bold', 'BoldItalic']): BundledFace[] => [
  { file: `${prefix}${names[0]}.${ext}`, style: 'normal', weight: '400' },
  { file: `${prefix}${names[1]}.${ext}`, style: 'italic', weight: '400' },
  { file: `${prefix}${names[2]}.${ext}`, style: 'normal', weight: '700' },
  { file: `${prefix}${names[3]}.${ext}`, style: 'italic', weight: '700' },
]

export const BUNDLED_FONTS: BundledFont[] = [
  { family: 'TeX Gyre Termes', dir: 'tex-gyre-termes', faces: fourFaces('texgyretermes-', 'otf', ['regular', 'italic', 'bold', 'bolditalic']), generic: 'serif' },
  { family: 'TeX Gyre Pagella', dir: 'tex-gyre-pagella', faces: fourFaces('texgyrepagella-', 'otf', ['regular', 'italic', 'bold', 'bolditalic']), generic: 'serif' },
  {
    family: 'STIX Two Text',
    dir: 'stix-two-text',
    faces: [
      { file: 'STIXTwoText-Variable.woff2', style: 'normal', weight: '400 700' },
      { file: 'STIXTwoText-Italic-Variable.woff2', style: 'italic', weight: '400 700' },
    ],
    generic: 'serif',
  },
  { family: 'Charis SIL', dir: 'charis-sil', faces: fourFaces('CharisSIL-', 'woff2'), generic: 'serif' },
  { family: 'Gentium Plus', dir: 'gentium-plus', faces: fourFaces('GentiumPlus-', 'woff2'), generic: 'serif' },
  { family: 'Libertinus Serif', dir: 'libertinus-serif', faces: fourFaces('LibertinusSerif-', 'woff2'), generic: 'serif' },
  {
    family: 'Noto Sans',
    dir: 'noto-sans',
    faces: [
      { file: 'NotoSans-Variable.woff2', style: 'normal', weight: '100 900' },
      { file: 'NotoSans-Italic-Variable.woff2', style: 'italic', weight: '100 900' },
    ],
    generic: 'sans-serif',
  },
]

/** The bundled font of that family name (case and spaces aside), if there is one. */
export function bundledFont(family: string): BundledFont | undefined {
  const key = family.replace(/\s+/g, '').toLowerCase()
  return BUNDLED_FONTS.find((f) => f.family.replace(/\s+/g, '').toLowerCase() === key)
}

const quoteFamily = (name: string) => `"${name.replace(/["\\]/g, '')}"`
const isGeneric = (face: string | undefined): face is 'serif' | 'sans' => face === 'serif' || face === 'sans'

/** The typeface `style` gives the labels: the default (Times New Roman with Yu Mincho)
 *  for anything left out. */
export function labelFont(style: FontStyle = {}): LabelFont {
  const bundled = style.face && !isGeneric(style.face) ? bundledFont(style.face) : undefined
  // The defaults to fall back on: Gothic ones for a sans face (a bundled one too).
  const base = style.face === 'sans' || bundled?.generic === 'sans-serif' ? SANS : SERIF
  const latinName = bundled?.family ?? (style.face && !isGeneric(style.face) ? style.face : base.latin)
  // A named face is followed by the default Latin one, which stands in for it where it
  // is missing (the browser falls back glyph by glyph, so Japanese still goes on to the
  // Japanese faces).
  const latinCss = style.face && !isGeneric(style.face) ? [quoteFamily(latinName), ...base.css] : base.css
  const cjk = style.cjkFace === 'sans' ? SANS : style.cjkFace === 'serif' ? SERIF : undefined
  const cjkCss = style.cjkFace && !isGeneric(style.cjkFace) ? [quoteFamily(style.cjkFace)] : (cjk ?? base).cjkCss
  const eastAsia = style.cjkFace && !isGeneric(style.cjkFace) ? style.cjkFace : (cjk ?? base).eastAsia
  const generic = bundled?.generic ?? base.generic
  const font: LabelFont = { css: [...latinCss, ...cjkCss, generic].join(', '), latin: latinName, eastAsia }
  if (style.color && style.color !== '000000') font.color = style.color
  if (bundled) font.bundled = bundled
  return font
}

/** `options` with the labels set in `style`. A size other than 12pt scales the whole
 *  tree with the text (row height, gaps), so that its shape stays the same; the lines'
 *  widths, given in pt, stay as they are. */
export function applyFontStyle(options: LayoutOptions, style: FontStyle = {}): LayoutOptions {
  const font = labelFont(style)
  const k = (style.sizePt ?? DEFAULT_FONT_SIZE_PT) / DEFAULT_FONT_SIZE_PT
  const next: LayoutOptions = { ...options, font }
  if (k !== 1) {
    next.fontSize = options.fontSize * k
    next.rowHeight = options.rowHeight * k
    next.siblingGap = options.siblingGap * k
    next.minNodeWidth = options.minNodeWidth * k
    next.labelGap = options.labelGap * k
    next.triangleHeight = options.triangleHeight * k
  }
  return next
}
