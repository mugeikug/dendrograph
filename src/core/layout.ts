import { passThroughIndex } from './branchStyle'
import { ptToPx, resolveLineStyle, type DomainSpec, type LineStyleSpec } from './lineStyle'
import { detectConnectors } from './movement'
import { houseShape, Outline, separation, type Point } from './outline'
import { isTerminal, plainText, type LabelSegment, type LabelSpace, type TreeNode } from './treeModel'
import { approximateMeasureText, type MeasureText } from './textWidth'
import type { LabelFont } from './fontStyle'

/** Size of a rendered `$...$` / `$$...$$` math segment. Pluggable, like `MeasureText`, so
 *  that this module never pulls in MathJax: the app passes `renderMathToSvg` from
 *  `mathRender.ts`, while the standalone core build (`src/lib.ts`) goes without. */
export type MeasureMath = (source: string, display: boolean, fontSize: number) => { widthPx: number; heightPx: number }

export interface LayoutOptions {
  fontSize: number
  /** Vertical distance between depth rows for branching (non-terminal) nodes. */
  rowHeight: number
  siblingGap: number
  minNodeWidth: number
  /** Gap between a node's label baseline and whatever hangs below it (children edges, or a triangle). */
  labelGap: number
  /** Nominal apex-to-base height of a triangle, used only to reserve room for it. The
   *  triangle is drawn down to the next row (see `LayoutNode.rowBelow`), so that its
   *  yield text lines up with the nodes there. */
  triangleHeight: number
  measureText: MeasureText
  /** Omit when math isn't supported: a math segment is then laid out as one line of
   *  ordinary text, i.e. as its raw TeX source. */
  measureMath?: MeasureMath
  /** Stroke width, in pt, for the tree's own branches (not movement arrows/connectors
   *  -- those default to this same width but can be overridden per-tag, see
   *  core/lineStyle.ts). */
  branchWidthPt: number
  /** The vertical scale the tree is drawn at (\treesize), which decides how close
   *  things at different heights may come. Omit for 1. */
  scaleY?: number
  /** The horizontal scale the tree is drawn at (\treesize). Below 1, the layout keeps
   *  words and lines from meeting once `x` is multiplied by it: what they draw takes
   *  1/scaleX as much room here, and only the gaps between them shrink. Omit for 1. */
  scaleX?: number
  /** The labels' typeface (\fontstyle, see `applyFontStyle`); omit for the default,
   *  Times New Roman with Yu Mincho. */
  font?: LabelFont
  /** The `\linestyle` styles (`parseDocument`'s `lineStyles`). Given, the layout keeps the
   *  upright stretches of square and rounded connectors clear of words and branches, as
   *  it does branches (v0.9.2); omitted, it lays the tree out without regard to them. */
  lineStyles?: Map<string, LineStyleSpec>
}

export const defaultLayoutOptions: LayoutOptions = {
  fontSize: 16,
  rowHeight: 56,
  siblingGap: 24,
  minNodeWidth: 24,
  labelGap: 6,
  triangleHeight: 36,
  measureText: approximateMeasureText,
  branchWidthPt: 1,
}

export interface LayoutNode {
  node: TreeNode
  x: number
  y: number
  width: number
  depth: number
  /** Distance from this row down to the next one (also where nothing is on it). */
  rowBelow: number
  /** For an unlabeled phrase under a roof: how far below its row it starts (px, part of
   *  `y`). \treesize does not shrink it (see `resolvePos`). */
  drop?: number
  children: LayoutNode[]
}

export interface LayoutResult {
  root: LayoutNode
  width: number
  height: number
  nodesByPath: Map<string, LayoutNode>
}

function hasMathSegment(segments: LabelSegment[] | undefined): boolean {
  return (segments ?? []).some((s) => s.script === 'math')
}

/** A single segment's own width -- math via `measureMath`, everything else
 *  (including sub/sup, at full fontSize -- their visually-smaller rendered size was
 *  already not reflected in width even before math segments existed) via the usual
 *  `measureText`. Exported so the SVG renderer can lay out a mixed plain/math label
 *  with per-segment cursor advances that exactly match what the layout engine assumed,
 *  keeping centering consistent with the horizontal space actually reserved. */
export function measureSegmentWidth(seg: LabelSegment, opts: LayoutOptions): number {
  if (seg.space) return spaceWidth(seg.space, opts)
  if (seg.script === 'math' && opts.measureMath) return opts.measureMath(seg.text, seg.display ?? false, opts.fontSize).widthPx
  return opts.measureText(seg.text, opts.fontSize, opts.font?.css)
}

/** A `\quad`-like space's width, in px (less than 0 for `\!`). */
export function spaceWidth(space: LabelSpace, opts: LayoutOptions): number {
  if (space.word) return opts.measureText(' ', opts.fontSize, opts.font?.css)
  if (space.pt !== undefined) return ptToPx(space.pt)
  return (space.em ?? 0) * opts.fontSize
}

/** Whether a label has a space command or a part in `\rlap`/`\llap`, and so must be
 *  placed piece by piece (`placeSegments`). */
export function hasPlacedParts(segments: LabelSegment[] | undefined): boolean {
  return (segments ?? []).some((s) => s.space !== undefined || s.lap !== undefined)
}

