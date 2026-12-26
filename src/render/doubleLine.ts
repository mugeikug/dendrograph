import { DOUBLE_SPAN, type EndMarker } from '../core/lineStyle'
import type { Point } from './geometry'
import { commandSamples, type PathCommand } from './pathGeometry'

/** A double line (`type=double`) is drawn as two lines, each as wide as the line, one
 *  line width apart, either side of where the single line would run. They are real lines
 *  (not one wide stroke with its middle masked out), so they look the same in SVG, in
 *  Word and wherever else the picture goes. */

/** How far each of the two lines runs from the middle, px. */
export function doubleHalfSpan(widthPx: number): number {
  return (widthPx * (DOUBLE_SPAN - 1)) / 2
}

/** `pts` without points that repeat the one before (and, for a closed outline, the
 *  first point repeated at the end). */
function distinct(pts: Point[], closed: boolean): Point[] {
  const out: Point[] = []
  for (const p of pts) {
    const q = out[out.length - 1]
    if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 1e-6) out.push(p)
  }
  if (closed && out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= 1e-6) out.pop()
  return out
}

/** The polyline `pts` moved sideways by `d` px (to the left of its direction, on
 *  screen, for a positive `d`), its corners mitred; a corner sharper than about 30°
 *  is cut off square instead of reaching out far. */
export function offsetPolyline(pts: Point[], d: number, closed: boolean): Point[] {
  const p = distinct(pts, closed)
  const n = p.length
  if (n < 2) return p
  const normal = (a: Point, b: Point) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    return { x: (b.y - a.y) / len, y: -(b.x - a.x) / len }
  }
  const out: Point[] = []
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? p[i - 1] : closed ? p[n - 1] : undefined
    const next = i < n - 1 ? p[i + 1] : closed ? p[0] : undefined
    const n1 = prev && normal(prev, p[i])
    const n2 = next && normal(p[i], next)
    if (!n1 || !n2) {
      const m = (n1 ?? n2)!
      out.push({ x: p[i].x + m.x * d, y: p[i].y + m.y * d })
      continue
    }
    const sum = { x: n1.x + n2.x, y: n1.y + n2.y }
    const len = Math.hypot(sum.x, sum.y)
    const cos = len / 2 // cos of half the turn
    if (cos < 0.26) {
      out.push({ x: p[i].x + n1.x * d, y: p[i].y + n1.y * d }, { x: p[i].x + n2.x * d, y: p[i].y + n2.y * d })
      continue
    }
    const k = d / (cos * len)
    out.push({ x: p[i].x + sum.x * k, y: p[i].y + sum.y * k })
  }
  return out
}

/** The two lines of a double line along `pts`. */
export function doubleLines(pts: Point[], widthPx: number, closed: boolean): [Point[], Point[]] {
  const h = doubleHalfSpan(widthPx)
  return [offsetPolyline(pts, h, closed), offsetPolyline(pts, -h, closed)]
}

/** SVG path data for the two lines of a double line through `points` (for
 *  dendrograph-core: a branch from its two ends, an outline from its corners, with
 *  `rectOutline` or `ellipseOutline` for a box or an oval). Stroke it `widthPx` wide. */
export function doubleLinePath(points: Point[], widthPx: number, closed = false): string {
  return doubleLines(points, widthPx, closed)
    .map((l) => polylineData(l, closed))
    .join(' ')
}

/** How far back from a line's end the two lines of a double line stop under its marker:
 *  at an arrowhead's back (a little inside it), or at the notch of a wedge, so that
 *  they do not run on beside the point. A mark centered on the end covers them. s is
 *  the arrowhead size at that end (see rrowheadSize). */
export function doubleTuck(kind: EndMarker, s: number): number {
  return kind === 'arrow' ? 0.75 * s : kind === 'wedge' ? 0.33 * s : 0
}

/** How far back from a line's end a single line may stop under an arrowhead or a wedge
 *  and still end inside it: where the head is wider than the line at any width. A thick
 *  line run on to the end stuck out beside the head's point. */
export function singleTuck(kind: EndMarker, s: number): number {
  return kind === 'arrow' ? 0.5 * s : kind === 'wedge' ? 0.25 * s : 0
}

