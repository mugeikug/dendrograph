import { measureLabelHeight, measureSegmentWidth, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { branchLines, branchStyleOf, type BranchLine } from '../core/branchStyle'
import type { ConnectorShape } from '../core/lineStyle'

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

/** Gap between the bottom of a node's content and a movement arrow's end. */
const ARROW_ANCHOR_GAP = 4

/** Where a movement arrow attaches to a node.
 *  - A plain leaf (e.g. a trace): just below its own label, as before.
 *  - A phrase (anything with children, or a triangle): horizontally on the line that
 *    splits the smallest box holding the whole subtree 2:3 (left:right); vertically
 *    ~1.25 lines below the lowest terminal that this vertical line crosses (falling back to the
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
  if (!isPhrase) return { x, y: terminals[0].bottom + ARROW_ANCHOR_GAP }
  const distance = (t: { left: number; right: number }) => (x < t.left ? t.left - x : x > t.right ? x - t.right : 0)
  const nearest = Math.min(...terminals.map(distance))
  const bottom = Math.max(...terminals.filter((t) => distance(t) === nearest).map((t) => t.bottom))
  return { x, y: bottom + ARROW_ANCHOR_GAP + opts.fontSize * 1.5 }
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
  return { boxes, segments }
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const len2 = vx * vx + vy * vy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2))
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy))
}

/** Points along a connector, as drawn for the given bend point. */
function connectorSamples(shape: ConnectorShape, from: Point, to: Point, bend: Point): Point[] {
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
  const steps = 80
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    pts.push({ x: u * u * from.x + 2 * u * t * bend.x + t * t * to.x, y: u * u * from.y + 2 * u * t * bend.y + t * t * to.y })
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
    for (const k of [1, 0.8, 1.25, 0.6, 1.5, 1.75, 2, 2.5, 3, 0.4]) {
      for (const h of [0, -0.15, 0.15, -0.3, 0.3, -0.5, 0.5]) {
        candidates.push({ bend: { x: mid.x + h * span, y: mid.y + bulge * k }, cost: Math.abs(k - 1) * 2 + Math.abs(h) * 3 })
      }
    }
  }
  let best = candidates[0]
  let bestHits = Infinity
  for (const c of candidates) {
    const hits = collisionCount(connectorSamples(shape, from, to, c.bend), from, to, obstacles)
    if (hits < bestHits || (hits === bestHits && c.cost < best.cost)) {
      best = c
      bestHits = hits
    }
  }
  return best.bend
}