/** Where each segment of a label goes: its left edge, from the point the label is centered
 *  on, and its width; and how far the label reaches to either side of that point. What is
 *  in `\rlap{…}` starts where it is written and `\llap{…}` ends there, both taking no room,
 *  so the rest is what is centered: `NP\rlap{-ga}` has its branches under "NP". `drawn`:
 *  sub- and superscripts at the smaller size they are drawn at (see `LabelText` in
 *  TreeCanvas), else at full size, as the layout reserves room for them. */
export function placeSegments(segments: LabelSegment[], opts: LayoutOptions, drawn: boolean): { lefts: number[]; widths: number[]; left: number; right: number } {
  const widths = segments.map((seg) =>
    drawn && (seg.script === 'sub' || seg.script === 'sup') ? opts.measureText(seg.text, opts.fontSize * 0.68, opts.font?.css) : measureSegmentWidth(seg, opts),
  )
  const lefts: number[] = []
  let cursor = 0
  for (let i = 0; i < segments.length; ) {
    const lap = segments[i].lap
    if (lap === undefined) {
      lefts.push(cursor)
      cursor += widths[i++]
      continue
    }
    let end = i
    while (end < segments.length && segments[end].lap === lap) end++
    const total = widths.slice(i, end).reduce((a, b) => a + b, 0)
    let x = lap === 'right' ? cursor : cursor - total
    for (; i < end; i++) {
      lefts.push(x)
      x += widths[i]
    }
  }
  const half = cursor / 2
  for (let i = 0; i < lefts.length; i++) lefts[i] -= half
  let left = Math.abs(half)
  let right = Math.abs(half)
  lefts.forEach((l, i) => {
    left = Math.max(left, -l, -(l + widths[i]))
    right = Math.max(right, l + widths[i], l)
  })
  return { lefts, widths, left, right }
}

/** How far a label reaches left and right of the point it is centered on, at the widths
 *  the layout uses. */
export function labelSides(segments: LabelSegment[], opts: LayoutOptions): { left: number; right: number } {
  if (!hasPlacedParts(segments)) {
    const w = measureSegmentsWidth(segments, opts)
    return { left: w / 2, right: w / 2 }
  }
  const { left, right } = placeSegments(segments, opts, false)
  return { left, right }
}

/** One piece of a label as Word draws it: a segment, with `after` px (less than 0) taken
 *  off after its last letter; or a space of `gap` px. */
export type LabelPiece = { seg: LabelSegment; after?: number } | { gap: number }

/** A label as Word draws it. Word puts no letter left of the one before it (it takes
 *  a letter's spacing down to its width and no further, as seen in Word 365), so:
 *  - a space less than 0 (`\!`) narrows the letter before it, as far as Word lets it;
 *  - parts in `\llap` at the label's start and `\rlap` at its end are plain text, and the
 *    label's box is moved `shift` px right of its point instead, so that the rest stays
 *    centered there; one in the middle of the label is plain text too, side by side
 *    with what follows rather than over it. */
export function labelPieces(segments: LabelSegment[], opts: LayoutOptions): { pieces: LabelPiece[]; shift: number } {
  let first = 0
  while (first < segments.length && segments[first].lap === 'left') first++
  let last = segments.length
  while (last > first && segments[last - 1].lap === 'right') last--
  const width = (from: number, to: number) => segments.slice(from, to).reduce((w, s) => w + measureSegmentWidth(s, opts), 0)
  const pieces: LabelPiece[] = []
  let pending = 0
  const flush = () => {
    if (pending > 0) pieces.push({ gap: pending })
    else if (pending < 0) {
      const prev = pieces[pieces.length - 1]
      if (prev && 'seg' in prev && prev.seg.script !== 'math' && prev.seg.text.length > 0) prev.after = (prev.after ?? 0) + pending
    }
    pending = 0
  }
  for (const seg of segments) {
    if (seg.space) {
      pending += spaceWidth(seg.space, opts)
      continue
    }
    flush()
    pieces.push({ seg })
  }
  flush()
  return { pieces, shift: (width(last, segments.length) - width(0, first)) / 2 }
}

/** A label containing a `$...$` segment can't be measured as one flattened string (the
 *  math segment's raw TeX source isn't display text at all) -- each segment is measured
 *  on its own instead and summed. This ignores cross-segment kerning, but the existing
 *  sub/sup handling already accepts a looser width model than true glyph metrics, so
 *  this is consistent with, not a regression from, the current level of precision. */
function measureSegmentsWidth(segments: LabelSegment[], opts: LayoutOptions): number {
  return segments.reduce((sum, seg) => sum + measureSegmentWidth(seg, opts), 0)
}

/** Room kept on both sides of a label, together: 12px at the default 16px, and in step
 *  with the text at other sizes (\fontstyle). */
const labelMargin = (opts: LayoutOptions) => opts.fontSize * 0.75

/** The room a label takes left and right of its point, margin included. */
function labelRoom(segments: LabelSegment[], opts: LayoutOptions): { left: number; right: number } {
  if (!hasPlacedParts(segments)) {
    const width = hasMathSegment(segments) ? measureSegmentsWidth(segments, opts) : opts.measureText(plainText(segments), opts.fontSize, opts.font?.css)
    const half = Math.max(opts.minNodeWidth, width + labelMargin(opts)) / 2
    return { left: half, right: half }
  }
  const { left, right } = placeSegments(segments, opts, false)
  const m = labelMargin(opts) / 2
  return { left: Math.max(opts.minNodeWidth / 2, left + m), right: Math.max(opts.minNodeWidth / 2, right + m) }
}

