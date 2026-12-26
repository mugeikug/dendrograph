import { defaultLayoutOptions, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { arrowheadSize, ptToPx, type EndMarker, type PathSpec } from '../core/lineStyle'
import { branchStartY, clearOfLabels, resolvePos, sharedBranchCommands, type Adjustments, type Point } from './geometry'

/** One piece of a drawn line: move to, straight line to, quadratic curve to (the
 *  control point, then the end) or cubic curve to. The same pieces make the SVG path and
 *  the Word shape. */
export type PathCommand =
  | { op: 'M'; to: Point }
  | { op: 'L'; to: Point }
  | { op: 'Q'; c: Point; to: Point }
  | { op: 'C'; c1: Point; c2: Point; to: Point }

/** Every point a command names, control points included. */
export function commandPoints(c: PathCommand): Point[] {
  return c.op === 'Q' ? [c.c, c.to] : c.op === 'C' ? [c.c1, c.c2, c.to] : [c.to]
}

/** How long the drawn line is (curves measured along 16 chords each), for fitting a dash
 *  pattern to it (see `dashPattern`). */
export function commandsLength(commands: PathCommand[]): number {
  let length = 0
  let at: Point | undefined
  for (const c of commands) {
    if (c.op === 'M' || !at) {
      at = c.to
      continue
    }
    const from: Point = at
    if (c.op === 'L') {
      length += Math.hypot(c.to.x - from.x, c.to.y - from.y)
    } else {
      let prev = from
      for (let i = 1; i <= 16; i++) {
        const t = i / 16
        const u = 1 - t
        const p =
          c.op === 'Q'
            ? { x: u * u * from.x + 2 * u * t * c.c.x + t * t * c.to.x, y: u * u * from.y + 2 * u * t * c.c.y + t * t * c.to.y }
            : {
                x: u * u * u * from.x + 3 * u * u * t * c.c1.x + 3 * u * t * t * c.c2.x + t * t * t * c.to.x,
                y: u * u * u * from.y + 3 * u * u * t * c.c1.y + 3 * u * t * t * c.c2.y + t * t * t * c.to.y,
              }
        length += Math.hypot(p.x - prev.x, p.y - prev.y)
        prev = p
      }
    }
    at = c.to
  }
  return length
}

/** Points along a drawn line: each straight piece's ends, and `perCurve` points along
 *  each curve. */
export function commandSamples(commands: PathCommand[], perCurve = 16): Point[] {
  const pts: Point[] = []
  let at: Point | undefined
  for (const c of commands) {
    if (c.op === 'M' || c.op === 'L' || !at) {
      pts.push(c.to)
      at = c.to
      continue
    }
    const from: Point = at
    for (let i = 1; i <= perCurve; i++) {
      const t = i / perCurve
      const u = 1 - t
      pts.push(
        c.op === 'Q'
          ? { x: u * u * from.x + 2 * u * t * c.c.x + t * t * c.to.x, y: u * u * from.y + 2 * u * t * c.c.y + t * t * c.to.y }
          : {
              x: u * u * u * from.x + 3 * u * u * t * c.c1.x + 3 * u * t * t * c.c2.x + t * t * t * c.to.x,
              y: u * u * u * from.y + 3 * u * u * t * c.c1.y + 3 * u * t * t * c.c2.y + t * t * t * c.to.y,
            },
      )
    }
    at = c.to
  }
  return pts
}

/** A drawn line with `atStart` px cut off its start and `atEnd` px off its end, its
 *  curves still curves (cut where they reach that length, as de Casteljau splits them),
 *  so that Word keeps them editable. Only the first and the last piece are cut; a line
 *  too short for that is left as it is. */
export function trimCommands(commands: PathCommand[], atStart: number, atEnd: number): PathCommand[] {
  const drawn = commands.filter((c) => c.op !== 'M')
  if (commands[0]?.op !== 'M' || drawn.length === 0 || (atStart <= 0 && atEnd <= 0)) return commands
  const starts: Point[] = []
  let at = commands[0].to
  for (const c of drawn) {
    starts.push(at)
    at = c.to
  }
  const pieceLength = (i: number) => commandsLength([{ op: 'M', to: starts[i] }, drawn[i]])
  const last = drawn.length - 1
  const firstCut = atStart > 0 ? atStart : 0
  const lastCut = atEnd > 0 ? atEnd : 0
  if (last === 0 ? firstCut + lastCut >= pieceLength(0) * 0.9 : firstCut >= pieceLength(0) * 0.9 || lastCut >= pieceLength(last) * 0.9) return commands
  const pieces: { from: Point; c: PathCommand }[] = drawn.map((c, i) => ({ from: starts[i], c }))
  if (lastCut > 0) {
    const p = pieces[last]
    pieces[last] = { from: p.from, c: cutPiece(p.from, p.c, 0, tAtLength(p.from, p.c, pieceLength(last) - lastCut)).c }
  }
  if (firstCut > 0) {
    const p = pieces[0]
    pieces[0] = cutPiece(p.from, p.c, tAtLength(p.from, p.c, firstCut), 1)
  }
  return [{ op: 'M', to: pieces[0].from }, ...pieces.map((p) => p.c)]
}

/** The parameter at which a piece from `from` has run `length` px along it. */
function tAtLength(from: Point, c: PathCommand, length: number): number {
  const steps = 64
  let run = 0
  let prev = from
  for (let i = 1; i <= steps; i++) {
    const p = pointAt(from, c, i / steps)
    const d = Math.hypot(p.x - prev.x, p.y - prev.y)
    if (run + d >= length) return (i - 1 + (d > 0 ? (length - run) / d : 0)) / steps
    run += d
    prev = p
  }
  return 1
}

function pointAt(from: Point, c: PathCommand, t: number): Point {
  const u = 1 - t
  if (c.op === 'Q') return { x: u * u * from.x + 2 * u * t * c.c.x + t * t * c.to.x, y: u * u * from.y + 2 * u * t * c.c.y + t * t * c.to.y }
  if (c.op === 'C') {
    return {
      x: u * u * u * from.x + 3 * u * u * t * c.c1.x + 3 * u * t * t * c.c2.x + t * t * t * c.to.x,
      y: u * u * u * from.y + 3 * u * u * t * c.c1.y + 3 * u * t * t * c.c2.y + t * t * t * c.to.y,
    }
  }
  return { x: from.x + (c.to.x - from.x) * t, y: from.y + (c.to.y - from.y) * t }
}

/** The stretch of a piece from `from` between parameters `t0` and `t1`, as a piece of its own. */
function cutPiece(from: Point, c: PathCommand, t0: number, t1: number): { from: Point; c: PathCommand } {
  const lerp = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  // The control points of the curve from 0 to t, and from t to 1 (de Casteljau).
  const head = (pts: Point[], t: number): Point[] => {
    const out = [pts[0]]
    let row = pts
    while (row.length > 1) {
      row = row.slice(1).map((p, i) => lerp(row[i], p, t))
      out.push(row[0])
    }
    return out
  }
  const tail = (pts: Point[], t: number): Point[] => head([...pts].reverse(), 1 - t).reverse()
  const pts = c.op === 'Q' ? [from, c.c, c.to] : c.op === 'C' ? [from, c.c1, c.c2, c.to] : [from, c.to]
  let part = t1 < 1 ? head(pts, t1) : pts
  // t0 measured on what is left once the end is cut.
  if (t0 > 0) part = tail(part, t1 < 1 ? t0 / t1 : t0)
  const [start, ...rest] = part
  if (c.op === 'Q') return { from: start, c: { op: 'Q', c: rest[0], to: rest[1] } }
  if (c.op === 'C') return { from: start, c: { op: 'C', c1: rest[0], c2: rest[1], to: rest[2] } }
  return { from: start, c: { op: 'L', to: rest[0] } }
}

/** The length round a closed outline through `points`. */
export function perimeter(points: Point[]): number {
  return points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length]
    return sum + Math.hypot(q.x - p.x, q.y - p.y)
  }, 0)
}

