import { defaultLayoutOptions, dropShift, labelSides, measureLabelHeight, placeSegments, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { branchLines, branchStyleOf, sharedBranches, type BranchLine, type SharedBranch } from '../core/branchStyle'
import { ptToPx, resolveLineStyle, strokeHalf, type ConnectorShape, type EndMarker, type LineStyleSpec, type PathSpec, type ResolvedLineStyle } from '../core/lineStyle'
import type { Connector } from '../core/movement'
import type { LabelSegment } from '../core/treeModel'
import { isSmallMarker, smallMarkerHalf, commandSamples, commandsPathData, pathDrawings, runCommands, type PathCommand } from './pathGeometry'
import { labelExtentPoints, labelLine, type PlacedLabel } from './lineLabel'
import { domainDrawings, domainExtentPoints, type DomainDrawing } from './domainGeometry'
import { placeSentenceConnectors } from './sentenceGeometry'
import { doubleRun, polylineData } from './doubleLine'

export interface NodeAdjustment {
  dx: number
  dy: number
}

export type Adjustments = Record<string, NodeAdjustment>

/** Same shape as a node adjustment (an {dx,dy} offset), stored per movement-arrow id. */
export type ArrowAdjustments = Record<string, NodeAdjustment>

/** Independent horizontal/vertical stretch factors applied to the whole tree (1 = 100%,
 *  unchanged). Lets the user squash/stretch the diagram's aspect ratio before exporting
 *  to an image or inserting into Word, without touching individual node positions. */
export interface AspectScale {
  x: number
  y: number
}

export const DEFAULT_ASPECT_SCALE: AspectScale = { x: 1, y: 1 }

/** A node's on-screen position: its (possibly manually-adjusted) layout position,
 *  stretched by the aspect-ratio scale. The scale is applied here -- to positions only
 *  -- rather than as a blanket rendering transform, so that branches/arrows visibly
 *  stretch while text and shapes keep their normal, undistorted size (only moving to
 *  follow their node). `scaleX`/`scaleY` default to 1 so existing callers that don't
 *  care about the aspect-ratio feature are unaffected. */
export function resolvePos(n: LayoutNode, adjustments: Adjustments, scaleX = 1, scaleY = 1): { x: number; y: number } {
  const adj = adjustments[n.node.path]
  return { x: (n.x + (adj?.dx ?? 0)) * scaleX, y: (n.y + (adj?.dy ?? 0)) * scaleY + dropShift(n, scaleY) }
}

export { dropShift }

/** Vertical breakdown from a (possibly manually-adjusted) top-y: the label sits on a
 *  shared row (see `triangleGeometry` for what hangs below a triangle node's label).
 *  An unlabeled node (hasLabel=false) has no row of its own: the incoming edge from
 *  its parent and its own outgoing edges to children all meet at exactly `topY`. */
export function nodeGeometry(topY: number, opts: LayoutOptions, hasLabel = true) {
  const labelY = hasLabel ? topY + opts.fontSize : topY
  const childEdgeY = hasLabel ? labelY + opts.labelGap : topY
  return {
    topY,
    labelY,
    childEdgeY,
  }
}

/** Where the branches down from a node start, given its (resolved) top y. A tall math
 *  label (e.g. a multi-row feature matrix) can reach past the label row's normal
 *  childEdgeY -- start below it instead, or the line would cut through the formula.
 *  `layout.ts` already reserves extra room below this row for exactly this case, so this
 *  never collides with the child row. */
export function branchStartY(n: LayoutNode, topY: number, opts: LayoutOptions): number {
  const { childEdgeY } = nodeGeometry(topY, opts, n.node.label.length > 0)
  const mathHeight = measureLabelHeight(n.node, opts)
  return mathHeight > 0 ? Math.max(childEdgeY, topY + mathHeight + opts.labelGap) : childEdgeY
}

/** A triangle's apex, base and yield baseline, given its node's (resolved) top y. The base
 *  sits where the next row begins, i.e. where the branches of the same row end, so the
 *  yield lines up with the nodes of that row whatever the height scale is. */
export function triangleGeometry(n: LayoutNode, topY: number, opts: LayoutOptions, scaleY = 1) {
  const apexY = branchStartY(n, topY, opts)
  const baseY = Math.max(topY + n.rowBelow * scaleY - dropShift(n, scaleY), apexY + MIN_TRIANGLE_HEIGHT)
  return { apexY, baseY, yieldTextY: baseY + opts.fontSize }
}

/** The triangle over a roof's children (`TreeNode.roof`): from below the node's label down
 *  to where its children's row begins, as wide as the children there. */
export function roofGeometry(n: LayoutNode, adjustments: Adjustments, opts: LayoutOptions, scaleX = 1, scaleY = 1, apexY?: number): { apex: Point; left: Point; right: Point } {
  const pos = resolvePos(n, adjustments, scaleX, scaleY)
  const t = triangleGeometry(n, pos.y, opts, scaleY)
  let left = Infinity
  let right = -Infinity
  for (const c of n.children) {
    const x = resolvePos(c, adjustments, scaleX, scaleY).x
    const half = Math.max(c.width, opts.minNodeWidth) / 2
    left = Math.min(left, x - half)
    right = Math.max(right, x + half)
  }
  if (n.children.length === 0) left = right = pos.x
  return { apex: { x: pos.x, y: apexY ?? t.apexY }, left: { x: left, y: t.baseY }, right: { x: right, y: t.baseY } }
}

/** Keeps a triangle pointing downward-open when the tree is squashed so far that the rows
 *  leave no room between label and yield. */
const MIN_TRIANGLE_HEIGHT = 4

/** The branches to draw (see `branchLines`); a node the user has dragged stays a bend. */
export function treeBranches(layout: LayoutResult, adjustments: Adjustments, opts: LayoutOptions): BranchLine[] {
  return branchLines(layout.root, opts.branchWidthPt, (path) => path in adjustments)
}

export interface Point {
  x: number
  y: number
}

/** A mother's branch to a node written elsewhere (`=name`), ready to draw. */
export interface SharedBranchDrawing extends SharedBranch {
  /** From where her branches start to the top of the node, as a branch ends: a straight
   *  line, or round the outside (see `sharedBranchCommands`). */
  commands: PathCommand[]
}

/** The branches to nodes written elsewhere (`=name`), shaped. `startY` is where the
 *  mother's branches start, given her top (Word starts them a little lower). */
export function sharedBranchDrawings(
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  scaleX = 1,
  scaleY = 1,
  startY: (n: LayoutNode, topY: number) => number = (n, topY) => branchStartY(n, topY, opts),
): SharedBranchDrawing[] {
  return sharedBranches(layout.root, layout.nodesByPath, opts.branchWidthPt).map((b) => {
    const top = resolvePos(b.from, adjustments, scaleX, scaleY)
    const start = { x: top.x, y: startY(b.from, top.y) }
    const end = resolvePos(b.to, adjustments, scaleX, scaleY)
    const slot = resolvePos(b.slot, adjustments, scaleX, scaleY)
    const clear = clearOfLabels(layout, (n) => resolvePos(n, adjustments, scaleX, scaleY), opts.fontSize)
    return { ...b, commands: sharedBranchCommands(start, end, slot, b.around, clear, opts.fontSize) }
  })
}

/** A branch from `start` to `end`. Straight, unless it is to go `around`: then it sets
 *  out towards `slot`, as her branch there would, swings out on that side and comes down
 *  onto `end` from the other way, crossing what lies between (user's choice,
 *  2026-12-26: crossing a branch or two reads better than going round under the tree). */
export function sharedBranchCommands(start: Point, end: Point, slot: Point, around: boolean, clear?: ClearOf, fontSize = 16): PathCommand[] {
  if (end.y < start.y) return risingCommands(start, end, slot, clear, fontSize)
  if (!around) return [{ op: 'M', to: start }, { op: 'L', to: end }]
  // Out on the slot's side (the side away from the node when the slot is right under her).
  let side = Math.sign(slot.x - start.x)
  if (Math.abs(slot.x - start.x) < 1) side = end.x >= start.x ? -1 : 1
  const drop = Math.max(1, end.y - start.y)
  const slope = Math.max(0.2, Math.abs(slot.x - start.x) / Math.max(1, slot.y - start.y))
  // The first control point straight out along the slot's branch, down to the node's
  // height: the line leaves her as that branch would and swings wide on that side.
  const c1 = { x: start.x + side * slope * drop * SHARED_SWING, y: end.y }
  // It comes in onto the node from that side, a little from above, so that it crosses
  // only what stands just beside the node (user's choice, 2026-12-26).
  const into = { x: -side, y: SHARED_DESCENT }
  const reach = Math.abs(end.x - c1.x) * 0.5
  const c2 = { x: end.x - into.x * reach, y: end.y - into.y * reach }
  return [{ op: 'M', to: start }, { op: 'C', c1, c2, to: end }]
}

/** How far out a line must go, on `side` (-1 left, 1 right), to pass clear of every
 *  label between the heights `top` and `bottom` (px, where they are drawn). */
export type ClearOf = (top: number, bottom: number, side: number) => number

/** `ClearOf` for a laid-out tree, with nodes at `pos`. */
export function clearOfLabels(layout: LayoutResult, pos: (n: LayoutNode) => Point, fontSize: number): ClearOf {
  return (top, bottom, side) => {
    let out = -Infinity
    for (const n of layout.nodesByPath.values()) {
      if (n.node.rows || n.node.shared || n.node.label.length === 0) continue
      const p = pos(n)
      if (p.y > bottom || p.y + fontSize * 1.3 < top) continue
      out = Math.max(out, side * p.x + n.width / 2)
    }
    return side * out
  }
}

/** A branch up to a node higher than the mother (user's choice, 2026-12-26): it sets out
 *  down along her branch to the slot, turns below her children's
 *  words and climbs outside the tree on the node's side, clear of every word on the way,
 *  and comes down onto the node from above. */
function risingCommands(start: Point, end: Point, slot: Point, clear: ClearOf | undefined, fontSize: number): PathCommand[] {
  const f = fontSize
  let side = Math.sign(end.x - start.x)
  if (side === 0) side = slot.x > start.x ? -1 : 1
  const toSlot = { x: slot.x - start.x, y: Math.max(1, slot.y - start.y) }
  const reach = Math.hypot(toSlot.x, toSlot.y)
  // Along her branch to the slot: nothing else is drawn there.
  const down = { x: toSlot.x / reach, y: toSlot.y / reach }
  // The bottom of the turn: under the words of her children.
  const bottom = Math.max(slot.y, start.y) + RISE_BELOW * f
  const lift = RISE_LIFT * f
  const out = (clear ? clear(end.y - lift - f, bottom, side) : Math.max(start.x * side, end.x * side) * side) + side * RISE_GAP * f
  // Control points as deep as puts the middle of the turn at `bottom`.
  const deep = (8 * bottom - start.y - start.y) / 6
  const t = (deep - start.y) / Math.max(down.y, 0.2)
  const climbFrom = { x: out, y: start.y }
  const climbTo = { x: out, y: Math.min(start.y, end.y + RISE_LIFT * f * 0.5) }
  const commands: PathCommand[] = [
    { op: 'M', to: start },
    { op: 'C', c1: { x: start.x + down.x * t, y: start.y + down.y * t }, c2: { x: out, y: deep }, to: climbFrom },
  ]
  if (climbTo.y < climbFrom.y) commands.push({ op: 'L', to: climbTo })
  // Not so high as to reach the words of the row above.
  const over = Math.min(Math.max(lift, Math.abs(out - end.x) * 0.6), RISE_OVER_MAX * f)
  commands.push({ op: 'C', c1: { x: out, y: climbTo.y - over }, c2: { x: end.x, y: end.y - over }, to: end })
  return commands
}

/** How far below the words of her children a rising branch turns, how far out from the
 *  outermost word it climbs, and how far above the node it turns over, in font sizes. */
const RISE_BELOW = 1.9
const RISE_GAP = 0.8
const RISE_LIFT = 1.5
const RISE_OVER_MAX = 2.5

/** A branch to a node written elsewhere (`=name`), ready to draw (for dendrograph-core). */
export interface SharedBranchLine extends SharedBranch {
  /** SVG path data, from where the mother's branches start to the top of the node. */
  d: string
  /** For a double line: its two lines (see `ArrowDrawing.doublePieces`). */
  doubleD?: string
}

/** Every branch to a node written elsewhere (`=name`), as Dendrograph draws it with
 *  nothing dragged (for dendrograph-core). Draw them with the other branches. */
export function sharedBranchLines(layout: LayoutResult, options: Partial<LayoutOptions> = {}, scaleX = 1, scaleY = 1): SharedBranchLine[] {
  const opts = { ...defaultLayoutOptions, ...options }
  return sharedBranchDrawings(layout, {}, opts, scaleX, scaleY).map(({ commands, ...b }) => ({
    ...b,
    d: commandsPathData(commands),
    ...(b.lineType === 'double' && { doubleD: doubleRun(commands, ptToPx(b.widthPt)).map((l) => polylineData(l)).join(' ') }),
  }))
}

/** How far the first control point of a branch going round reaches out: this share of
 *  where the slot's branch, drawn on down to the node's height, would come to. */
const SHARED_SWING = 0.9
/** How steeply such a branch comes down onto its node: so much down for each across. */
const SHARED_DESCENT = 0.35

/** Gap between the lowest terminal under a phrase and a movement arrow's end:
 *  this many px plus `PHRASE_ANCHOR_LINES` lines (user's choice, 2026-12-21). */
const ARROW_ANCHOR_GAP = 4
const PHRASE_ANCHOR_LINES = 0.5

/** Gap below a plain leaf (a trace, usually) and the arrow end attached to it. */
const LEAF_ANCHOR_GAP = 7

/** Recent answers of the curve searches, by a key naming everything they depend on. */
const remembered = new Map<string, ArrowCurve>()
function remember(key: string, compute: () => ArrowCurve): ArrowCurve {
  const known = remembered.get(key)
  if (known) return known
  const value = compute()
  if (remembered.size >= 500) remembered.delete(remembered.keys().next().value!)
  remembered.set(key, value)
  return value
}
const pointKey = (p: Point) => `${p.x},${p.y}`
const obstacleKeys = new WeakMap<object, string>()
function obstaclesKey(o: Obstacles): string {
  let key = obstacleKeys.get(o)
  if (key === undefined) {
    key = [
      o.minX,
      o.maxX,
      o.boxes.map((b) => `${b.x1},${b.y1},${b.x2},${b.y2}`).join(';'),
      o.segments.map((g) => `${g.a.x},${g.a.y},${g.b.x},${g.b.y}`).join(';'),
    ].join('|')
    obstacleKeys.set(o, key)
  }
  return key
}

/** One cubic piece of a curve, starting where the previous one (or the curve) ends. */
export interface CurveSegment {
  c1: Point
  c2: Point
  to: Point
}

/** A movement arrow's curve (chosen by the user, 2026-12-21). Its curvature is 0 at the
 *  start and grows towards `1/r`, quickly at first and then ever more slowly:
 *  κ(s) = (1/r)(1 − e^(−s/λL)) at distance s along a curve of length L. So the arrow
 *  leaves its start (the trace) heading straight, and bends more and more on the way
 *  to the moved phrase. `theta` is how far the curve turns in all (radians; positive
 *  turns clockwise on screen), `lambda` is λ. With both ends fixed, these two numbers
 *  fix the shape: the curve for a given pair is the same up to scale and rotation, so
 *  it is drawn once at length 1 and then fitted onto the two ends. λ near 0 gives a
 *  circular arc. */
export interface ArrowCurve {
  theta: number
  lambda: number
}

/** How far a curve may turn: a little short of a full loop, where its ends would meet. */
const MAX_TURN = (340 * Math.PI) / 180
/** The range of λ a dragged curve may use; the automatic value is at most 0.3. */
const MAX_DRAG_LAMBDA = 0.6

/** The curve's heading at distance `s` (0..1) on the unit-length curve. */
function unitHeading(curve: ArrowCurve, s: number): number {
  const mu = Math.max(curve.lambda, 1e-3)
  const k = curve.theta / (1 - mu * (1 - Math.exp(-1 / mu)))
  return k * (s - mu * (1 - Math.exp(-s / mu)))
}

/** The curve drawn at length 1 from (0, 0) heading along +x, as `n` + 1 points. */
function unitCurve(curve: ArrowCurve, n: number): Point[] {
  const pts: Point[] = [{ x: 0, y: 0 }]
  let x = 0
  let y = 0
  for (let i = 0; i < n; i++) {
    const a = unitHeading(curve, (i + 0.5) / n)
    x += Math.cos(a) / n
    y += Math.sin(a) / n
    pts.push({ x, y })
  }
  return pts
}

/** How the unit-length curve maps onto from -> to: turned by `rot` and scaled by `scale`. */
function curveFrame(from: Point, to: Point, unit: Point[]) {
  const end = unit[unit.length - 1]
  const scale = Math.hypot(to.x - from.x, to.y - from.y) / Math.max(1e-9, Math.hypot(end.x, end.y))
  const rot = Math.atan2(to.y - from.y, to.x - from.x) - Math.atan2(end.y, end.x)
  const c = Math.cos(rot) * scale
  const sn = Math.sin(rot) * scale
  const map = (p: Point): Point => ({ x: from.x + c * p.x - sn * p.y, y: from.y + sn * p.x + c * p.y })
  return { rot, scale, map }
}

/** Points along the curve from `from` to `to`, evenly spaced along it (`n` + 1 of them). */
export function curvePoints(from: Point, to: Point, curve: ArrowCurve, n = 96): Point[] {
  const unit = unitCurve(curve, n)
  const { map } = curveFrame(from, to, unit)
  return unit.map(map)
}

/** The point halfway along the curve: where its handle sits. */
export function curveMidpoint(from: Point, to: Point, curve: ArrowCurve): Point {
  const pts = curvePoints(from, to, curve, 96)
  return pts[48]
}

function pathLength(pts: Point[]): number {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return l
}

/** The automatic λ: a quarter of the curve's length over the tree's height, at most
 *  0.3. A short arrow is then close to a circular arc, while one that swings right
 *  round a phrase (about 1.2 times the tree's height) leaves its start fairly straight
 *  (user's choice, 2026-12-21). */
export function autoLambda(length: number, treeHeight: number): number {
  return Math.min(0.3, length / (4 * Math.max(1, treeHeight)))
}

/** The curve turning by `theta`, with the automatic λ for its length. The length
 *  depends on λ a little, so this settles it in two rounds. */
function curveWithAutoLambda(from: Point, to: Point, theta: number, treeHeight: number): ArrowCurve {
  let curve = { theta, lambda: 0.15 }
  for (let i = 0; i < 2; i++) curve = { theta, lambda: autoLambda(pathLength(curvePoints(from, to, curve, 32)), treeHeight) }
  return curve
}

/** The curve as cubic pieces, for SVG and Word: one piece per 45° of turning (at
 *  least two), each matching the curve's ends and directions there. */
export function curveSegments(from: Point, to: Point, curve: ArrowCurve): CurveSegment[] {
  const pieces = Math.max(2, Math.ceil(Math.abs(curve.theta) / (Math.PI / 4)))
  const per = 24
  const unit = unitCurve(curve, pieces * per)
  const { rot, scale, map } = curveFrame(from, to, unit)
  const pieceLength = scale / pieces
  const segments: CurveSegment[] = []
  for (let i = 0; i < pieces; i++) {
    const a0 = unitHeading(curve, i / pieces) + rot
    const a1 = unitHeading(curve, (i + 1) / pieces) + rot
    const turn = Math.abs(a1 - a0)
    // The handle length that makes a cubic follow a circular arc of this turn exactly.
    const h = turn < 1e-6 ? pieceLength / 3 : (pieceLength * (4 / 3) * Math.tan(turn / 4)) / turn
    const p0 = i === 0 ? from : map(unit[i * per])
    const p1 = i === pieces - 1 ? to : map(unit[(i + 1) * per])
    segments.push({
      c1: { x: p0.x + h * Math.cos(a0), y: p0.y + h * Math.sin(a0) },
      c2: { x: p1.x - h * Math.cos(a1), y: p1.y - h * Math.sin(a1) },
      to: p1,
    })
  }
  return segments
}

/** SVG path data for a curve (see `curveSegments`). */
export function curvePathData(from: Point, to: Point, curve: ArrowCurve): string {
  return `M ${from.x},${from.y}` + curveSegments(from, to, curve).map((s) => ` C ${s.c1.x},${s.c1.y} ${s.c2.x},${s.c2.y} ${s.to.x},${s.to.y}`).join('')
}

/** The curve that passes through `target` halfway along it, or comes as close as it
 *  can: what dragging a curve's handle does. Among near-equal fits the one closest to
 *  `hint` (the curve as it was) wins, so the curve does not jump about. */
export function fitCurveThrough(from: Point, to: Point, target: Point, hint: ArrowCurve): ArrowCurve {
  return remember(`fit|${pointKey(from)}|${pointKey(to)}|${pointKey(target)}|${hint.theta}|${hint.lambda}`, () => searchCurveThrough(from, to, target, hint))
}

function searchCurveThrough(from: Point, to: Point, target: Point, hint: ArrowCurve): ArrowCurve {
  // Compare shapes in the frame of the chord: (target − from) / (to − from), as complex numbers.
  const cx = to.x - from.x
  const cy = to.y - from.y
  const c2 = cx * cx + cy * cy
  if (c2 < 1e-9) return hint
  const tx = target.x - from.x
  const ty = target.y - from.y
  const zx = (tx * cx + ty * cy) / c2
  const zy = (ty * cx - tx * cy) / c2
  const cost = (theta: number, lambda: number, n: number) => {
    const unit = unitCurve({ theta, lambda }, n)
    const m = unit[n / 2]
    const v = unit[n]
    const v2 = v.x * v.x + v.y * v.y
    const fx = (m.x * v.x + m.y * v.y) / v2
    const fy = (m.y * v.x - m.x * v.y) / v2
    return (fx - zx) ** 2 + (fy - zy) ** 2 + 1e-5 * ((theta - hint.theta) ** 2 + (lambda - hint.lambda) ** 2)
  }
  let best = { theta: hint.theta, lambda: hint.lambda, c: cost(hint.theta, hint.lambda, 48) }
  const step = (4 * Math.PI) / 180
  for (let theta = -MAX_TURN; theta <= MAX_TURN + 1e-9; theta += step) {
    for (let lambda = 0; lambda <= MAX_DRAG_LAMBDA + 1e-9; lambda += 0.05) {
      const c = cost(theta, lambda, 48)
      if (c < best.c) best = { theta, lambda, c }
    }
  }
  // Refine around the best grid point.
  best.c = cost(best.theta, best.lambda, 96)
  let dt = step / 2
  let dl = 0.025
  for (let round = 0; round < 14; round++) {
    let moved = false
    for (const [a, b] of [[dt, 0], [-dt, 0], [0, dl], [0, -dl]]) {
      const theta = Math.max(-MAX_TURN, Math.min(MAX_TURN, best.theta + a))
      const lambda = Math.max(0, Math.min(MAX_DRAG_LAMBDA, best.lambda + b))
      const c = cost(theta, lambda, 96)
      if (c < best.c) {
        best = { theta, lambda, c }
        moved = true
      }
    }
    if (!moved) {
      dt /= 2
      dl /= 2
    }
  }
  return { theta: best.theta, lambda: best.lambda }
}

/** Where a movement arrow attaches to a node.
 *  - A plain leaf (e.g. a trace): 7px below its own label.
 *  - A phrase (anything with children, or a triangle): on the line that splits the
 *    smallest box holding the whole subtree in half, 4px + half a line below the
 *    terminal nearest to that line. If the line runs through a terminal's text, the end
 *    moves into the nearer of the gaps either side of it instead, so it does not sit
 *    right under one word as if only that word had moved (user's choice, 2026-12-22;
 *    it used to be always the gap to the left); with no gap on either side it stays
 *    put, a whole line below that word. A phrase with
 *    a single terminal (a triangle, say) keeps the end right under it: that word is the
 *    whole phrase.
 *  A terminal is a childless node; a triangle's extent includes its body and yield. */
export function arrowAnchor(
  path: string,
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  scaleX = 1,
  scaleY = 1,
): Point {
  const n = layout.nodesByPath.get(path)
  if (!n) return { x: 0, y: 0 }
  // `left`/`right`: the node's box. `textLeft`/`textRight`: the text itself (2px clear).
  const terminals: { left: number; right: number; textLeft: number; textRight: number; bottom: number }[] = []
  let left = Infinity
  let right = -Infinity
  const visit = (d: LayoutNode) => {
    const pos = resolvePos(d, adjustments, scaleX, scaleY)
    const hasLabel = d.node.label.length > 0
    const g = nodeGeometry(pos.y, opts, hasLabel)
    const l = pos.x - d.width / 2
    const r = pos.x + d.width / 2
    left = Math.min(left, l)
    right = Math.max(right, r)
    if (d.children.length === 0) {
      let b = hasLabel ? Math.max(g.labelY, pos.y + measureLabelHeight(d.node, opts)) : pos.y
      if (d.node.isTriangle) {
        const t = triangleGeometry(d, pos.y, opts, scaleY)
        b = d.node.triangleYield ? t.yieldTextY : t.baseY
      }
      const text = d.node.isTriangle ? { left: d.width / 2, right: d.width / 2 } : labelSides(d.node.label, opts)
      terminals.push({ left: l, right: r, textLeft: pos.x - text.left - 2, textRight: pos.x + text.right + 2, bottom: b })
    }
    d.children.forEach(visit)
  }
  visit(n)
  const isPhrase = n.children.length > 0 || n.node.isTriangle
  let x = (left + right) / 2
  if (!isPhrase) return { x, y: terminals[0].bottom + LEAF_ANCHOR_GAP }
  const gap = (lines: number, bottom: number) => ({ x, y: bottom + ARROW_ANCHOR_GAP + opts.fontSize * lines })
  if (terminals.length > 1 && terminals.some((t) => t.textLeft <= x && x <= t.textRight)) {
    // The terminals' text spans, merged where they overlap.
    const spans: [number, number][] = []
    for (const t of [...terminals].sort((p, q) => p.textLeft - q.textLeft)) {
      const last = spans[spans.length - 1]
      if (last && t.textLeft <= last[1]) last[1] = Math.max(last[1], t.textRight)
      else spans.push([t.textLeft, t.textRight])
    }
    const i = spans.findIndex(([l, r]) => l <= x && x <= r)
    const textDistance = (t: { textLeft: number; textRight: number }) => (x < t.textLeft ? t.textLeft - x : x > t.textRight ? x - t.textRight : 0)
    // Into the nearer of the gaps on either side of the word it would cross.
    const leftGap = i > 0 ? (spans[i - 1][1] + spans[i][0]) / 2 : undefined
    const rightGap = i >= 0 && i < spans.length - 1 ? (spans[i][1] + spans[i + 1][0]) / 2 : undefined
    const moved = leftGap === undefined ? rightGap : rightGap === undefined ? leftGap : x - spans[i][0] <= spans[i][1] - x ? leftGap : rightGap
    if (moved !== undefined) x = moved
    const nearest = Math.min(...terminals.map(textDistance))
    const bottom = Math.max(...terminals.filter((t) => textDistance(t) - nearest < 1).map((t) => t.bottom))
    return gap(moved !== undefined ? PHRASE_ANCHOR_LINES : 1, bottom)
  }
  const distance = (t: { left: number; right: number }) => (x < t.left ? t.left - x : x > t.right ? x - t.right : 0)
  const nearest = Math.min(...terminals.map(distance))
  return gap(PHRASE_ANCHOR_LINES, Math.max(...terminals.filter((t) => distance(t) === nearest).map((t) => t.bottom)))
}

/** Where each segment of a line of text sits, as drawn: its left edge and width, from the
 *  point the text is centered on (see `placeSegments`). Sub- and superscripts are drawn smaller than they are measured
 *  for layout, and a label without math is centered on what is drawn (see `LabelText`
 *  in TreeCanvas), so they are measured small here; a label with math is laid out with
 *  the layout's own widths. */
export function segmentSpans(segments: LabelSegment[], opts: LayoutOptions): { left: number; width: number }[] {
  const { lefts, widths } = placeSegments(segments, opts, !segments.some((s) => s.script === 'math'))
  return lefts.map((left, i) => ({ left, width: widths[i] }))
}

/** Where a line attaches to a named part of a node's text (written which_{[q]} with `q after it): under the
 *  middle of that part, as far below it as under a plain word (`LEAF_ANCHOR_GAP`), a
 *  subscript's lower line counted. Undefined if the node has no part of that name. */
export function fragmentAnchor(
  path: string,
  name: string,
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  scaleX = 1,
  scaleY = 1,
  occurrence = 0,
): Point | undefined {
  const part = namedPart(path, name, layout, adjustments, opts, scaleX, scaleY, occurrence)
  if (!part) return undefined
  let bottom = part.baseline + (part.sub ? opts.fontSize * 0.28 : 0)
  if (part.math !== undefined) bottom = Math.max(bottom, part.math)
  return { x: part.x, y: bottom + LEAF_ANCHOR_GAP }
}

/** A named part of a node's text (the `occurrence`-th so named, from 0), as drawn: the
 *  middle of it across, its left and right edges, the baseline it is written on, whether
 *  it has a sub- or superscript in it, and how far down a formula in it reaches (a
 *  label's only). Undefined if there is no such part. */
export function namedPart(
  path: string,
  name: string,
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  scaleX = 1,
  scaleY = 1,
  occurrence = 0,
): { x: number; left: number; right: number; baseline: number; sub: boolean; sup: boolean; math?: number } | undefined {
  const n = layout.nodesByPath.get(path)
  if (!n) return undefined
  const pos = resolvePos(n, adjustments, scaleX, scaleY)
  const places = [
    ...n.node.label.map((s, i) => ({ s, i, inLabel: true })),
    ...(n.node.triangleYield ?? []).map((s, i) => ({ s, i, inLabel: false })),
  ].filter((p) => p.s.anchor === name)
  const place = places[occurrence]
  if (!place) return undefined
  const segments = place.inLabel ? n.node.label : (n.node.triangleYield ?? [])
  const index = place.i
  const baseline = place.inLabel ? nodeGeometry(pos.y, opts, true).labelY : triangleGeometry(n, pos.y, opts, scaleY).yieldTextY
  const spans = segmentSpans(segments, opts)
  const seg = segments[index]
  const last = Math.min(index + (seg.anchorSpan ?? 1), segments.length) - 1
  const left = pos.x + spans[index].left
  const right = pos.x + spans[last].left + spans[last].width
  const named = segments.slice(index, last + 1)
  const math = seg.script === 'math' && opts.measureMath && place.inLabel ? pos.y + measureLabelHeight(n.node, opts) : undefined
  return {
    x: (left + right) / 2,
    left,
    right,
    baseline,
    sub: named.some((s) => s.script === 'sub'),
    sup: named.some((s) => s.script === 'sup'),
    ...(math !== undefined && { math }),
  }
}

/** Keys in `arrowAdjustments` for a connector's nudges, all in one record so saved files
 *  and the "reset all" action cover them with no format change. Stored in the tree's
 *  pre-scale coordinates, like node adjustments.
 *  - `arrowEndKey`: the start or end point.
 *  - `arrowMidKey`: a curve's handle, halfway along it.
 *  - the bare connector id: a square connector's bus point; for a curve, the bend point
 *    of the earlier curve model, still read from old files (see `curveHandleOffset`). */
export const arrowEndKey = (connectorId: string, end: 'from' | 'to') => `${connectorId}@${end}`
export const arrowMidKey = (connectorId: string) => `${connectorId}@mid`

/** The key a reset or a new drag of `key` should also clear: a curve's handle replaces
 *  the old bend-point nudge stored under the bare id. */
export function supersededArrowKey(key: string): string | undefined {
  return key.endsWith('@mid') ? key.slice(0, -'@mid'.length) : undefined
}

/** A connector's actual start and end points: the automatic anchors (`arrowAnchor`),
 *  each shifted by whatever the user dragged that end by. */
export function connectorEnds(
  connector: { id: string; fromPath: string; toPath: string; fromAnchor?: string; toAnchor?: string; fromOccurrence?: number; toOccurrence?: number },
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  arrowAdjustments: ArrowAdjustments,
  scaleX = 1,
  scaleY = 1,
): { from: Point; to: Point } {
  const end = (path: string, which: 'from' | 'to'): Point => {
    const anchor = which === 'from' ? connector.fromAnchor : connector.toAnchor
    const occurrence = (which === 'from' ? connector.fromOccurrence : connector.toOccurrence) ?? 0
    const p = (anchor !== undefined && fragmentAnchor(path, anchor, layout, adjustments, opts, scaleX, scaleY, occurrence)) || arrowAnchor(path, layout, adjustments, opts, scaleX, scaleY)
    const adj = arrowAdjustments[arrowEndKey(connector.id, which)]
    return adj ? { x: p.x + adj.dx * scaleX, y: p.y + adj.dy * scaleY } : p
  }
  return { from: end(connector.fromPath, 'from'), to: end(connector.toPath, 'to') }
}

/** The shape a movement arrow would take with nothing in the way: the turn of a
 *  quadratic curve through the midpoint bulged downward, so the arrow swoops below
 *  the direct line between its ends rather than cutting through whatever sits
 *  between them. The bulge is generous on purpose: a curve hugging the straight line
 *  almost always clips intervening labels or branches. */
export function defaultArrowControlPoint(from: Point, to: Point): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const bulge = Math.max(70, Math.abs(dy) * 0.75, Math.abs(dx) * 0.35)
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + bulge }
}