/** A label's width, as `LayoutNode.width`: as wide on both sides as on its wider one. */
function measureLabelWidth(node: TreeNode, opts: LayoutOptions): number {
  // A child written `=name` takes the room of the named node's label (see `TreeNode.shared`).
  if (node.shared) return 2 * Math.max(...Object.values(labelRoom(node.shared.label, opts)))
  // An unlabeled node is just a junction point -- it shouldn't reserve label-sized
  // room; its footprint is whatever its children actually need.
  if (node.label.length === 0) return 0
  const { left, right } = labelRoom(node.label, opts)
  return 2 * Math.max(left, right)
}

function measureYieldWidth(node: TreeNode, opts: LayoutOptions): number {
  const { left, right } = labelRoom(node.triangleYield ?? [], opts)
  return 2 * Math.max(left, right)
}

/** How much taller than one normal text line this node's own label is, in px (0 for an
 *  ordinary label -- the common case, where row spacing is untouched). Only a node's
 *  own label counts, not its triangle yield: yield text hanging below a triangle body
 *  is a fixed, node-local footprint already, not something that pushes the *next*
 *  depth's row down, so a tall yield formula doesn't currently get extra room reserved
 *  for it (a deliberate scope limit -- the feature-structure use case this targets is
 *  overwhelmingly on node labels, not leaf yield text). */
export function measureLabelHeight(node: TreeNode, opts: LayoutOptions): number {
  if (!opts.measureMath) return 0
  let maxHeight = 0
  for (const seg of node.label) {
    if (seg.script !== 'math') continue
    const h = opts.measureMath(seg.text, seg.display ?? false, opts.fontSize).heightPx
    if (h > maxHeight) maxHeight = h
  }
  return maxHeight
}

interface SubtreeResult {
  root: LocalNode
  shape: Shape
}

interface LocalNode {
  node: TreeNode
  localX: number
  width: number
  /** Where the node's label starts, on screen (\treesize applied). */
  top: number
  depth: number
  children: LocalNode[]
}

/** What a subtree draws: its words and labels, and its lines (branches, triangles,
 *  domains). Words keep `siblingGap` from words; anything else needs less room. */
interface Shape {
  text: Outline
  line: Outline
}

interface Context {
  opts: LayoutOptions
  rowY: number[]
  scaleY: number
  /** How much wider than drawn a width counts here: 1 / scaleX when \treesize narrows
   *  the tree (see `LayoutOptions.scaleX`), else 1. */
  widen: number
  domains: Map<string, DomainSpec[]>
  /** The slope each group of forks is spread to at least (x per y, node to node), by
   *  the path of the group's first fork (see `buildSubtree`). */
  slopes: Map<string, number>
  /** What each fork needed, packed as tight as its subtrees allow, by group. */
  needed: Map<string, number[]>
  /** The upright stretches of square connectors, by the node they hang from (see
   *  `squareLegs`). */
  legs: Map<string, Leg[]>
  /** A `=name` child whose room is left out, to see whether it can go on its node (see
   *  `alignedOffset`). */
  skip?: string
}

/** A node and where it is, for `alignedOffset`. */
interface Spot {
  node: TreeNode
  x: number
  y: number
}

/** Where `next`, standing right of `placed`, would put a `=name` child of its on the
 *  node it names: when that child is the leftmost of `next` on its row and the node the
 *  rightmost of `placed` on the same row, nothing between them, the two go in one place,
 *  so that the branch to it is as long as the one beside it (user's choice, 2026-12-26).
 *  The offset to move `next` by, and the child's path; undefined when there is none. */
function alignedOffset(placed: Spot[], next: Spot[]): { offset: number; slot: string } | undefined {
  let best: { offset: number; slot: string } | undefined
  for (const s of next) {
    if (!s.node.shared) continue
    const onRow = (list: Spot[]) => list.filter((o) => Math.abs(o.y - s.y) < 0.5)
    if (onRow(next).some((o) => o.x < s.x - 1e-6)) continue
    const before = onRow(placed)
    if (before.length === 0) continue
    const rightmost = before.reduce((a, b) => (b.x > a.x ? b : a))
    if (rightmost.node.path !== s.node.shared.path) continue
    const offset = rightmost.x - s.x
    if (!best || offset > best.offset) best = { offset, slot: s.node.path }
  }
  return best
}

function spotsOf(n: LocalNode, dx: number, out: Spot[] = []): Spot[] {
  out.push({ node: n.node, x: n.localX + dx, y: n.top })
  n.children.forEach((c) => spotsOf(c, dx, out))
  return out
}

/** Where a square (or rounded) connector goes down from a node: `dx` from the node's
 *  point, at its full widths (the part of its text it starts at, else 0), down to the bus
 *  under the deeper of its two ends, `otherDepth` the other end's depth. */
interface Leg {
  dx: number
  otherDepth: number
}

/** How far below the lower end's words a square connector's level stretch runs, at
 *  the least, px: as `defaultElbowBusPoint` and `SQUARE_CLEARANCE` in render/geometry.ts. */
const LEG_BELOW = 30

/** The upright stretches of the square and rounded connectors (user's request,
 *  2026-12-26): each end has one, going down from its words to the level stretch. The
 *  layout keeps them clear of words and branches as it keeps a branch, so that a connector
 *  between I and John in [I [vP John [v' wondered-v …]]] does not run down through
 *  "wondered-v": the branches of vP spread out instead. */