/** The length round an oval with these half-axes (Ramanujan's approximation). */
export function ellipsePerimeter(rx: number, ry: number): number {
  return Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)))
}

/** A `\path` ready to draw. The line is cut where it passes a node's label, so it comes
 *  in `runs`: the start marker goes on the first run's start, the end marker on the last
 *  run's end. */
export interface PathDrawing {
  spec: PathSpec
  /** Each run's corner points, in drawing order (from `spec.fromPath` to `spec.toPath`). */
  runs: Point[][]
  widthPx: number
  /** The arrowhead size at each end, px (see rrowheadSize). */
  sizeFrom: number
  sizeTo: number
}

/** Where the branches down from a node start, given the node and its resolved top y. */
export type BranchStart = (n: LayoutNode, topY: number) => number

interface Line {
  p: Point
  v: Point
}

function intersect(a: Line, b: Line): Point | undefined {
  const det = a.v.x * b.v.y - a.v.y * b.v.x
  if (Math.abs(det) < 1e-9) return undefined
  const t = ((b.p.x - a.p.x) * b.v.y - (b.p.y - a.p.y) * b.v.x) / det
  return { x: a.p.x + t * a.v.x, y: a.p.y + t * a.v.y }
}

/** The point of `line` at height `y` (the line is never level: it follows a branch). */
function atY(line: Line, y: number): Point {
  if (Math.abs(line.v.y) < 1e-9) return { x: line.p.x, y }
  const t = (y - line.p.y) / line.v.y
  return { x: line.p.x + t * line.v.x, y }
}

