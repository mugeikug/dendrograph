import { measureLabelHeight, measureSegmentWidth, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { branchLines, branchStyleOf, type BranchLine } from '../core/branchStyle'
import { resolveLineStyle, type ConnectorShape, type LineStyleSpec } from '../core/lineStyle'
import type { Connector } from '../core/movement'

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
  return { x: (n.x + (adj?.dx ?? 0)) * scaleX, y: (n.y + (adj?.dy ?? 0)) * scaleY }
}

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
  const baseY = Math.max(topY + n.rowBelow * scaleY, apexY + MIN_TRIANGLE_HEIGHT)
  return { apexY, baseY, yieldTextY: baseY + opts.fontSize }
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

/** Gap between the lowest terminal under a phrase and a movement arrow's end:
 *  this many px plus `PHRASE_ANCHOR_LINES` lines (user's choice, 2026-12-21). */
const ARROW_ANCHOR_GAP = 4
const PHRASE_ANCHOR_LINES = 0.5

/** Gap below a plain leaf (a trace, usually) and the arrow end attached to it. */
const LEAF_ANCHOR_GAP = 7

/** One cubic piece of a curve, starting where the previous one (or the curve) ends. */
export interface CurveSegment {
  c1: Point
  c2: Point
  to: Point
}

/** A movement arrow's curve as cubic pieces. The bend point is the handle the user drags;
 *  the curve is the circular arc through both ends and the midpoint of the quadratic
 *  curve that has the bend point as its control point, so it bends evenly all along
 *  (chosen over the plain quadratic curve by the user, 2026-12-21). A nearly straight
 *  one is that quadratic curve, written as a cubic. */
export function curveSegments(from: Point, to: Point, bend: Point): CurveSegment[] {
  const quad = (): CurveSegment[] => [{
    c1: { x: from.x + ((bend.x - from.x) * 2) / 3, y: from.y + ((bend.y - from.y) * 2) / 3 },
    c2: { x: to.x + ((bend.x - to.x) * 2) / 3, y: to.y + ((bend.y - to.y) * 2) / 3 },
    to,
  }]
  const mid = { x: (from.x + 2 * bend.x + to.x) / 4, y: (from.y + 2 * bend.y + to.y) / 4 }
  // Circle through from, mid, to.
  const ax = from.x, ay = from.y, bx = mid.x, by = mid.y, cx = to.x, cy = to.y
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
  const chord = Math.hypot(cx - ax, cy - ay)
  if (Math.abs(d) < 1e-6 * Math.max(1, chord * chord)) return quad() // (almost) straight
  const sq = (x: number, y: number) => x * x + y * y
  const ox = (sq(ax, ay) * (by - cy) + sq(bx, by) * (cy - ay) + sq(cx, cy) * (ay - by)) / d
  const oy = (sq(ax, ay) * (cx - bx) + sq(bx, by) * (ax - cx) + sq(cx, cy) * (bx - ax)) / d
  const r = Math.hypot(ax - ox, ay - oy)
  const angle = (p: Point) => Math.atan2(p.y - oy, p.x - ox)
  // Sweep from `from` to `to` in the direction that passes through `mid`.
  const norm = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  const a0 = angle(from)
  const ccw = norm(angle(mid) - a0) < norm(angle(to) - a0)
  const sweep = ccw ? norm(angle(to) - a0) : -norm(a0 - angle(to))
  const pieces = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)))
  const step = sweep / pieces
  const k = (4 / 3) * Math.tan(step / 4) * r
  const segments: CurveSegment[] = []
  for (let i = 0; i < pieces; i++) {
    const t0 = a0 + step * i
    const t1 = t0 + step
    const p0 = { x: ox + r * Math.cos(t0), y: oy + r * Math.sin(t0) }
    const p1 = i === pieces - 1 ? to : { x: ox + r * Math.cos(t1), y: oy + r * Math.sin(t1) }
    segments.push({
      c1: { x: p0.x - k * Math.sin(t0), y: p0.y + k * Math.cos(t0) },
      c2: { x: p1.x + k * Math.sin(t1), y: p1.y - k * Math.cos(t1) },
      to: p1,
    })
  }
  return segments
}

/** SVG path data for a curve from `from` (see `curveSegments`). */
export function curvePathData(from: Point, to: Point, bend: Point): string {
  return `M ${from.x},${from.y}` + curveSegments(from, to, bend).map((s) => ` C ${s.c1.x},${s.c1.y} ${s.c2.x},${s.c2.y} ${s.to.x},${s.to.y}`).join('')
}