function squareLegs(tree: TreeNode, lineStyles: Map<string, LineStyleSpec>, opts: LayoutOptions): Map<string, Leg[]> {
  const legs = new Map<string, Leg[]>()
  if (tree.sentence) return legs
  const byPath = new Map<string, TreeNode>()
  const visit = (n: TreeNode) => {
    byPath.set(n.path, n)
    n.children.forEach(visit)
  }
  visit(tree)
  // Depth within its own tree (a set's trees start at depth 0 each).
  const depthOf = (path: string) => path.split('-').length - (tree.rows ? 2 : 1)
  for (const c of detectConnectors(tree)) {
    const { shape } = resolveLineStyle(c.tag, lineStyles, opts.branchWidthPt)
    if (shape !== 'square' && shape !== 'rounded') continue
    const ends = [
      { path: c.fromPath, anchor: c.fromAnchor, occurrence: c.fromOccurrence, other: c.toPath },
      { path: c.toPath, anchor: c.toAnchor, occurrence: c.toOccurrence, other: c.fromPath },
    ]
    for (const e of ends) {
      const node = byPath.get(e.path)
      if (!node) continue
      const dx = e.anchor !== undefined ? partCenter(node.label, e.anchor, e.occurrence ?? 0, opts) : 0
      if (dx === undefined) continue
      legs.set(e.path, [...(legs.get(e.path) ?? []), { dx, otherDepth: depthOf(e.other) }])
    }
  }
  return legs
}

/** The middle of the part of a label named `name` (its `occurrence`-th), from the
 *  label's point, as drawn (see `namedPart` in render/geometry.ts). */
function partCenter(segments: LabelSegment[], name: string, occurrence: number, opts: LayoutOptions): number | undefined {
  const index = segments.flatMap((s, i) => (s.anchor === name ? [i] : []))[occurrence]
  if (index === undefined) return undefined
  const { lefts, widths } = placeSegments(segments, opts, !segments.some((s) => s.script === 'math'))
  const last = Math.min(index + (segments[index].anchorSpan ?? 1), segments.length) - 1
  return (lefts[index] + lefts[last] + widths[last]) / 2
}

/** Room between a word and a line, and between two lines, in font sizes. */
const TEXT_LINE_GAP = 0.25
const LINE_LINE_GAP = 0.5

/** The share of a group's forks spread to one common slope; the rest, which need more,
 *  keep a gentler one (user's choice, 2026-12-22: about 80%, at least one left out). A phrase under a roof,
 *  whose branches are short, keeps its own slope, as a triangle does. */
const SLOPE_SHARE = 0.8

/** How far below its row a node starts, on screen: an unlabeled phrase (or triangle)
 *  under a roof starts `ROOF_DROP` lower, which \treesize does not shrink. */
function nodeTop(depth: number, dropped: boolean, ctx: Context): number {
  const { rowY, scaleY, opts } = ctx
  const y = rowY[depth] * scaleY
  if (!dropped) return y
  const drop = ROOF_DROP * opts.fontSize
  return y + drop * scaleY + dropShiftOf(drop, rowY[depth + 1] - rowY[depth] - drop, scaleY)
}

/** See `dropShift`. */
function dropShiftOf(drop: number, rowBelow: number, scaleY: number): number {
  if (drop === 0 || scaleY >= 1) return 0
  const room = (rowBelow + drop) * scaleY - drop / 3
  return Math.max(drop * scaleY, Math.min(drop, room)) - drop * scaleY
}

/** What the renderers add to a node's scaled y so that its `LayoutNode.drop` keeps its
 *  full size when \treesize shrinks the rows, as long as a third of it is left for its
 *  branches below. */
export function dropShift(n: LayoutNode, scaleY = 1): number {
  return dropShiftOf(n.drop ?? 0, n.rowBelow, scaleY)
}

function isDropped(node: TreeNode, underRoof: boolean): boolean {
  return underRoof && node.label.length === 0 && (node.children.length > 0 || node.isTriangle)
}

/** Where the branches down from a node start (as `branchStartY` in render/geometry.ts). */
function branchStart(node: TreeNode, top: number, opts: LayoutOptions): number {
  if (node.label.length === 0) return top
  const edge = top + opts.fontSize + opts.labelGap
  const mathHeight = measureLabelHeight(node, opts)
  return mathHeight > 0 ? Math.max(edge, top + mathHeight + opts.labelGap) : edge
}

/** The height a label's letters take, below its top. */
function labelBand(segments: LabelSegment[], opts: LayoutOptions): [number, number] {
  const f = opts.fontSize
  const mathHeight = segments.some((s) => s.script === 'math') && opts.measureMath ? Math.max(...segments.filter((s) => s.script === 'math').map((s) => opts.measureMath!(s.text, s.display ?? false, f).heightPx)) : 0
  const top = segments.some((s) => s.script === 'sup') ? 0.1 * f : 0.25 * f
  const bottom = f * (segments.some((s) => s.script === 'sub') ? 1.45 : 1.25)
  return [mathHeight > 0 ? 0 : top, Math.max(bottom, mathHeight)]
}

/** Everything a laid-out subtree draws, in its own x and screen y. */
function shapeOf(root: LocalNode, ctx: Context): Shape {
  const shape: Shape = { text: new Outline(), line: new Outline() }
  const visit = (n: LocalNode) => {
    partsOf(n, ctx, shape)
    n.children.forEach(visit)
  }
  visit(root)
  return shape
}