function defaultTurn(from: Point, to: Point): number {
  const b = defaultArrowControlPoint(from, to)
  let turn = Math.atan2(to.y - b.y, to.x - b.x) - Math.atan2(b.y - from.y, b.x - from.x)
  while (turn > Math.PI) turn -= 2 * Math.PI
  while (turn < -Math.PI) turn += 2 * Math.PI
  return turn
}

/** The default curve, ignoring obstacles. */
export function defaultArrowCurve(from: Point, to: Point, treeHeight: number): ArrowCurve {
  return curveWithAutoLambda(from, to, defaultTurn(from, to), treeHeight)
}

/** How far below the lower of the two anchors the bus row sits by default -- enough
 *  that the staple reads unambiguously as コ-shaped at a glance (a bus row placed
 *  between the two anchors can look like a plain diagonal jog instead). */
const ELBOW_BUS_MARGIN = 24

/** Default "bus" point for a `square` (right-angle) connector: a 3-segment コ-shaped
 *  staple -- down from `from`, across at a shared horizontal level below both anchors,
 *  up to `to` -- rather than a single corner, so the connector doesn't look lopsided
 *  when the two anchors are far apart in depth. Only this point's `y` (the bus row) is
 *  meaningful; the renderer/exporter derive the two actual corners as `(from.x, y)`
 *  and `(to.x, y)`. Placed below the deeper of the two anchors (not at their midpoint)
 *  so the staple shape is unambiguous even at a glance, matching the same "swoop
 *  clear of the tree" convention as `defaultArrowControlPoint`'s curve bulge. */
