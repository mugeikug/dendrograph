import type { LabelSegment } from './treeModel'

/** `rounded`: `square` with its corners rounded. */
export type ConnectorShape = 'curve' | 'square' | 'rounded'
/** Which side of a sentence's words a line runs on (`side=`; a sentence only). */
export type LineSide = 'above' | 'below'

/** Text written on a line (`label="..."`), and where it goes (`labelpos=`): beside the
 *  middle of the line, above or below it, or on it with the line cut there. */
export interface LineLabel {
  segments: LabelSegment[]
  position: 'above' | 'below' | 'on'
}
/** `wedge`: an arrowhead with its back cut in (➤), as big as `arrow`; `circle`,
 *  `square` and `diamond` are smaller marks centered on the line's end. */
export type EndMarker = 'arrow' | 'wedge' | 'none' | 'circle' | 'square' | 'diamond'
/** `double`: two lines, each as wide as the line's width, with a gap as wide between
 *  them (user's request, 2026-12-26; see `DOUBLE_SPAN`). */
export type LineType = 'solid' | 'dashed' | 'dotted' | 'double'
/** How many line widths a double line spans across: line, gap, line. */
export const DOUBLE_SPAN = 3

/** Half of what a line `widthPx` wide covers across, px. */
export function strokeHalf(widthPx: number, lineType: PathLineType | 'none'): number {
  return ((lineType === 'double' ? DOUBLE_SPAN : 1) * widthPx) / 2
}
/** Line types a `\path` may use: a wavy line as well. */
export type PathLineType = LineType | 'wavy'

/** Explicit style for one `~tag`, written as `\linestyle[shape, headTo, headFrom,
 *  width, lineType]{tag}` after the tree (see `parseDocument` in parser.ts), or with
 *  named values (`\linestyle[to=none, color=gray]{tag}`); what is not given keeps
 *  its default. A `\linestyle[...]{b}{a}` (a line from a to b) is stored under `linkKey(a, b)`. */
export interface LineStyleSpec {
  shape?: ConnectorShape
  /** Marker at the shallower ("to") end of the connector. */
  headTo?: EndMarker
  /** Marker at the deeper ("from") end of the connector. */
  headFrom?: EndMarker
  widthPt?: number
  lineType?: LineType
  /** 6 hex digits. */
  color?: string
  label?: LineLabel
  side?: LineSide
  /** The size of the to-end and from-end markers, as a fraction of the default
   *  (`tosize=150%`, `fromsize=80%`). */
  sizeTo?: number
  sizeFrom?: number
}

/** The length (and width) of an arrowhead, px: in proportion to the font size, so that
 *  it can be seen wherever the words can, growing a little with the line's width (user's
 *  choice, 2026-12-26: 0.4 of the font size and twice the width, about 0.57em on a 1pt
 *  line; it was 2w + 8/3 px, too small once a big tree was shrunk to fit a page). The
 *  other marks are sized from it; `ratio` is the line's `tosize=` / `fromsize=`. */
export function arrowheadSize(widthPx: number, fontSize = 16, ratio = 1): number {
  return (2 * widthPx + 0.4 * fontSize) * ratio
}

/** Where the style of a line from `from` to `to` (written `\linestyle[...]{to}{from}`) is kept in the styles map. */
export function linkKey(from: string, to: string): string {
  return `${from}\u0001${to}`
}

/** A line drawn alongside the branches from one node down to another (or up), written
 *  `\path[...]{to}{from}`. */
export interface PathSpec {
  /** The nodes named `~a` and `~b`. The line starts at `fromPath` and ends at `toPath`;
   *  one of them dominates the other. */
  fromPath: string
  toPath: string
  /** Distance from the branches, in pt, measured square to them. */
  offsetPt: number
  /** Which side of the branches the line runs on: `above`/`below` (`left`/`right` for
   *  an upright branch), or `left`/`right` (`above`/`below` for a level one). */
  side: 'above' | 'below' | 'left' | 'right'
  headFrom: EndMarker
  headTo: EndMarker
  /** Undefined: the width of the tree's branches. */
  widthPt?: number
  lineType: PathLineType
  /** 6 hex digits. */
  color: string
  label?: LineLabel
  /** As `LineStyleSpec`'s. */
  sizeTo?: number
  sizeFrom?: number
}

/** What a connector with no `\linestyle` directive for its tag looks like: today's
 *  movement-arrow default (a curve, arrowhead pointing at the antecedent, solid line
 *  matching the tree's own branch width). */
export const DEFAULT_LINE_STYLE: Required<Pick<LineStyleSpec, 'shape' | 'headTo' | 'headFrom' | 'lineType'>> = {
  shape: 'curve',
  headTo: 'arrow',
  headFrom: 'none',
  lineType: 'solid',
}