/** What a node draws itself: its label, its branches (or triangle) and its domains. */
function partsOf(n: LocalNode, ctx: Context, { text, line }: Shape) {
  const { opts, rowY, scaleY, widen: k } = ctx
  {
    const { node, localX: x, top } = n
    if (node.shared) {
      if (node.path === ctx.skip) return
      // Nothing is drawn there, but it is kept clear as that label would be, so that
      // the mother's branches keep the angle and length they would have over it (user's
      // choice, 2026-12-26).
      const half = (n.width / 2) * k
      const [t, b] = labelBand(node.shared.label, opts)
      text.box(x - half, top + t, x + half, top + b)
      return
    }
    if (node.label.length > 0) {
      const { left, right } = labelRoom(node.label, opts)
      const [t, b] = labelBand(node.label, opts)
      text.box(x - left * k, top + t, x + right * k, top + b)
    } else {
      line.box(x - 0.5 * k, top, x + 0.5 * k, top + 1)
    }
    // The upright stretches of square connectors hanging from it, down to their bus.
    for (const leg of ctx.legs.get(node.path) ?? []) {
      const from = top + labelBand(node.label, opts)[1]
      const other = (rowY[leg.otherDepth] ?? rowY[rowY.length - 1]) * scaleY + opts.fontSize * 1.3
      const lx = x + leg.dx * k
      line.segment({ x: lx, y: from }, { x: lx, y: Math.max(from, other) + LEG_BELOW }, (ptToPx(opts.branchWidthPt) / 2) * k)
    }
    const start = branchStart(node, top, opts)
    const base = Math.max((rowY[n.depth + 1] ?? rowY[n.depth] + opts.rowHeight) * scaleY, start + 4)
    if (node.isTriangle) {
      const w = measureYieldWidth(node, opts) * k
      line.polygon([{ x, y: start }, { x: x + w / 2, y: base }, { x: x - w / 2, y: base }])
      const [t, b] = labelBand(node.triangleYield ?? [], opts)
      text.box(x - w / 2, base + t, x + w / 2, base + b)
    } else if (node.roof) {
      const l = Math.min(...n.children.map((c) => c.localX - (Math.max(c.width, opts.minNodeWidth) / 2) * k))
      const r = Math.max(...n.children.map((c) => c.localX + (Math.max(c.width, opts.minNodeWidth) / 2) * k))
      line.polygon([{ x, y: start }, { x: r, y: base }, { x: l, y: base }])
    } else {
      n.children.forEach((c, i) => {
        const style = node.branchStyles?.[i]
        // The branch to a node written elsewhere (`=name`) goes there, across the tree.
        if (style?.lineType === 'none' || c.node.shared) return
        line.segment({ x, y: start }, { x: c.localX, y: c.top }, (ptToPx(style?.widthPt ?? opts.branchWidthPt) / 2) * k)
      })
    }
    for (const spec of ctx.domains.get(node.path) ?? []) domainOutline(n, spec, ctx, line)
  }
}

/** A `\domain` around `top`, as render/domainGeometry.ts draws it. */
function domainOutline(top: LocalNode, spec: DomainSpec, ctx: Context, into: Outline) {
  const { opts, rowY, scaleY, widen: k } = ctx
  const pad = ptToPx(spec.paddingPt)
  const padX = pad * k
  const points: Point[] = []
  const box = (x1: number, y1: number, x2: number, y2: number) =>
    points.push({ x: x1 - padX, y: y1 - pad }, { x: x2 + padX, y: y1 - pad }, { x: x2 + padX, y: y2 + pad }, { x: x1 - padX, y: y2 + pad })
  const visit = (n: LocalNode) => {
    if (n.node.shared) return
    if (n.node.label.length > 0) {
      const { left, right } = labelSides(n.node.label, opts)
      const bottom = Math.max(n.top + opts.fontSize * 1.25, n.top + measureLabelHeight(n.node, opts))
      box(n.localX - left * k, n.top + opts.fontSize * 0.1, n.localX + right * k, bottom)
    } else {
      points.push({ x: n.localX, y: n.top - pad })
    }
    if (n.node.isTriangle) {
      const start = branchStart(n.node, n.top, opts)
      const base = Math.max((rowY[n.depth + 1] ?? rowY[n.depth] + opts.rowHeight) * scaleY, start + 4)
      const bottom = n.node.triangleYield ? base + opts.fontSize * 1.25 : base
      box(n.localX - (n.width / 2) * k, base, n.localX + (n.width / 2) * k, bottom)
    }
    n.children.forEach(visit)
  }
  visit(top)
  if (spec.shape === 'hull') {
    const apexY = top.node.label.length > 0 ? top.top + opts.fontSize * 0.1 - pad - opts.fontSize * 0.6 : top.top - pad
    into.polygon(houseShape({ x: top.localX, y: apexY }, points))
    return
  }
  const minX = Math.min(...points.map((q) => q.x))
  const minY = Math.min(...points.map((q) => q.y))
  const maxX = Math.max(...points.map((q) => q.x))
  const maxY = Math.max(...points.map((q) => q.y))
  if (spec.shape === 'square' || spec.shape === 'rounded') {
    into.box(minX, minY, maxX, maxY)
    return
  }
  const w = ((maxX - minX) * (Math.SQRT2 - 1)) / 2
  const h = ((maxY - minY) * (Math.SQRT2 - 1)) / 2
  into.ellipse(minX - w, minY - h, maxX + w, maxY + h)
}

/** How far right of the subtrees before it (`placed`) a sister must go. */
function offsetFor(placed: Shape, next: Shape, opts: LayoutOptions): number {
  const f = opts.fontSize
  return Math.max(
    separation(placed.text, next.text, opts.siblingGap),
    separation(placed.text, next.line, TEXT_LINE_GAP * f),
    separation(placed.line, next.text, TEXT_LINE_GAP * f),
    separation(placed.line, next.line, LINE_LINE_GAP * f),
  )
}