/** Where a movement arrow attaches to a node.
 *  - A plain leaf (e.g. a trace): 7px below its own label.
 *  - A phrase (anything with children, or a triangle): horizontally on the line that
 *    splits the smallest box holding the whole subtree 2:3 (left:right); vertically
 *    4px + half a line below the lowest terminal that this vertical line crosses (falling back to the
 *    terminal nearest to it when the line runs through a gap between terminals).
 *    So the arrow may reach up into the phrase's box, ending under the phrase's middle
 *    rather than under its lowest (possibly far off-center) content -- which reads
 *    clearly as "this whole XP moved" (requested by the user, 2026-12-11).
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
  const terminals: { left: number; right: number; bottom: number }[] = []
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
      terminals.push({ left: l, right: r, bottom: b })
    }
    d.children.forEach(visit)
  }
  visit(n)
  // Not the exact middle: 2:3 from the left reads better as "this whole phrase"
  // (user's preference, 2026-12-11). A leaf's box is just itself, so use its center.
  const isPhrase = n.children.length > 0 || n.node.isTriangle
  const x = isPhrase ? left + (right - left) * 0.4 : (left + right) / 2
  if (!isPhrase) return { x, y: terminals[0].bottom + LEAF_ANCHOR_GAP }
  const distance = (t: { left: number; right: number }) => (x < t.left ? t.left - x : x > t.right ? x - t.right : 0)
  const nearest = Math.min(...terminals.map(distance))
  const bottom = Math.max(...terminals.filter((t) => distance(t) === nearest).map((t) => t.bottom))
  return { x, y: bottom + ARROW_ANCHOR_GAP + opts.fontSize * PHRASE_ANCHOR_LINES }
}

/** Keys in `arrowAdjustments` for a connector's start/end-point nudges. They live in
 *  the same record as the bend-point nudge (keyed by the bare connector id), so saved
 *  files and the "reset all" action cover them with no format change. Stored in the
 *  tree's pre-scale coordinates, like node adjustments. */
export const arrowEndKey = (connectorId: string, end: 'from' | 'to') => `${connectorId}@${end}`

/** A connector's actual start and end points: the automatic anchors (`arrowAnchor`),
 *  each shifted by whatever the user dragged that end by. */
export function connectorEnds(
  connector: { id: string; fromPath: string; toPath: string },
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  arrowAdjustments: ArrowAdjustments,
  scaleX = 1,
  scaleY = 1,
): { from: Point; to: Point } {
  const end = (path: string, which: 'from' | 'to'): Point => {
    const p = arrowAnchor(path, layout, adjustments, opts, scaleX, scaleY)
    const adj = arrowAdjustments[arrowEndKey(connector.id, which)]
    return adj ? { x: p.x + adj.dx * scaleX, y: p.y + adj.dy * scaleY } : p
  }
  return { from: end(connector.fromPath, 'from'), to: end(connector.toPath, 'to') }
}

/** Default quadratic-bezier control point for an arrow between two anchors: the
 *  midpoint, bulged downward so the curve arcs below the direct line between them
 *  (matching the "swoop below the tree" convention for movement arrows) rather than
 *  cutting straight through whatever sits between the two nodes. The bulge is generous
 *  on purpose -- a curve that hugs the straight line almost always clips through
 *  intervening labels/branches, and a wide detour is easier to live with (or nudge in
 *  slightly by dragging) than a tight one is to pull outward. */
export function defaultArrowControlPoint(from: Point, to: Point): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const bulge = Math.max(70, Math.abs(dy) * 0.75, Math.abs(dx) * 0.35)
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + bulge }
}

/** The control point actually used for rendering/export: the default, shifted by
 *  whatever the user dragged (an offset, same pattern as node position adjustments). */