/** The unit vector square to `v` on the chosen side. */
function sideNormal(v: Point, side: PathSpec['side']): Point {
  const len = Math.hypot(v.x, v.y) || 1
  const n1 = { x: v.y / len, y: -v.x / len }
  const n2 = { x: -n1.x, y: -n1.y }
  const pick = (primary: 'x' | 'y', sign: number, fallback: 'x' | 'y', fallbackSign: number) => {
    const n = Math.abs(n1[primary]) > 1e-6 ? n1 : null
    if (n) return Math.sign(n1[primary]) === sign ? n1 : n2
    return Math.sign(n1[fallback]) === fallbackSign ? n1 : n2
  }
  switch (side) {
    case 'above':
      return pick('y', -1, 'x', -1)
    case 'below':
      return pick('y', 1, 'x', 1)
    case 'left':
      return pick('x', -1, 'y', -1)
    case 'right':
      return pick('x', 1, 'y', 1)
  }
}

/** Points along a curve moved `d` off it, on the side chosen where it starts and kept on
 *  that side all the way (a side named by direction would flip where the curve turns). */
function offsetSamples(points: Point[], d: number, side: PathSpec['side']): Point[] {
  const v0 = { x: points[1].x - points[0].x, y: points[1].y - points[0].y }
  const n0 = sideNormal(v0, side)
  const left = v0.x * n0.y - v0.y * n0.x > 0
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]
    const b = points[Math.min(points.length - 1, i + 1)]
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const t = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
    const n = left ? { x: -t.y, y: t.x } : { x: t.y, y: -t.x }
    return { x: p.x + n.x * d, y: p.y + n.y * d }
  })
}

/** The ends of a piece where it may be joined to another piece: the node, the line
 *  running into it, and the point to replace. */
interface JoinEnd {
  node: LayoutNode
  line: Line
  run: Point[]
  index: number
}

/** Every `\path` of the tree (see `TreeNode.paths`), as drawn: lines alongside the
 *  branches, `offset` away from them on the chosen side, joined at a corner where they
 *  pass a node with no label and cut at a labelled one (stopping at the top of its label
 *  and starting again below it, as the branches do). Two pieces ending at the same
 *  unlabelled node are joined there too, so a line can change its look part way, as in
 *  a search path that turns dashed for its last stretch. */