export function defaultElbowBusPoint(from: Point, to: Point): Point {
  return { x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + ELBOW_BUS_MARGIN }
}

/** A connector as drawn: a square connector's bus point, or a curve. `handle` is where
 *  its drag handle sits and `handleKey` where a drag is stored. */
export type ConnectorRoute =
  /** `rounded`: the radius its corners are rounded to (`shape=rounded`), px. */
  | { shape: 'square'; bend: Point; handle: Point; handleKey: string; rounded?: number }
  | { shape: 'curve'; curve: ArrowCurve; handle: Point; handleKey: string }
  /** A line in a sentence, under or over its words: the line as drawn (see
   *  render/sentenceGeometry.ts). */
  | { shape: 'arc'; commands: PathCommand[]; handle: Point; handleKey: string }

/** How far a `rounded` connector's corners are rounded in a tree, px. */
const ROUNDED_RADIUS = 6

/** A curve's handle nudge, in pre-scale coordinates. Files saved before the curve had a
 *  handle on it hold the old bend point's nudge under the bare id instead; the curve's
 *  middle moved about half as far as that point, so half of it is used. */
export function curveHandleOffset(connectorId: string, arrowAdjustments: ArrowAdjustments, scaleX = 1, scaleY = 1): NodeAdjustment | undefined {
  const adj = arrowAdjustments[arrowMidKey(connectorId)]
  if (adj) return adj
  const old = arrowAdjustments[connectorId]
  // The old nudge was stored unscaled.
  return old ? { dx: old.dx / 2 / scaleX, dy: old.dy / 2 / scaleY } : undefined
}