/** Lays out a subtree: its children side by side, each as far left as what it draws
 *  allows at every height, then spread apart to its group's slope if they came closer.
 *  A group is a fork and the forks down its last branches (IP, I', VP in
 *  [IP NP [I' I [VP V NP]]]): their left branches line up along one straight line, and
 *  are spread alike, while a specifier (NP here) starts a group of its own (user's
 *  choice, 2026-12-22). `group` is the path of the group's first fork. */
function buildSubtree(node: TreeNode, depth: number, underRoof: boolean, ctx: Context, group = node.path): SubtreeResult {
  const { opts } = ctx
  const top = nodeTop(depth, isDropped(node, underRoof), ctx)
  const labelWidth = measureLabelWidth(node, opts)
  if (node.isTriangle || isTerminal(node)) {
    const width = node.isTriangle ? Math.max(labelWidth, measureYieldWidth(node, opts)) : labelWidth
    const root: LocalNode = { node, localX: 0, width, top, depth, children: [] }
    return { root, shape: shapeOf(root, ctx) }
  }

  const lastChild = node.children.length - 1
  const childResults = node.children.map((c, i) => buildSubtree(c, depth + 1, node.roof === true, ctx, i === lastChild ? group : c.path))
  const placed: Shape = { text: new Outline(), line: new Outline() }
  const offsets: number[] = []
  const spots: Spot[] = []
  let aligned = false
  childResults.forEach((cr, i) => {
    let offset = i === 0 ? 0 : Math.max(offsets[i - 1], offsetFor(placed, cr.shape, opts))
    // A `=name` child put on the node it names, beside it (see `alignedOffset`).
    const align = i === 0 ? undefined : alignedOffset(spots, spotsOf(cr.root, 0))
    if (align && align.offset >= offsets[i - 1] && offsetFor(placed, shapeOf(cr.root, { ...ctx, skip: align.slot }), opts) <= align.offset + 0.5) {
      offset = align.offset
      aligned = true
    }
    offsets.push(offset)
    placed.text.add(cr.shape.text, offset)
    placed.line.add(cr.shape.line, offset)
    spotsOf(cr.root, offset, spots)
  })

  // A fork drawn with two branches or more is spread to its group's slope, its children
  // moved apart evenly. Triangles and roofs keep their own angle, and so does a fork with
  // a `=name` child put on its node, which spreading would take off it again.
  const drawn = node.children.filter((_, i) => node.branchStyles?.[i]?.lineType !== 'none').length
  const last = offsets.length - 1
  if (!aligned && !node.roof && !isDropped(node, underRoof) && drawn >= 2 && last > 0) {
    const dy = childResults[0].root.top - top
    const spread = (offsets[last] - offsets[0]) / 2
    if (dy > 0) {
      ctx.needed.set(group, [...(ctx.needed.get(group) ?? []), spread / dy])
      const extra = Math.max(0, (ctx.slopes.get(group) ?? 0) * dy - spread) * 2
      if (extra > 0) offsets.forEach((_, i) => (offsets[i] += (extra * i) / last))
    }
  }

  const positioned = childResults.map((cr, i) => shiftLocal(cr.root, offsets[i]))
  const centerX = (positioned[0].localX + positioned[last].localX) / 2
  const root: LocalNode = { node, localX: 0, width: labelWidth, top, depth, children: positioned.map((c) => shiftLocal(c, -centerX)) }
  const extended = extendBranches(root, opts)
  if (extended) return { root: extended, shape: shapeOf(extended, ctx) }
  // What the children draw, where they now are, and what this node adds.
  const shape: Shape = { text: new Outline(), line: new Outline() }
  childResults.forEach((cr, i) => {
    shape.text.add(cr.shape.text, offsets[i] - centerX)
    shape.line.add(cr.shape.line, offsets[i] - centerX)
  })
  partsOf(root, ctx, shape)
  return { root, shape }
}

/** Where an outermost branch of `local` runs through a pass-through node (no label, all
 *  other branches `none`), moves what hangs at its far end outward so that the branch
 *  goes on at the angle it set out with, like a sister branch drawn one or more rows
 *  longer. Returns null when there is nothing to move. */
function extendBranches(local: LocalNode, opts: LayoutOptions): LocalNode | null {
  const firstRow = local.node.label.length > 0 ? opts.rowHeight - opts.fontSize - opts.labelGap : opts.rowHeight
  if (firstRow <= 0 || local.children.length < 2 || local.node.roof) return null
  let moved = false
  const extend = (n: LocalNode, rows: number, slope: number): LocalNode => {
    const index = passThroughIndex(n.node)
    const x = slope * (firstRow + rows * opts.rowHeight)
    const dx = x - n.localX
    if (index < 0) {
      if (dx * slope <= 0) return n // already further out than that
      moved = true
      return shiftLocal(n, dx)
    }
    return { ...n, children: n.children.map((c, i) => (i === index ? extend(c, rows + 1, slope) : c)) }
  }
  const last = local.children.length - 1
  const children = local.children.map((c, i) =>
    (i === 0 || i === last) && passThroughIndex(c.node) >= 0 ? extend(c, 0, c.localX / firstRow) : c,
  )
  return moved ? { ...local, children } : null
}