export function pathDrawings(
  layout: LayoutResult,
  options: Partial<LayoutOptions> = {},
  adjustments: Adjustments = {},
  scaleX = 1,
  scaleY = 1,
  branchStart?: BranchStart,
): PathDrawing[] {
  const opts = { ...defaultLayoutOptions, ...options }
  const specs = layout.root.node.paths ?? []
  if (specs.length === 0) return []
  const pos = (n: LayoutNode) => resolvePos(n, adjustments, scaleX, scaleY)
  const start = (n: LayoutNode) => (branchStart ?? ((m, y) => branchStartY(m, y, opts)))(n, pos(n).y)
  const labelled = (n: LayoutNode) => n.node.label.length > 0
  // Half the width of a node's text (its room less the margins), px.
  const textHalf = (n: LayoutNode) => Math.max(0, n.width / 2 - opts.fontSize * 0.375)
  const joinEnds = new Map<LayoutNode, JoinEnd[]>()
  const addJoinEnd = (end: JoinEnd) => joinEnds.set(end.node, [...(joinEnds.get(end.node) ?? []), end])

  const drawings = specs.map((spec): PathDrawing => {
    const down = spec.toPath.startsWith(`${spec.fromPath}-`)
    const topPath = down ? spec.fromPath : spec.toPath
    const bottomPath = down ? spec.toPath : spec.fromPath
    // The nodes from the top one down to the bottom one.
    const chain: LayoutNode[] = []
    for (let p = topPath; ; ) {
      const n = layout.nodesByPath.get(p)
      if (!n) break
      chain.push(n)
      if (p === bottomPath) break
      const next = bottomPath.slice(p.length + 1).split('-')[0]
      p = `${p}-${next}`
    }
    const d = ptToPx(spec.offsetPt)
    // A line may end at `=x~w` (never pass one: it has nothing under it). It then runs on
    // along the branch from that mother to x, and stops at x as at any node.
    const bottom = chain[chain.length - 1]
    const sharedTo = bottom?.node.shared ? layout.nodesByPath.get(bottom.node.shared.path) : undefined
    const endNode = sharedTo ?? bottom
    let curve: Point[] | undefined
    const lines: Line[] = []
    for (let k = 0; k + 1 < chain.length; k++) {
      const a = { x: pos(chain[k]).x, y: start(chain[k]) }
      let b = pos(chain[k + 1])
      if (sharedTo && k + 2 === chain.length) {
        b = pos(sharedTo)
        const around = sharedTo.node.path.startsWith(`${chain[k].node.path}-`)
        const commands = sharedBranchCommands(a, b, pos(bottom), around, clearOfLabels(layout, pos, opts.fontSize), opts.fontSize)
        if (commands.some((c) => c.op === 'C')) {
          curve = offsetSamples(commandSamples(commands, 32), d, spec.side)
          const v = { x: curve[1].x - curve[0].x, y: curve[1].y - curve[0].y }
          lines.push({ p: curve[0], v })
          continue
        }
      }
      const v = { x: b.x - a.x, y: b.y - a.y }
      const n = sideNormal(v, spec.side)
      lines.push({ p: { x: a.x + n.x * d, y: a.y + n.y * d }, v })
    }
    const runs: Point[][] = []
    if (lines.length === 0) return pathLook(spec, runs, opts)
    let run: Point[] = [atY(lines[0], start(chain[0]))]
    const miterLimit = Math.max(6 * d, d + 12)
    for (let k = 1; k < chain.length - 1; k++) {
      const node = chain[k]
      const top = pos(node).y
      if (labelled(node)) {
        run.push(atY(lines[k - 1], top))
        runs.push(run)
        let restart = atY(lines[k], start(node))
        if (sharedTo && !curve && k + 2 === chain.length) {
          // A nearly level branch to x leaves her text by its side before its bottom.
          const l = lines[k]
          const tY = ((l.v.y >= 0 ? start(node) : pos(node).y) - l.p.y) / l.v.y
          const edge = pos(node).x + Math.sign(l.v.x) * textHalf(node)
          const tX = Math.abs(l.v.x) < 1e-9 ? Infinity : (edge - l.p.x) / l.v.x
          // A line on the side away from the text starts square beside her branch's start.
          const t = Math.max(Math.min(tY, tX), 0)
          restart = { x: l.p.x + l.v.x * t, y: l.p.y + l.v.y * t }
        }
        run = [restart]
        continue
      }
      const x = intersect(lines[k - 1], lines[k])
      if (x && Math.hypot(x.x - pos(node).x, x.y - top) <= miterLimit) run.push(x)
      else {
        // Running straight on (or turning too sharply for a neat corner).
        const p = atY(lines[k - 1], top)
        const q = atY(lines[k], top)
        run.push(p)
        if (Math.hypot(q.x - p.x, q.y - p.y) > 1e-6) run.push(q)
      }
    }
    let endLine = lines[lines.length - 1]
    if (curve) {
      // On along the curve, from past the corner already made at the mother.
      const from = run[run.length - 1]
      const u = endLine.v
      const along = (p: Point) => (p.x - curve![0].x) * u.x + (p.y - curve![0].y) * u.y
      let i = 1
      while (i < curve.length - 1 && along(curve[i]) <= along(from)) i++
      run.push(...curve.slice(i))
      const [p, q] = curve.slice(-2)
      endLine = { p: q, v: { x: q.x - p.x, y: q.y - p.y } }
    } else if (sharedTo) {
      // Such a branch may be nearly level, so the line stops where it meets x's text,
      // at its top or at its side, whichever comes first.
      const at = pos(sharedTo)
      // (Coming up from below, it meets the bottom of the text.)
      const tY = ((endLine.v.y >= 0 ? at.y : start(sharedTo)) - endLine.p.y) / endLine.v.y
      const edge = at.x - Math.sign(endLine.v.x) * textHalf(sharedTo)
      const tX = Math.abs(endLine.v.x) < 1e-9 ? -Infinity : (edge - endLine.p.x) / endLine.v.x
      // A line on the side away from the text never meets it: it stops square beside x.
      const n = sideNormal(endLine.v, spec.side)
      const vv = endLine.v.x ** 2 + endLine.v.y ** 2
      const tBeside = ((at.x + n.x * d - endLine.p.x) * endLine.v.x + (at.y + n.y * d - endLine.p.y) * endLine.v.y) / vv
      const t = Math.min(Math.max(tY, tX), tBeside)
      run.push({ x: endLine.p.x + endLine.v.x * t, y: endLine.p.y + endLine.v.y * t })
    } else run.push(atY(endLine, pos(endNode).y))
    runs.push(run)
    // The two ends, for joining to other pieces.
    const first = runs[0]
    const last = runs[runs.length - 1]
    addJoinEnd({ node: chain[0], line: lines[0], run: first, index: 0 })
    addJoinEnd({ node: endNode, line: endLine, run: last, index: last.length - 1 })
    return pathLook(spec, runs, opts)
  })

  // Pieces meeting at an unlabelled node join at the corner their lines make there.
  for (const [node, ends] of joinEnds) {
    if (ends.length !== 2 || labelled(node)) continue
    const [e1, e2] = ends
    const x = intersect(e1.line, e2.line)
    const d = Math.max(...drawings.filter((g) => g.runs.includes(e1.run) || g.runs.includes(e2.run)).map((g) => ptToPx(g.spec.offsetPt)))
    if (!x || Math.hypot(x.x - pos(node).x, x.y - pos(node).y) > Math.max(6 * d, d + 12)) continue
    e1.run[e1.index] = x
    e2.run[e2.index] = x
  }

  // Each line is drawn from its own start (`fromPath`) to its end.
  for (const g of drawings) {
    if (!g.spec.toPath.startsWith(`${g.spec.fromPath}-`)) g.runs = g.runs.reverse().map((r) => [...r].reverse())
    // Stop short of the label by as much as a marker reaches past the line's end.
    const first = g.runs[0]
    const last = g.runs[g.runs.length - 1]
    if (first) pullBack(first, 0, 1, markerReach(g.spec.headFrom, g.sizeFrom))
    if (last) pullBack(last, last.length - 1, -1, markerReach(g.spec.headTo, g.sizeTo))
  }
  return drawings
}