/** How a connector is drawn: its default shape (clear of `obstacles` if given), then
 *  whatever the user dragged. A dragged curve passes through its handle. */
export function resolveConnectorRoute(
  connectorId: string,
  shape: ConnectorShape,
  from: Point,
  to: Point,
  arrowAdjustments: ArrowAdjustments,
  obstacles: Obstacles | undefined,
  treeHeight: number,
  scaleX = 1,
  scaleY = 1,
): ConnectorRoute {
  if (shape === 'square' || shape === 'rounded') {
    const def = obstacles ? clearBusPoint(from, to, obstacles) : defaultElbowBusPoint(from, to)
    const adj = arrowAdjustments[connectorId]
    const bend = { x: def.x + (adj?.dx ?? 0), y: def.y + (adj?.dy ?? 0) }
    return { shape: 'square', bend, handle: bend, handleKey: connectorId, ...(shape === 'rounded' && { rounded: ROUNDED_RADIUS }) }
  }
  const def = obstacles ? clearCurve(from, to, obstacles, treeHeight) : defaultArrowCurve(from, to, treeHeight)
  const mid = curveMidpoint(from, to, def)
  const handleKey = arrowMidKey(connectorId)
  const adj = curveHandleOffset(connectorId, arrowAdjustments, scaleX, scaleY)
  if (!adj || (adj.dx === 0 && adj.dy === 0)) return { shape, curve: def, handle: mid, handleKey }
  const handle = { x: mid.x + adj.dx * scaleX, y: mid.y + adj.dy * scaleY }
  return { shape, curve: fitCurveThrough(from, to, handle, def), handle, handleKey }
}

