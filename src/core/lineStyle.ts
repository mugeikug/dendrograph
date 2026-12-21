import type { LabelSegment } from './treeModel'

export type ConnectorShape = 'curve' | 'square'

/** Text written on a line (`label="..."`), and where it goes (`labelpos=`): beside the
 *  middle of the line, above or below it, or on it with the line cut there. */
export interface LineLabel {
  segments: LabelSegment[]
  position: 'above' | 'below' | 'on'
}
export type EndMarker = 'arrow' | 'none' | 'circle' | 'square'
export type LineType = 'solid' | 'dashed' | 'dotted'
/** Line types a `\path` may use: a wavy line as well. */
export type PathLineType = LineType | 'wavy'

/** Explicit style for one `~tag`, written as `\linestyle[shape, headTo, headFrom,
 *  width, lineType]{tag}` after the tree (see `parseDocument` in parser.ts), or with
 *  named values (`\linestyle[to=none, color=gray]{tag}`); what is not given keeps
 *  its default. A `\linestyle[...]{a}{b}` is stored under `linkKey(a, b)`. */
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
}

/** Where the style of a line written `\linestyle[...]{a}{b}` is kept in the styles map. */
export function linkKey(from: string, to: string): string {
  return `${from}\u0001${to}`
}

/** A line drawn alongside the branches from one node down to another (or up), written
 *  `\path[...]{a}{b}`. */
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
}

const PT_PER_PX = 3 / 4 // 1pt = 4/3 px at 96dpi

export function ptToPx(pt: number): number {
  return pt / PT_PER_PX
}

/** SVG `stroke-dasharray` for a line; none for a solid one. Dashed/dotted patterns scale
 *  with the line's own width so a thick dashed line doesn't look like a row of tiny
 *  ticks. Dotted uses a zero-length dash with a round line cap, the standard SVG trick
 *  for evenly-spaced round dots. */
export function dashArray(lineType: PathLineType, widthPx: number): string | undefined {
  if (lineType === 'solid' || lineType === 'wavy') return undefined
  if (lineType === 'dashed') return `${widthPx * 4} ${widthPx * 2.5}`
  return `0 ${widthPx * 2.5}`
}

/** Resolves a tag's connector style: the explicit `\linestyle` spec if one was
 *  written for this tag, otherwise the default (curve, arrow at the antecedent end,
 *  solid, same width as the tree's branches). */
export function resolveLineStyle(
  tag: string,
  styles: Map<string, LineStyleSpec>,
  branchWidthPt: number,
): ResolvedLineStyle {
  const spec = styles.get(tag)
  return {
    shape: spec?.shape ?? DEFAULT_LINE_STYLE.shape,
    headTo: spec?.headTo ?? DEFAULT_LINE_STYLE.headTo,
    headFrom: spec?.headFrom ?? DEFAULT_LINE_STYLE.headFrom,
    widthPx: ptToPx(spec?.widthPt ?? branchWidthPt),
    lineType: spec?.lineType ?? DEFAULT_LINE_STYLE.lineType,
    color: spec?.color ?? '000000',
    ...(spec?.label && { label: spec.label }),
  }
}

/** A shape drawn behind a node's whole constituent, written `\domain[...]{a}`. */
export interface DomainSpec {
  /** The node named `~a` (or holding the part of a word named so). */
  path: string
  /** `square`: a box; `ellipse`: an oval through the box's corners; `hull`: the outline
   *  of the constituent, narrow at the node and widening down to its words. */
  shape: 'square' | 'ellipse' | 'hull'
  /** 6 hex digits, or undefined for no fill. */
  fill?: string
  /** Undefined for no outline. */
  line?: { widthPt: number; lineType: LineType; color: string }
  /** Room left between the constituent and the shape's edge, in pt. */
  paddingPt: number
}