/** A \path's runs with its width and marker sizes. */
function pathLook(spec: PathSpec, runs: Point[][], opts: LayoutOptions): PathDrawing {
  const widthPx = ptToPx(spec.widthPt ?? opts.branchWidthPt)
  return { spec, runs, widthPx, sizeFrom: arrowheadSize(widthPx, opts.fontSize, spec.sizeFrom), sizeTo: arrowheadSize(widthPx, opts.fontSize, spec.sizeTo) }
}

export { arrowheadSize }

/** The marks drawn centered on a line's end, smaller than an arrowhead (user's choice,
 *  2026-12-26): a circle, a square with its sides along and across the line, and a
 *  diamond with its corners on and beside the line. */
export type SmallMarker = 'circle' | 'square' | 'diamond'

export function isSmallMarker(kind: EndMarker): kind is SmallMarker {
  return kind === 'circle' || kind === 'square' || kind === 'diamond'
}

/** How far a small mark reaches from the line's end along the line (half its length
 *  there), px: a circle's diameter and a square's side are 0.7 and 0.62 of the arrowhead
 *  size `s` at that end, a diamond's diagonals 0.9, so that the three look about as big
 *  as one another. */
export function smallMarkerHalf(kind: SmallMarker, s: number): number {
  return (kind === 'circle' ? 0.7 : kind === 'square' ? 0.62 : 0.9) * s / 2
}