export interface ResolvedLineStyle {
  shape: ConnectorShape
  headTo: EndMarker
  headFrom: EndMarker
  widthPx: number
  lineType: LineType
  /** 6 hex digits. */
  color: string
  label?: LineLabel
  /** In a sentence: under its words (the default) or over them. */
  side: LineSide
  /** The arrowhead size at each end, px (see `arrowheadSize`): the other marks are
   *  sized from it. */
  sizeTo: number
  sizeFrom: number
}

const PT_PER_PX = 3 / 4 // 1pt = 4/3 px at 96dpi

export function ptToPx(pt: number): number {
  return pt / PT_PER_PX
}

/** SVG `stroke-dasharray` for a line; none for a solid one. Dashed/dotted patterns scale
 *  with the line's own width so a thick dashed line doesn't look like a row of tiny
 *  ticks. Dotted uses a zero-length dash with a round line cap, the standard SVG trick
 *  for evenly-spaced round dots. Given the line's length, see `dashPattern`. */
export function dashArray(lineType: PathLineType, widthPx: number, lengthPx?: number, closed = false): string | undefined {
  const p = dashPattern(lineType, widthPx, lengthPx, closed)
  return p && `${round3(p.dash)} ${round3(p.gap)}`
}

const round3 = (v: number) => Math.round(v * 1000) / 1000

/** The dash and gap (px) of a dashed or dotted line; undefined for a solid, wavy or double one.
 *  Given the line's length, the pattern is stretched or squeezed a little so that the
 *  line starts and ends with a dash (or a dot) and shows at least 3 dashes or 4 dots,
 *  however short it is (user's choice, 2026-12-22); a closed outline repeats it a whole
 *  number of times instead. */
export function dashPattern(lineType: PathLineType, widthPx: number, lengthPx?: number, closed = false): { dash: number; gap: number } | undefined {
  if (lineType === 'solid' || lineType === 'wavy' || lineType === 'double') return undefined
  const dash = lineType === 'dashed' ? 4 * widthPx : 0
  const gap = 2.5 * widthPx
  if (lengthPx === undefined || !(lengthPx > 0) || !(gap > 0)) return { dash, gap }
  const period = dash + gap
  // An open line holds n dashes and n − 1 gaps: n·dash + (n − 1)·gap = length; a
  // closed one n of each.
  const n = Math.max(closed ? 4 : lineType === 'dashed' ? 3 : 4, Math.round((closed ? lengthPx : lengthPx + gap) / period))
  const s = lengthPx / (closed ? n * period : n * period - gap)
  return { dash: dash * s, gap: gap * s }
}

/** Resolves a tag's connector style: the explicit `\linestyle` spec if one was
 *  written for this tag, otherwise the default (curve, arrow at the antecedent end,
 *  solid, same width as the tree's branches). */
export function resolveLineStyle(
  tag: string,
  styles: Map<string, LineStyleSpec>,
  branchWidthPt: number,
  fontSize = 16,
): ResolvedLineStyle {
  const spec = styles.get(tag)
  const widthPx = ptToPx(spec?.widthPt ?? branchWidthPt)
  return {
    shape: spec?.shape ?? DEFAULT_LINE_STYLE.shape,
    headTo: spec?.headTo ?? DEFAULT_LINE_STYLE.headTo,
    headFrom: spec?.headFrom ?? DEFAULT_LINE_STYLE.headFrom,
    widthPx,
    sizeTo: arrowheadSize(widthPx, fontSize, spec?.sizeTo),
    sizeFrom: arrowheadSize(widthPx, fontSize, spec?.sizeFrom),
    lineType: spec?.lineType ?? DEFAULT_LINE_STYLE.lineType,
    color: spec?.color ?? '000000',
    ...(spec?.label && { label: spec.label }),
    side: spec?.side ?? 'below',
  }
}

/** A shape drawn behind a node's whole constituent, written `\domain[...]{a}`. */
export interface DomainSpec {
  /** The node named `~a` (or holding the part of a word named so). */
  path: string
  /** `square`: a box; `ellipse`: an oval through the box's corners; `hull`: the outline
   *  of the constituent, narrow at the node and widening down to its words; `rounded`: a
   *  box with rounded corners. */
  shape: 'square' | 'rounded' | 'ellipse' | 'hull'
  /** 6 hex digits, or undefined for no fill. */
  fill?: string
  /** Undefined for no outline. */
  line?: { widthPt: number; lineType: LineType; color: string }
  /** Room left between the constituent and the shape's edge, in pt. */
  paddingPt: number
}