/** What a connector's default shape should keep clear of: label/yield text boxes, and
 *  branches and triangle sides as line segments (screen coordinates, post-scale). */
export interface Obstacles {
  boxes: { x1: number; y1: number; x2: number; y2: number }[]
  segments: { a: Point; b: Point }[]
  /** The tree's own left and right edges: a connector going past them makes the figure
   *  wider, so among equally clear routes the one staying inside wins. */
  minX?: number
  maxX?: number
}

export function connectorObstacles(
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  scaleX = 1,
  scaleY = 1,
): Obstacles {
  const boxes: Obstacles['boxes'] = []
  const segments: Obstacles['segments'] = []
  const textBox = (cx: number, width: number, baseline: number) => ({
    x1: cx - width / 2,
    y1: baseline - opts.fontSize * 0.75,
    x2: cx + width / 2,
    y2: baseline + opts.fontSize * 0.25,
  })
  for (const n of layout.nodesByPath.values()) {
    const pos = resolvePos(n, adjustments, scaleX, scaleY)
    const hasLabel = n.node.label.length > 0
    const g = nodeGeometry(pos.y, opts, hasLabel)
    const mathHeight = measureLabelHeight(n.node, opts)
    if (hasLabel) {
      const { left, right } = labelSides(n.node.label, opts)
      const box = textBox(pos.x + (right - left) / 2, left + right, g.labelY)
      if (mathHeight > 0) box.y2 = Math.max(box.y2, pos.y + mathHeight)
      boxes.push(box)
    }
    if (n.node.isTriangle) {
      const t = triangleGeometry(n, pos.y, opts, scaleY)
      const apex = { x: pos.x, y: t.apexY }
      const bl = { x: pos.x - n.width / 2, y: t.baseY }
      const br = { x: pos.x + n.width / 2, y: t.baseY }
      if (branchStyleOf(n.node, 0, opts.branchWidthPt).lineType !== 'none') segments.push({ a: apex, b: bl }, { a: apex, b: br }, { a: bl, b: br })
      if (n.node.triangleYield) boxes.push(textBox(pos.x, n.width, t.yieldTextY))
    }
    if (n.node.roof && branchStyleOf(n.node, 0, opts.branchWidthPt).lineType !== 'none') {
      const { apex, left, right } = roofGeometry(n, adjustments, opts, scaleX, scaleY)
      segments.push({ a: apex, b: left }, { a: apex, b: right }, { a: left, b: right })
    }
  }
  for (const { from, to } of treeBranches(layout, adjustments, opts)) {
    const pos = resolvePos(from, adjustments, scaleX, scaleY)
    segments.push({ a: { x: pos.x, y: branchStartY(from, pos.y, opts) }, b: resolvePos(to, adjustments, scaleX, scaleY) })
  }
  return { boxes, segments, minX: 0, maxX: layout.width * scaleX }
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const len2 = vx * vx + vy * vy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2))
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy))
}