function shiftLocal(n: LocalNode, dx: number): LocalNode {
  return { ...n, localX: n.localX + dx, children: n.children.map((c) => shiftLocal(c, dx)) }
}

function toLayoutNode(
  local: LocalNode,
  depth: number,
  offsetX: number,
  opts: LayoutOptions,
  rowY: number[],
  nodesByPath: Map<string, LayoutNode>,
  underRoof = false,
): LayoutNode {
  // Every node -- leaf, triangle, or branching -- sits at its own structural depth.
  // Sisters therefore always share a height, since they share a parent and depth. Only
  // an unlabeled phrase (or triangle) under a roof starts a little lower, so that its
  // branches do not meet at the roof's base.
  const drop = isDropped(local.node, underRoof) ? ROOF_DROP * opts.fontSize : 0
  const y = rowY[depth] + drop
  const ln: LayoutNode = {
    node: local.node,
    x: local.localX + offsetX,
    y,
    ...(drop > 0 && { drop }),
    width: local.width,
    depth,
    rowBelow: rowY[depth + 1] - y,
    children: local.children.map((c) => toLayoutNode(c, depth + 1, offsetX, opts, rowY, nodesByPath, local.node.roof === true)),
  }
  nodesByPath.set(local.node.path, ln)
  return ln
}

/** How far below its row an unlabeled phrase under a roof starts, in font sizes: about
 *  where the words beside it are written, and clear of the roof's base whatever
 *  \treesize says (user's choice, 2026-12-22: half to two thirds of a line). */
const ROOF_DROP = 0.6

/** Cumulative Y offset for each depth. Ordinarily identical to `depth * opts.rowHeight`
 *  (and exactly that when no label in the tree contains a math segment -- the loop
 *  below is then a no-op), but a depth containing an unusually tall label (e.g. a
 *  multi-row feature matrix) pushes every deeper row down to make room, rather than
 *  letting the tall label collide with its children's row. Deliberately reserves a bit
 *  more than the minimum a renderer needs (see `measureLabelHeight` call sites in
 *  `render/geometry.ts` and `export/ooxml.ts`) so small cross-renderer differences in
 *  exact clearance can never cause a visual collision. */
function computeRowY(tree: TreeNode, opts: LayoutOptions): number[] {
  const extraBelow: number[] = []
  let maxDepth = 0
  function walk(node: TreeNode, depth: number) {
    if (depth > maxDepth) maxDepth = depth
    const labelHeight = measureLabelHeight(node, opts)
    if (labelHeight > 0) {
      const needed = labelHeight + opts.labelGap + opts.fontSize * (node.isTriangle ? 1 : 0.5)
      if (needed > (extraBelow[depth] ?? 0)) extraBelow[depth] = needed
    }
    for (const child of node.children) walk(child, depth + 1)
  }
  walk(tree, 0)

  const rowY: number[] = [0]
  // One row past the deepest node: a triangle there still reaches down to it.
  for (let d = 1; d <= maxDepth + 1; d++) {
    rowY[d] = rowY[d - 1] + Math.max(opts.rowHeight, extraBelow[d - 1] ?? 0)
  }
  return rowY
}

export function layoutTree(tree: TreeNode, options: Partial<LayoutOptions> = {}): LayoutResult {
  const opts: LayoutOptions = { ...defaultLayoutOptions, ...options }
  const domains = new Map<string, DomainSpec[]>()
  for (const d of tree.domains ?? []) domains.set(d.path, [...(domains.get(d.path) ?? []), d])
  const legs = opts.lineStyles ? squareLegs(tree, opts.lineStyles, opts) : new Map<string, Leg[]>()
  if (!tree.rows) {
    const { root, width, height, nodesByPath } = layoutOne(tree, opts, domains, legs)
    return { root, width, height, nodesByPath }
  }
  return layoutSet(tree, tree.rows, opts, domains, legs)
}

/** Room between two trees side by side, and between two rows, in font sizes; a
 *  sentence's lines leave room for the lines drawn under and over their words. */
const SET_GAP = 3
const SET_ROW_GAP = 2
const SENTENCE_ROW_GAP = 2.5

/** Several trees (`TreeNode.rows`), each laid out on its own: those of a row side by
 *  side, their tops level, the rows one under another, centered (a sentence's lines
 *  start at the left). The root stands where the first tree's root is, and is not drawn. */