/** `pts` with `atStart` px cut off its start and `atEnd` px off its end (a line shorter
 *  than both together is left as it is). */
export function trimPolyline(pts: Point[], atStart: number, atEnd: number): Point[] {
  const lengths = pts.slice(1).map((q, i) => Math.hypot(q.x - pts[i].x, q.y - pts[i].y))
  const total = lengths.reduce((a, b) => a + b, 0)
  if (atStart + atEnd >= total * 0.9 || (atStart <= 0 && atEnd <= 0)) return pts
  const at = (s: number): { i: number; p: Point } => {
    let i = 0
    while (i < lengths.length - 1 && s > lengths[i]) s -= lengths[i++]
    const t = lengths[i] > 0 ? Math.min(1, s / lengths[i]) : 0
    return { i, p: { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t } }
  }
  const a = at(atStart)
  const b = at(total - atEnd)
  return [a.p, ...pts.slice(a.i + 1, b.i + 1), b.p]
}

/** The two lines of a double line drawn along `commands`, stopping under the markers
 *  at its ends (sizeFrom, sizeTo: their arrowhead sizes). */
export function doubleRun(commands: PathCommand[], widthPx: number, headFrom: EndMarker = 'none', headTo: EndMarker = 'none', sizeFrom = 0, sizeTo = 0): [Point[], Point[]] {
  const pts = trimPolyline(commandSamples(commands, 24), doubleTuck(headFrom, sizeFrom), doubleTuck(headTo, sizeTo))
  return doubleLines(pts, widthPx, false)
}

/** SVG path data for a polyline. */
export function polylineData(pts: Point[], closed = false): string {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${round(p.x)},${round(p.y)}`).join(' ') + (closed ? ' Z' : '')
}

const round = (v: number) => Math.round(v * 1000) / 1000

/** A box's outline (corners rounded by `radius`), clockwise on screen from its top left. */
export function rectOutline(box: { x: number; y: number; w: number; h: number }, radius = 0): Point[] {
  const r = Math.min(radius, box.w / 2, box.h / 2)
  if (r <= 0) return [{ x: box.x, y: box.y }, { x: box.x + box.w, y: box.y }, { x: box.x + box.w, y: box.y + box.h }, { x: box.x, y: box.y + box.h }]
  const corner = (cx: number, cy: number, from: number) =>
    Array.from({ length: 7 }, (_, i) => {
      const a = from + (i * Math.PI) / 12
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
    })
  return [
    ...corner(box.x + r, box.y + r, Math.PI),
    ...corner(box.x + box.w - r, box.y + r, -Math.PI / 2),
    ...corner(box.x + box.w - r, box.y + box.h - r, 0),
    ...corner(box.x + r, box.y + box.h - r, Math.PI / 2),
  ]
}

/** The oval filling a box, as 72 points. */
export function ellipseOutline(box: { x: number; y: number; w: number; h: number }): Point[] {
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  return Array.from({ length: 72 }, (_, i) => ({ x: cx + (box.w / 2) * Math.cos((i * Math.PI) / 36), y: cy + (box.h / 2) * Math.sin((i * Math.PI) / 36) }))
}

/** An arrowhead or a wedge at the end `p` of a line pointing out along `dir`, as the
 *  SVG marker draws it (its tip a fifth of its length past the end), as a polygon: s
 *  long and as wide (a wedge 0.9 as wide, its back cut in by 0.45 of its length: see
 *  WEDGE_PATH). */
export function headOutline(kind: 'arrow' | 'wedge', p: Point, dir: Point, s: number): Point[] {
  const len = Math.hypot(dir.x, dir.y) || 1
  const u = { x: dir.x / len, y: dir.y / len }
  const at = (a: number, b: number) => ({ x: p.x + u.x * a - u.y * b, y: p.y + u.y * a + u.x * b })
  const tip = at(0.2 * s, 0)
  const left = at(-0.8 * s, s / 2)
  const right = at(-0.8 * s, -s / 2)
  if (kind === 'arrow') return [tip, left, right]
  return [tip, at(-0.8 * s, 0.45 * s), at(-0.35 * s, 0), at(-0.8 * s, -0.45 * s)]
}