/** A connector as drawn: its ends, its look and its shape. */
export interface PlacedConnector {
  connector: Connector
  from: Point
  to: Point
  style: ResolvedLineStyle
  route: ConnectorRoute
  /** How far `placeConnectors` moved a square connector's bus from where it would be
   *  (px, as its bend nudge is stored), to keep it off an arrowhead's shaft. */
  bendShift?: Point
}

/** Every connector placed and shaped (see `connectorEnds`, `resolveConnectorRoute`).
 *  Where another connector or a `\path` runs through an end's marker, that end moves up
 *  towards its word, a pixel at a time, until the other line crosses its shaft instead
 *  (user's choice, 2026-12-22); it stops short of the text above it, at most a line up.
 *  An end the user has dragged stays where it was put. The one function every renderer
 *  goes through, so that the screen, Word and dendrograph-core agree. */
export function placeConnectors(
  connectors: Connector[],
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  lineStyles: Map<string, LineStyleSpec>,
  arrowAdjustments: ArrowAdjustments,
  scaleX = 1,
  scaleY = 1,
): PlacedConnector[] {
  if (connectors.length === 0) return []
  if (layout.root.node.sentence) return placeSentenceConnectors(connectors, layout, adjustments, opts, lineStyles, arrowAdjustments, scaleX, scaleY)
  const obstacles = connectorObstacles(layout, adjustments, opts, scaleX, scaleY)
  const treeHeight = layout.height * scaleY
  const shape = (connector: Connector, from: Point, to: Point) =>
    resolveConnectorRoute(connector.id, resolveLineStyle(connector.tag, lineStyles, opts.branchWidthPt, opts.fontSize).shape, from, to, arrowAdjustments, obstacles, treeHeight, scaleX, scaleY)
  const placed: PlacedConnector[] = connectors.map((connector) => {
    const { from, to } = connectorEnds(connector, layout, adjustments, opts, arrowAdjustments, scaleX, scaleY)
    return { connector, from, to, style: resolveLineStyle(connector.tag, lineStyles, opts.branchWidthPt, opts.fontSize), route: shape(connector, from, to) }
  })
  // The other lines, as segments with the half width they are drawn with.
  const lineSegments = (points: Point[], half: number) => points.slice(1).map((b, i) => ({ a: points[i], b, half }))
  const pathLines = pathDrawings(layout, opts, adjustments, scaleX, scaleY).flatMap((p) => p.runs.flatMap((run) => lineSegments(run, strokeHalf(p.widthPx, p.spec.lineType))))
  const connectorLines = (c: PlacedConnector) => lineSegments(routeSamples(c.from, c.to, c.route), strokeHalf(c.style.widthPx, c.style.lineType))
  for (const i of placed.keys()) {
    for (const which of ['to', 'from'] as const) {
      const c = placed[i]
      const kind = which === 'to' ? c.style.headTo : c.style.headFrom
      if (kind === 'none' || arrowAdjustments[arrowEndKey(c.connector.id, which)]) continue
      const others = [...pathLines, ...placed.flatMap((o, j) => (j === i ? [] : connectorLines(o)))]
      if (others.length === 0) continue
      const start = c[which]
      // Only an end its line comes up to, under a word, moves up.
      const towards = (p: PlacedConnector) => {
        const s = routeSamples(p.from, p.to, p.route)
        const far = which === 'to' ? [...s].reverse() : s
        const end = p[which]
        const before = far.find((q) => Math.hypot(q.x - end.x, q.y - end.y) > 1) ?? far[far.length - 1]
        const len = Math.hypot(end.x - before.x, end.y - before.y) || 1
        return { x: (end.x - before.x) / len, y: (end.y - before.y) / len }
      }
      if (towards(c).y > -0.5) continue
      const s = which === 'to' ? c.style.sizeTo : c.style.sizeFrom
      const size = markerSize(kind, s)
      const half = size.width / 2
      // The tip may come up to just below the baseline of the text above it.
      const top = Math.max(
        start.y - opts.fontSize,
        ...obstacles.boxes
          .filter((b) => b.y2 <= start.y && b.x1 < start.x + half && b.x2 > start.x - half)
          .map((b) => b.y2 - opts.fontSize * 0.25 + opts.fontSize * 0.1 + size.ahead),
      )
      // Whether another line comes within a pixel (and its own half width) of the marker,
      // taken as the box from its tip back to its base.
      const hit = (p: PlacedConnector) => {
        const d = towards(p)
        const end = p[which]
        return others.some((s) => {
          const m = s.half + 1
          const steps = Math.max(1, Math.ceil(Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)))
          for (let k = 0; k <= steps; k++) {
            const q = { x: s.a.x + ((s.b.x - s.a.x) * k) / steps - end.x, y: s.a.y + ((s.b.y - s.a.y) * k) / steps - end.y }
            const along = q.x * d.x + q.y * d.y
            const across = Math.abs(q.x * d.y - q.y * d.x)
            if (along <= size.ahead + m && along >= -size.behind - m && across <= half + m) return true
          }
          return false
        })
      }
      let moved = c
      for (let y = start.y; hit(moved) && y - 1 >= top; ) {
        y -= 1
        const end = { x: start.x, y }
        const from = which === 'from' ? end : moved.from
        const to = which === 'to' ? end : moved.to
        moved = { ...moved, from, to, route: shape(c.connector, from, to) }
      }
      if (!hit(moved)) placed[i] = moved
      // A square connector crossing the shaft within an arrowhead's length of the head
      // has its bus moved away from the head until it does not (user's choice,
      // 2026-12-22); one the user has bent stays as it is.
      if (kind !== 'arrow' && kind !== 'wedge') continue
      const head = placed[i]
      const d = towards(head)
      const end = head[which]
      const shaftHalf = strokeHalf(head.style.widthPx, head.style.lineType)
      const clearTo = size.behind + s
      const crossesShaft = (segments: { a: Point; b: Point; half: number }[]) =>
        segments.some((s) => {
          const steps = Math.max(1, Math.ceil(Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)))
          for (let k = 0; k <= steps; k++) {
            const q = { x: s.a.x + ((s.b.x - s.a.x) * k) / steps - end.x, y: s.a.y + ((s.b.y - s.a.y) * k) / steps - end.y }
            const along = q.x * d.x + q.y * d.y
            const across = Math.abs(q.x * d.y - q.y * d.x)
            if (along < -size.behind && along > -clearTo && across <= shaftHalf + s.half) return true
          }
          return false
        })
      for (const j of placed.keys()) {
        const o = placed[j]
        if (j === i || o.route.shape !== 'square' || arrowAdjustments[o.route.handleKey]) continue
        const route = o.route
        const shifted = (by: number): PlacedConnector => {
          const bend = { x: route.bend.x - d.x * by, y: route.bend.y - d.y * by }
          return { ...o, route: { ...route, bend, handle: bend }, bendShift: { x: (o.bendShift?.x ?? 0) - d.x * by, y: (o.bendShift?.y ?? 0) - d.y * by } }
        }
        if (!crossesShaft(connectorLines(o))) continue
        for (let by = 1; by <= 2 * clearTo; by++) {
          const next = shifted(by)
          if (!crossesShaft(connectorLines(next))) {
            placed[j] = next
            break
          }
        }
      }
    }
  }
  return placed
}

/** How far an end marker reaches ahead of the line's end and behind it, and how wide it
 *  is (px), as `MarkerDefs` draws it: an arrow's tip a fifth past the end. */
function markerSize(kind: Exclude<EndMarker, 'none'>, s: number): { ahead: number; behind: number; width: number } {
  if (!isSmallMarker(kind)) {
    return { ahead: 0.2 * s, behind: 0.8 * s, width: s * 0.8 }
  }
  const r = smallMarkerHalf(kind, s)
  return { ahead: r, behind: r, width: 2 * r }
}