function layoutSet(set: TreeNode, rows: number[], opts: LayoutOptions, domains: Map<string, DomainSpec[]>, legs: Map<string, Leg[]>): LayoutResult {
  const parts = set.children.map((c) => layoutOne(c, opts, domains, legs))
  const count = Math.max(...rows) + 1
  // `\gap[rows, trees]`, as shares of the defaults.
  const treeGap = SET_GAP * opts.fontSize * (set.gap?.trees ?? 1)
  const rowGap = (set.sentence ? SENTENCE_ROW_GAP : SET_ROW_GAP) * opts.fontSize * (set.gap?.rows ?? 1)
  // Each tree's x in its row: `treeGap` right of the one before, or where a `=name`
  // child of its goes on the node it names in the one before (see `alignedOffset`).
  const xs: number[] = []
  const rowWidth = Array.from({ length: count }, (_, r) => {
    const placed: Shape = { text: new Outline(), line: new Outline() }
    const spots: Spot[] = []
    let end = -Infinity
    parts.forEach((p, i) => {
      if (rows[i] !== r) return
      let x = end === -Infinity ? 0 : end + treeGap
      const own = [...p.nodesByPath.values()].map((n) => ({ node: n.node, x: n.x, y: n.y }))
      const align = end === -Infinity ? undefined : alignedOffset(spots, own)
      if (align && offsetFor(placed, p.shapeWithout(align.slot), opts) <= align.offset + 0.5) x = align.offset
      xs[i] = x
      placed.text.add(p.shape.text, x)
      placed.line.add(p.shape.line, x)
      spots.push(...own.map((s) => ({ ...s, x: s.x + x })))
      end = Math.max(end, x + p.width)
    })
    return end
  })
  const width = Math.max(...rowWidth)
  const nodesByPath = new Map<string, LayoutNode>()
  let top = 0
  let height = 0
  const roots: LayoutNode[] = []
  for (let r = 0; r < count; r++) {
    const start = set.sentence ? 0 : (width - rowWidth[r]) / 2
    let rowHeight = 0
    parts.forEach((p, i) => {
      if (rows[i] !== r) return
      const x = start + xs[i]
      const shift = (n: LayoutNode): LayoutNode => {
        const moved = { ...n, x: n.x + x, y: n.y + top, children: n.children.map(shift) }
        nodesByPath.set(n.node.path, moved)
        return moved
      }
      roots[i] = shift(p.root)
      rowHeight = Math.max(rowHeight, p.height)
    })
    height = top + rowHeight
    top = height + rowGap
  }
  const first = roots[0]
  const root: LayoutNode = { node: set, x: first.x, y: first.y, width: 0, depth: 0, rowBelow: 0, children: roots }
  nodesByPath.set(set.path, root)
  return { root, width, height, nodesByPath }
}

/** One tree laid out, with what it draws (see `layoutSet`). */
type OneTree = LayoutResult & { shape: Shape; shapeWithout: (slot: string) => Shape }

function layoutOne(tree: TreeNode, opts: LayoutOptions, domains: Map<string, DomainSpec[]>, legs: Map<string, Leg[]>): OneTree {
  const rowY = computeRowY(tree, opts)
  const base = { opts, rowY, scaleY: opts.scaleY ?? 1, widen: 1 / Math.min(1, opts.scaleX ?? 1), domains, legs }
  const build = (slopes: Map<string, number>) => {
    const ctx: Context = { ...base, slopes, needed: new Map() }
    return { ...buildSubtree(tree, 0, false, ctx), needed: ctx.needed }
  }
  // Packed as tight as can be first. Then each group's forks are spread to the slope at
  // least `SLOPE_SHARE` of them take; the others keep the gentler slope they need.
  // Spreading the lower forks of a group makes the upper ones need more, so the slopes
  // are found again from what that gives, until they settle (each round moves them by
  // about half as much as the one before).
  let slopes = new Map<string, number>()
  let result = build(slopes)
  for (let round = 0; round < 6; round++) {
    const next = new Map<string, number>()
    for (const [group, needs] of result.needed) {
      const sorted = [...needs].sort((a, b) => a - b)
      // The most demanding fifth (at least one: often the fork a specifier hangs from)
      // keeps the slope it needs.
      const keep = sorted.length - Math.max(1, Math.floor(sorted.length * (1 - SLOPE_SHARE)))
      if (keep > 0) next.set(group, Math.max(slopes.get(group) ?? 0, sorted[keep - 1]))
    }
    const settled = [...next].every(([g, v]) => Math.abs(v - (slopes.get(g) ?? 0)) < 0.02)
    slopes = next
    result = build(slopes)
    if (settled) break
  }
  const { root: localRoot, shape } = result

  const extents = [shape.text.extent(), shape.line.extent()].filter((e) => e !== null)
  const minLeft = Math.min(...extents.map((e) => e.min))
  const offsetX = -minLeft

  const nodesByPath = new Map<string, LayoutNode>()
  const root = toLayoutNode(localRoot, 0, offsetX, opts, rowY, nodesByPath)

  const maxRight = Math.max(...extents.map((e) => e.max))
  const width = maxRight - minLeft

  // Bounding height = the deepest extent any single node actually reaches: a plain
  // leaf's own label, or (for a triangle) its label plus the triangle body and yield
  // text hanging below it. Computed per-node rather than from tree depth alone, since
  // triangles now sit at their own structural row instead of being pinned to the bottom.
  let height = 0
  for (const n of nodesByPath.values()) {
    // `computeRowY` only reserves extra room for a tall math label when something sits
    // *below* it at the next depth; a leaf (or otherwise deepest) node's own tall label
    // still needs to be included in the overall bounding height, or it gets clipped.
    const mathHeight = measureLabelHeight(n.node, opts)
    const labelBottom = mathHeight > 0 ? n.y + mathHeight : n.y + opts.fontSize
    const extent = n.node.isTriangle
      ? Math.max(labelBottom + opts.labelGap + opts.triangleHeight, n.y + n.rowBelow) + opts.fontSize * 1.3
      : labelBottom + opts.fontSize * 0.3
    if (extent > height) height = extent
  }

  // What it draws, where its nodes now are, for `layoutSet` (and the same with a `=name`
  // child's room left out, see `alignedOffset`).
  const placedShape = (s: Shape): Shape => ({ text: new Outline().add(s.text, offsetX), line: new Outline().add(s.line, offsetX) })
  const ctx: Context = { ...base, slopes, needed: new Map() }
  return { root, width, height, nodesByPath, shape: placedShape(shape), shapeWithout: (slot: string) => placedShape(shapeOf(localRoot, { ...ctx, skip: slot })) }
}