export function resolveArrowControlPoint(
  arrowId: string,
  from: Point,
  to: Point,
  arrowAdjustments: ArrowAdjustments,
): Point {
  const def = defaultArrowControlPoint(from, to)
  const adj = arrowAdjustments[arrowId]
  return { x: def.x + (adj?.dx ?? 0), y: def.y + (adj?.dy ?? 0) }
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

/** The bend point actually used for rendering/export -- a curve's control point or a
 *  square connector's bus point (see `defaultElbowBusPoint`), whichever `shape` calls
 *  for -- shifted by whatever the user dragged. Both shapes share one
 *  adjustment-offset mechanism/storage (`arrowAdjustments`), so switching a tag's
 *  `\linestyle` shape doesn't lose a previously-dragged nudge in a confusing way (it's
 *  just reinterpreted relative to the new shape's own default point). */
export function resolveConnectorBendPoint(
  connectorId: string,
  shape: ConnectorShape,
  from: Point,
  to: Point,
  arrowAdjustments: ArrowAdjustments,
  obstacles?: Obstacles,
): Point {
  const def = obstacles
    ? clearBendPoint(shape, from, to, obstacles)
    : shape === 'square'
      ? defaultElbowBusPoint(from, to)
      : defaultArrowControlPoint(from, to)
  const adj = arrowAdjustments[connectorId]
  return { x: def.x + (adj?.dx ?? 0), y: def.y + (adj?.dy ?? 0) }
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
      const labelWidth = n.node.label.reduce((w, s) => w + measureSegmentWidth(s, opts), 0)
      const box = textBox(pos.x, labelWidth, g.labelY)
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
  if (connectors.length === 0) return e
  const obstacles = connectorObstacles(layout, adjustments, opts, scaleX, scaleY)
  // Leave room for an arrowhead or a line sticking out past the outermost point.
  const margin = 6
  for (const connector of connectors) {
    const { from, to } = connectorEnds(connector, layout, adjustments, opts, arrowAdjustments, scaleX, scaleY)
    const shape = resolveLineStyle(connector.tag, lineStyles, opts.branchWidthPt).shape
    const bend = resolveConnectorBendPoint(connector.id, shape, from, to, arrowAdjustments, obstacles)
    const points = shape === 'square' ? [from, { x: from.x, y: bend.y }, { x: to.x, y: bend.y }, to] : connectorSamples(shape, from, to, bend)
    for (const p of points) {
      e.minX = Math.min(e.minX, p.x - margin)
      e.maxX = Math.max(e.maxX, p.x + margin)
      e.minY = Math.min(e.minY, p.y - margin)
      e.maxY = Math.max(e.maxY, p.y)
    }
  }
  return e
}

/** Points along a connector, as drawn for the given bend point. */
export function connectorSamples(shape: ConnectorShape, from: Point, to: Point, bend: Point): Point[] {
  const pts: Point[] = []
  if (shape === 'square') {
    const legs: [Point, Point][] = [
      [from, { x: from.x, y: bend.y }],
      [{ x: from.x, y: bend.y }, { x: to.x, y: bend.y }],
      [{ x: to.x, y: bend.y }, to],
    ]
    for (const [a, b] of legs) {
      const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4))
      for (let i = 0; i <= steps; i++) pts.push({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps })
    }
    return pts
  }
  let start = from
  const segments = curveSegments(from, to, bend)
  const steps = Math.ceil(80 / segments.length)
  pts.push(from)
  for (const { c1, c2, to: end } of segments) {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const u = 1 - t
      const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
      pts.push({ x: a * start.x + b * c1.x + c * c2.x + d * end.x, y: a * start.y + b * c1.y + c * c2.y + d * end.y })
    }
    start = end
  }
  return pts
}

/** How many points of a connector run through text or across a line. Points right at
 *  the two ends are ignored: the anchors themselves sit next to their own nodes. */
function collisionCount(samples: Point[], from: Point, to: Point, obstacles: Obstacles): number {
  const PAD = 2
  const END_ZONE = 8
  let hits = 0
  for (const p of samples) {
    if (Math.hypot(p.x - from.x, p.y - from.y) < END_ZONE || Math.hypot(p.x - to.x, p.y - to.y) < END_ZONE) continue
    if (obstacles.boxes.some((b) => p.x > b.x1 - PAD && p.x < b.x2 + PAD && p.y > b.y1 - PAD && p.y < b.y2 + PAD)) hits++
    else if (obstacles.segments.some((s) => distanceToSegment(p, s.a, s.b) < PAD + 1)) hits++
  }
  return hits
}

/** The default bend point, chosen to keep the connector off labels, terminals and
 *  branches where possible: a range of curve depths and sideways shifts (or, for a
 *  square connector, bus-row depths) is tried, and the one touching the fewest things
 *  wins, ties going to the one closest to the plain default shape. */
export function clearBendPoint(shape: ConnectorShape, from: Point, to: Point, obstacles: Obstacles): Point {
  const candidates: { bend: Point; cost: number }[] = []
  if (shape === 'square') {
    const base = defaultElbowBusPoint(from, to)
    for (const extra of [0, 12, 24, 36, 48, 64, 80, 100, 130, 160, 200]) {
      candidates.push({ bend: { x: base.x, y: base.y + extra }, cost: extra / 24 })
    }
  } else {
    const base = defaultArrowControlPoint(from, to)
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
    const bulge = base.y - mid.y
    const span = Math.max(40, Math.abs(to.x - from.x))
    for (const k of [1, 0.8, 1.25, 0.6, 1.5, 1.75, 2, 2.5, 3, 0.4, 3.5, 4, 5, 6]) {
      for (const h of [0, -0.15, 0.15, -0.3, 0.3, -0.5, 0.5, -0.75, 0.75, -1, 1]) {
        candidates.push({ bend: { x: mid.x + h * span, y: mid.y + bulge * k }, cost: Math.abs(k - 1) * 2 + Math.abs(h) * 3 })
      }
    }
  }
  let best = candidates[0]
  let bestHits = Infinity
  for (const c of candidates) {
    const samples = connectorSamples(shape, from, to, c.bend)
    const hits = collisionCount(samples, from, to, obstacles)
    if (obstacles.minX !== undefined && obstacles.maxX !== undefined) {
      const out = Math.max(0, obstacles.minX - Math.min(...samples.map((p) => p.x)), Math.max(...samples.map((p) => p.x)) - obstacles.maxX)
      c.cost += out / 24
    }
    if (hits < bestHits || (hits === bestHits && c.cost < best.cost)) {
      best = c
      bestHits = hits
    }
  }
  return best.bend
}