export interface Extent {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** The box the tree and its connectors take up, in the same coordinates as node
 *  positions: it can reach left of or above 0, where a connector swings out. */
export function figureExtent(
  layout: LayoutResult,
  connectors: Connector[],
  opts: LayoutOptions,
  adjustments: Adjustments,
  lineStyles: Map<string, LineStyleSpec>,
  arrowAdjustments: ArrowAdjustments,
  scaleX = 1,
  scaleY = 1,
): Extent {
  const e: Extent = { minX: 0, minY: 0, maxX: layout.width * scaleX, maxY: layout.height * scaleY }
  // Leave room for an arrowhead or a line sticking out past the outermost point.
  const margin = 6
  const extend = (p: Point, m: number) => {
    e.minX = Math.min(e.minX, p.x - m)
    e.maxX = Math.max(e.maxX, p.x + m)
    e.minY = Math.min(e.minY, p.y - m)
    e.maxY = Math.max(e.maxY, p.y + m)
  }
  // A branch going round to a node written elsewhere may swing out past the tree.
  for (const b of sharedBranchDrawings(layout, adjustments, opts, scaleX, scaleY)) {
    for (const p of commandSamples(b.commands, 24)) extend(p, ptToPx(b.widthPt) * 2)
  }
  for (const path of pathDrawings(layout, opts, adjustments, scaleX, scaleY)) {
    const m = margin + path.widthPx * 2
    const label = labelLine(path.runs.map((r) => runCommands(r, false, path.widthPx)), path.spec.label, opts).label
    if (label) labelExtentPoints(label).forEach((p) => extend(p, 2))
    for (const p of path.runs.flat()) {
      e.minX = Math.min(e.minX, p.x - m)
      e.maxX = Math.max(e.maxX, p.x + m)
      e.minY = Math.min(e.minY, p.y - m)
      e.maxY = Math.max(e.maxY, p.y + m)
    }
  }
  for (const domain of domainDrawings(layout, opts, adjustments, scaleX, scaleY)) {
    const m = domain.spec.line ? ptToPx(domain.spec.line.widthPt) : 0
    for (const p of domainExtentPoints(domain)) {
      e.minX = Math.min(e.minX, p.x - m)
      e.maxX = Math.max(e.maxX, p.x + m)
      e.minY = Math.min(e.minY, p.y - m)
      e.maxY = Math.max(e.maxY, p.y + m)
    }
  }
  for (const { from, to, route, style } of placeConnectors(connectors, layout, adjustments, opts, lineStyles, arrowAdjustments, scaleX, scaleY)) {
    const lineLabel = style.label
    const placed = labelLine([routeCommands(from, to, route)], lineLabel, opts, routeLabelPoint(from, to, route)).label
    if (placed) labelExtentPoints(placed).forEach((p) => extend(p, 2))
    for (const p of routeSamples(from, to, route)) {
      e.minX = Math.min(e.minX, p.x - margin)
      e.maxX = Math.max(e.maxX, p.x + margin)
      e.minY = Math.min(e.minY, p.y - margin)
      e.maxY = Math.max(e.maxY, p.y)
    }
  }
  return e
}

function squareSamples(from: Point, to: Point, busY: number): Point[] {
  const pts: Point[] = []
  const legs: [Point, Point][] = [
    [from, { x: from.x, y: busY }],
    [{ x: from.x, y: busY }, { x: to.x, y: busY }],
    [{ x: to.x, y: busY }, to],
  ]
  for (const [a, b] of legs) {
    const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4))
    for (let i = 0; i <= steps; i++) pts.push({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps })
  }
  return pts
}

/** A connector's line as drawing commands. */
export function routeCommands(from: Point, to: Point, route: ConnectorRoute): PathCommand[] {
  if (route.shape === 'arc') return route.commands
  if (route.shape === 'square') {
    const corners = [{ x: from.x, y: route.bend.y }, { x: to.x, y: route.bend.y }]
    if (!route.rounded) return [{ op: 'M', to: from }, ...corners.map((to): PathCommand => ({ op: 'L', to })), { op: 'L', to }]
    return roundedCorners([from, ...corners, to], route.rounded)
  }
  return [{ op: 'M', to: from }, ...curveSegments(from, to, route.curve).map((g): PathCommand => ({ op: 'C', c1: g.c1, c2: g.c2, to: g.to }))]
}

/** A line through `points` with each corner rounded off to a quarter circle of radius
 *  `r` (less where a stretch is too short for it: at most half of either stretch). */
export function roundedCorners(points: Point[], r: number): PathCommand[] {
  const commands: PathCommand[] = [{ op: 'M', to: points[0] }]
  // The handle length that makes a cubic follow a quarter circle.
  const k = (4 / 3) * Math.tan(Math.PI / 8)
  for (let i = 1; i < points.length - 1; i++) {
    const [a, c, b] = [points[i - 1], points[i], points[i + 1]]
    const l1 = Math.hypot(c.x - a.x, c.y - a.y)
    const l2 = Math.hypot(b.x - c.x, b.y - c.y)
    const rr = Math.min(r, l1 / 2, l2 / 2)
    if (rr < 0.5) {
      commands.push({ op: 'L', to: c })
      continue
    }
    const u1 = { x: (c.x - a.x) / l1, y: (c.y - a.y) / l1 }
    const u2 = { x: (b.x - c.x) / l2, y: (b.y - c.y) / l2 }
    const start = { x: c.x - u1.x * rr, y: c.y - u1.y * rr }
    const end = { x: c.x + u2.x * rr, y: c.y + u2.y * rr }
    commands.push({ op: 'L', to: start })
    commands.push({ op: 'C', c1: { x: start.x + u1.x * rr * k, y: start.y + u1.y * rr * k }, c2: { x: end.x - u2.x * rr * k, y: end.y - u2.y * rr * k }, to: end })
  }
  commands.push({ op: 'L', to: points[points.length - 1] })
  return commands
}

/** Where a connector's label goes: the middle of a square connector's level stretch,
 *  the deepest point of a line in a sentence, or (undefined) the middle of the line. */
export function routeLabelPoint(from: Point, to: Point, route: ConnectorRoute): Point | undefined {
  if (route.shape === 'arc') return route.handle
  return route.shape === 'square' ? { x: (from.x + to.x) / 2, y: route.bend.y } : undefined
}

/** Points along a connector, as drawn. */
export function routeSamples(from: Point, to: Point, route: ConnectorRoute): Point[] {
  if (route.shape === 'arc') return commandSamples(route.commands)
  return route.shape === 'square' ? squareSamples(from, to, route.bend.y) : curvePoints(from, to, route.curve)
}

/** How many points of a connector run through text or across a line (within `PAD` px).
 *  Points right at the two ends are ignored: the anchors themselves sit next to their
 *  own nodes. */
function collisionCount(samples: Point[], from: Point, to: Point, obstacles: Obstacles, PAD = 2): number {
  const END_ZONE = 8
  let hits = 0
  for (const p of samples) {
    if (Math.hypot(p.x - from.x, p.y - from.y) < END_ZONE || Math.hypot(p.x - to.x, p.y - to.y) < END_ZONE) continue
    if (obstacles.boxes.some((b) => p.x > b.x1 - PAD && p.x < b.x2 + PAD && p.y > b.y1 - PAD && p.y < b.y2 + PAD)) hits++
    else if (
      obstacles.segments.some(
        (s) =>
          // Cheap reject first: points well outside the segment's own box.
          p.x > Math.min(s.a.x, s.b.x) - PAD - 1 &&
          p.x < Math.max(s.a.x, s.b.x) + PAD + 1 &&
          p.y > Math.min(s.a.y, s.b.y) - PAD - 1 &&
          p.y < Math.max(s.a.y, s.b.y) + PAD + 1 &&
          distanceToSegment(p, s.a, s.b) < PAD + 1,
      )
    )
      hits++
  }
  return hits
}

/** How far past the tree's left or right edge the points go: among equally clear
 *  routes, the one staying inside wins, so the figure does not grow for nothing. */
function outside(samples: Point[], obstacles: Obstacles): number {
  if (obstacles.minX === undefined || obstacles.maxX === undefined) return 0
  return Math.max(0, obstacles.minX - Math.min(...samples.map((p) => p.x)), Math.max(...samples.map((p) => p.x)) - obstacles.maxX)
}

/** How close a square connector may run to text or lines before it counts as touching. */
const SQUARE_CLEARANCE = 6

/** A square connector's default bus point, kept off labels and branches where possible:
 *  the bus row is tried at a range of depths, and the one touching the fewest things
 *  wins, ties going to the shallowest. */