/** The outline of a small mark at `p`, turned along `dir` (the line's direction out
 *  through its end), as a polygon (a circle as 24 points). */
export function smallMarkerOutline(kind: SmallMarker, p: Point, dir: Point, s: number): Point[] {
  const h = smallMarkerHalf(kind, s)
  const len = Math.hypot(dir.x, dir.y) || 1
  const u = { x: dir.x / len, y: dir.y / len }
  const at = (a: number, b: number) => ({ x: p.x + u.x * a - u.y * b, y: p.y + u.y * a + u.x * b })
  if (kind === 'square') return [at(h, h), at(h, -h), at(-h, -h), at(-h, h)]
  if (kind === 'diamond') return [at(h, 0), at(0, -h), at(-h, 0), at(0, h)]
  return Array.from({ length: 24 }, (_, i) => at(h * Math.cos((i * Math.PI) / 12), h * Math.sin((i * Math.PI) / 12)))
}

/** How far past a line's end its marker reaches (see the markers in TreeCanvas: an
 *  arrowhead's or a wedge's tip is a fifth of its length past the end, a small mark is
 *  centered on it), plus 1px of air. */
export function markerReach(kind: EndMarker, s: number): number {
  if (kind === 'none') return 0
  return (isSmallMarker(kind) ? smallMarkerHalf(kind, s) : 0.2 * s) + 1
}

/** Moves the end `run[i]` back along the line towards `run[i + step]` by `by`. */
function pullBack(run: Point[], i: number, step: 1 | -1, by: number) {
  const p = run[i]
  const q = run[i + step]
  if (!q || by <= 0) return
  const len = Math.hypot(q.x - p.x, q.y - p.y)
  if (len < by && run.length > 2) {
    // A curve, in short pieces: drop the end piece and go on back along the next.
    run.splice(i, 1)
    pullBack(run, step === 1 ? i : i - 1, step, by - len)
    return
  }
  if (len <= by * 2) return
  run[i] = { x: p.x + ((q.x - p.x) * by) / len, y: p.y + ((q.y - p.y) * by) / len }
}

/** The commands drawing one run: straight lines, or for a wavy line a wave of quadratic
 *  curves along each straight stretch. A wave keeps a short straight piece at both ends
 *  so that a marker there points along the line. */
export function runCommands(run: Point[], wavy: boolean, widthPx: number): PathCommand[] {
  const commands: PathCommand[] = [{ op: 'M', to: run[0] }]
  if (!wavy) {
    for (const p of run.slice(1)) commands.push({ op: 'L', to: p })
    return commands
  }
  const amplitude = Math.max(1.5, widthPx * 1.2)
  const halfWave = Math.max(3, widthPx * 2 + 2)
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1]
    const b = run[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / (len || 1)
    const uy = (b.y - a.y) / (len || 1)
    const stub = Math.min(halfWave / 2, len / 4)
    const at = (s: number, h: number): Point => ({ x: a.x + ux * s - uy * h, y: a.y + uy * s + ux * h })
    const count = Math.max(1, Math.round((len - 2 * stub) / halfWave))
    const step = (len - 2 * stub) / count
    commands.push({ op: 'L', to: at(stub, 0) })
    for (let k = 0; k < count; k++) {
      const s0 = stub + k * step
      // A quadratic curve's middle reaches half its control point's height.
      commands.push({ op: 'Q', c: at(s0 + step / 2, (k % 2 === 0 ? 2 : -2) * amplitude), to: at(s0 + step, 0) })
    }
    commands.push({ op: 'L', to: b })
  }
  return commands
}

/** SVG path data for commands. */
export function commandsPathData(commands: PathCommand[]): string {
  return commands.map((c) => `${c.op} ${commandPoints(c).map((p) => `${p.x},${p.y}`).join(' ')}`).join(' ')
}