export function clearBusPoint(from: Point, to: Point, obstacles: Obstacles): Point {
  const base = defaultElbowBusPoint(from, to)
  let best = base
  let bestHits = Infinity
  for (const extra of [0, 12, 24, 36, 48, 64, 80, 100, 130, 160, 200]) {
    const bend = { x: base.x, y: base.y + extra }
    // A level stretch running close alongside a triangle's base or a word reads as
    // touching it, so it keeps further off than a curve must.
    const hits = collisionCount(squareSamples(from, to, bend.y), from, to, obstacles, SQUARE_CLEARANCE)
    if (hits < bestHits) {
      best = bend
      bestHits = hits
    }
  }
  return best
}

/** A curve's default shape, kept off labels, terminals and branches where possible:
 *  turns from almost none to almost a full loop either way are tried (each with the
 *  automatic λ), and the one touching the fewest things wins, ties going to the one
 *  closest to the plain default turn (and staying inside the tree). */
export function clearCurve(from: Point, to: Point, obstacles: Obstacles, treeHeight: number): ArrowCurve {
  // The search takes a few milliseconds and every render asks again (the canvas, its
  // size, the export), so answers are kept for the same ends, height and obstacles.
  return remember(`clear|${pointKey(from)}|${pointKey(to)}|${treeHeight}|${obstaclesKey(obstacles)}`, () => searchClearCurve(from, to, obstacles, treeHeight))
}

function searchClearCurve(from: Point, to: Point, obstacles: Obstacles, treeHeight: number): ArrowCurve {
  const plain = defaultTurn(from, to)
  let best = curveWithAutoLambda(from, to, plain, treeHeight)
  let bestHits = Infinity
  let bestCost = Infinity
  const deg = Math.PI / 180
  const turns = [plain]
  for (let d = -340; d <= 340; d += 5) turns.push(d * deg)
  for (const theta of turns) {
    const curve = curveWithAutoLambda(from, to, theta, treeHeight)
    const samples = curvePoints(from, to, curve)
    const hits = collisionCount(samples, from, to, obstacles)
    const cost = Math.abs(theta - plain) / (10 * deg) + outside(samples, obstacles) / 24
    if (hits < bestHits || (hits === bestHits && cost < bestCost)) {
      best = curve
      bestHits = hits
      bestCost = cost
    }
  }
  return best
}

/** A movement arrow ready to draw (for dendrograph-core, see `arrowDrawings`). */
export interface ArrowDrawing {
  connector: Connector
  /** Start (at `connector.fromPath`, usually the trace) and end, in layout px. */
  from: Point
  to: Point
  /** SVG path data for the line. */
  d: string
  /** The line as drawn: `d`, or the pieces either side of a label written `on` it. The
   *  start marker goes on the first piece, the end marker on the last. */
  pieces: string[]
  /** Its look: `\linestyle` if written for the tag, else the defaults. */
  style: ResolvedLineStyle
  /** The label written with `label=`, placed. */
  label?: PlacedLabel
  /** For a double line (`style.lineType` `double`): what to stroke instead of each piece,
   *  its two lines, stopping under the markers (see doubleLine.ts). The markers still go on
   *  `pieces`, drawn with `stroke="none"`. */
  doublePieces?: string[]
}

/** Every movement arrow of a laid-out tree, shaped and placed as Dendrograph draws it
 *  with nothing dragged: ends under the moved phrase and the trace, a curve kept off
 *  labels and branches. For dendrograph-core; the app itself goes through
 *  `resolveConnectorRoute` to apply the user's drags. `scaleX`/`scaleY` are the
 *  tree's stretch factors (`\treesize`), as multiplied into the node positions. */
export function arrowDrawings(
  layout: LayoutResult,
  connectors: Connector[],
  options: Partial<LayoutOptions> = {},
  lineStyles: Map<string, LineStyleSpec> = new Map(),
  scaleX = 1,
  scaleY = 1,
): ArrowDrawing[] {
  const opts = { ...defaultLayoutOptions, ...options }
  return placeConnectors(connectors, layout, {}, opts, lineStyles, {}, scaleX, scaleY).map(({ connector, from, to, style, route }) => {
    const d =
      route.shape === 'square' && !route.rounded
        ? `M ${from.x},${from.y} L ${from.x},${route.bend.y} L ${to.x},${route.bend.y} L ${to.x},${to.y}`
        : route.shape === 'curve'
          ? curvePathData(from, to, route.curve)
          : commandsPathData(routeCommands(from, to, route))
    const lined = labelLine([routeCommands(from, to, route)], style.label, opts, routeLabelPoint(from, to, route))
    const pieces = style.label?.position === 'on' ? lined.runs.map(commandsPathData) : [d]
    const doublePieces = style.lineType === 'double' ? doublePiecesData(lined.runs, style.widthPx, style.headFrom, style.headTo, style.sizeFrom, style.sizeTo) : undefined
    return { connector, from, to, d, pieces, style, ...(lined.label && { label: lined.label }), ...(doublePieces && { doublePieces }) }
  })
}

/** A `\path` line ready to draw (for dendrograph-core, see `pathLines`). */
export interface PathLine {
  spec: PathSpec
  /** SVG path data, one piece for each stretch between labelled nodes (and either side
   *  of a label written `on` it), from `spec.fromPath` to `spec.toPath`. The start
   *  marker goes on the first piece, the end marker on the last. */
  pieces: string[]
  widthPx: number
  /** The arrowhead size at each end, px (see `arrowheadSize`): the other marks are sized from it. */
  sizeFrom: number
  sizeTo: number
  label?: PlacedLabel
  /** For a double line: the two lines of each piece, as for `ArrowDrawing.doublePieces`. */
  doublePieces?: string[]
}

/** The path data of the two lines of each run of a double line. */
function doublePiecesData(runs: PathCommand[][], widthPx: number, headFrom: EndMarker, headTo: EndMarker, sizeFrom: number, sizeTo: number): string[] {
  return runs.map((run, i) =>
    doubleRun(run, widthPx, i === 0 ? headFrom : 'none', i === runs.length - 1 ? headTo : 'none', sizeFrom, sizeTo)
      .map((l) => polylineData(l))
      .join(' '),
  )
}

/** Every `\path` line of a laid-out tree, as Dendrograph draws it (for dendrograph-core). */
export function pathLines(layout: LayoutResult, options: Partial<LayoutOptions> = {}, scaleX = 1, scaleY = 1): PathLine[] {
  const opts = { ...defaultLayoutOptions, ...options }
  return pathDrawings(layout, opts, {}, scaleX, scaleY).map(({ spec, runs, widthPx, sizeFrom, sizeTo }) => {
    const lined = labelLine(
      runs.map((run) => runCommands(run, spec.lineType === 'wavy', widthPx)),
      spec.label,
      opts,
    )
    const doublePieces = spec.lineType === 'double' ? doublePiecesData(lined.runs, widthPx, spec.headFrom, spec.headTo, sizeFrom, sizeTo) : undefined
    return { spec, pieces: lined.runs.map(commandsPathData), widthPx, sizeFrom, sizeTo, ...(lined.label && { label: lined.label }), ...(doublePieces && { doublePieces }) }
  })
}

/** Every `\domain` shape of a laid-out tree (for dendrograph-core): to draw behind it. */
export function domainShapes(layout: LayoutResult, options: Partial<LayoutOptions> = {}, scaleX = 1, scaleY = 1): DomainDrawing[] {
  return domainDrawings(layout, { ...defaultLayoutOptions, ...options }, {}, scaleX, scaleY)
}

/** The triangle over a roof's children (`TreeNode.roof`; for dendrograph-core). */
export function roofTriangle(n: LayoutNode, options: Partial<LayoutOptions> = {}, scaleX = 1, scaleY = 1): { apex: Point; left: Point; right: Point } {
  return roofGeometry(n, {}, { ...defaultLayoutOptions, ...options }, scaleX, scaleY)
}

/** The box the tree and its movement arrows take up, in layout px (for
 *  dendrograph-core): it reaches left of or above 0 where an arrow swings out past
 *  the tree, so size the drawing from it rather than from the layout's own width and
 *  height. */
export function figureBounds(
  layout: LayoutResult,
  connectors: Connector[],
  options: Partial<LayoutOptions> = {},
  lineStyles: Map<string, LineStyleSpec> = new Map(),
  scaleX = 1,
  scaleY = 1,
): Extent {
  return figureExtent(layout, connectors, { ...defaultLayoutOptions, ...options }, {}, lineStyles, {}, scaleX, scaleY)
}
