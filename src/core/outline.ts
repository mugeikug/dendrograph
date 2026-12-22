/** The room a subtree takes up, as its left and right edge on every 1px band of height
 *  (screen coordinates, \treesize applied), so that sisters can be pushed together until
 *  what they draw -- words, branches, triangles, domains -- would come too close at some
 *  height, the way one moves them by hand (user's choice, 2026-12-22). */

export interface Point {
  x: number
  y: number
}

/** Bands above y = 0 (a domain's roof can reach over the root) are stored from here. */
const ORIGIN = 512

export class Outline {
  left: number[] = []
  right: number[] = []
  /** The first and last band taken (as stored indices), so that loops skip the rest. */
  lo = Infinity
  hi = -Infinity

  /** Takes in [x1, x2] on band `k` (an index from `bandOf`). */
  private cover(k: number, x1: number, x2: number) {
    const i = k + ORIGIN
    if (i < 0) return
    if (i < this.lo) this.lo = i
    if (i > this.hi) this.hi = i
    const l = this.left[i]
    if (l === undefined || x1 < l) this.left[i] = x1
    const r = this.right[i]
    if (r === undefined || x2 > r) this.right[i] = x2
  }

  /** The box from (x1, y1) to (x2, y2). */
  box(x1: number, y1: number, x2: number, y2: number): this {
    for (let k = Math.floor(y1); k <= Math.floor(y2 - 1e-9); k++) this.cover(k, x1, x2)
    if (y2 <= y1) this.cover(Math.floor(y1), x1, x2)
    return this
  }

  /** The line from `a` to `b`, `half` wide on each side. */
  segment(a: Point, b: Point, half = 0): this {
    const [p, q] = a.y <= b.y ? [a, b] : [b, a]
    const y1 = p.y - half
    const y2 = q.y + half
    for (let k = Math.floor(y1); k <= Math.floor(y2 - 1e-9) || k === Math.floor(y1); k++) {
      // The part of the line within this band (widened by `half` up and down).
      const lo = Math.max(k - half, p.y)
      const hi = Math.min(k + 1 + half, q.y)
      const xAt = (y: number) => (q.y === p.y ? p.x : p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y))
      const xs = lo <= hi ? [xAt(lo), xAt(hi)] : [xAt(Math.min(Math.max(k, p.y), q.y))]
      if (q.y === p.y) xs.push(q.x)
      this.cover(k, Math.min(...xs) - half, Math.max(...xs) + half)
    }
    return this
  }

  /** A convex polygon, filled. */
  polygon(points: Point[]): this {
    points.forEach((p, i) => this.segment(p, points[(i + 1) % points.length]))
    return this
  }

  /** An oval filling the box. */
  ellipse(x1: number, y1: number, x2: number, y2: number): this {
    const cx = (x1 + x2) / 2
    const cy = (y1 + y2) / 2
    const rx = (x2 - x1) / 2
    const ry = (y2 - y1) / 2
    for (let k = Math.floor(y1); k <= Math.floor(y2 - 1e-9); k++) {
      // Widest point of the oval within the band.
      const y = Math.min(Math.max(cy, k), k + 1)
      const t = ry > 0 ? 1 - ((y - cy) / ry) ** 2 : 1
      const w = rx * Math.sqrt(Math.max(0, t))
      this.cover(k, cx - w, cx + w)
    }
    return this
  }

  /** Everything `other` takes up as well, moved `dx` to the right. */
  add(other: Outline, dx = 0): this {
    for (let i = other.lo; i <= other.hi; i++) {
      const l = other.left[i]
      if (l !== undefined) this.cover(i - ORIGIN, l + dx, other.right[i] + dx)
    }
    return this
  }

  /** The leftmost and rightmost point, or null when empty. */
  extent(): { min: number; max: number } | null {
    let min = Infinity
    let max = -Infinity
    for (let i = this.lo; i <= this.hi; i++) {
      const l = this.left[i]
      if (l === undefined) continue
      min = Math.min(min, l)
      max = Math.max(max, this.right[i])
    }
    return min <= max ? { min, max } : null
  }

}

/** How far right of `left` the outline `right` must start so that the two stay `gap`
 *  apart on every band, and on the bands `vclear` above and below. -Infinity when no band
 *  of the one comes near a band of the other. */
export function separation(left: Outline, right: Outline, gap: number, vclear = 1): number {
  let need = -Infinity
  const from = Math.max(right.lo, left.lo - vclear)
  const to = Math.min(right.hi, left.hi + vclear)
  for (let i = from; i <= to; i++) {
    const l = right.left[i]
    if (l === undefined) continue
    for (let j = i - vclear; j <= i + vclear; j++) {
      const r = left.right[j]
      if (r !== undefined && r + gap - l > need) need = r + gap - l
    }
  }
  return need
}

/** A house around `points`: a roof from `apex` down to the walls of the box the points
 *  fill, each slope as high as it can go and still pass over every point on its side.
 *  Clockwise on screen, from the apex. */
export function houseShape(apex: Point, points: Point[]): Point[] {
  const minX = Math.min(apex.x, ...points.map((q) => q.x))
  const maxX = Math.max(apex.x, ...points.map((q) => q.x))
  const maxY = Math.max(apex.y, ...points.map((q) => q.y))
  // How far down a wall the slope on that side meets it: the slope from the apex to
  // (wallX, y) passes over a point between them when y is no lower than this.
  const eave = (wallX: number): number => {
    let y = maxY
    for (const q of points) {
      const t = (q.x - apex.x) / (wallX - apex.x) // 0 under the apex, 1 at the wall
      if (!(t > 0)) continue
      y = Math.min(y, apex.y + (q.y - apex.y) / t)
    }
    return Math.max(apex.y, y)
  }
  // Both eaves at one height, the higher of the two (a higher eave still passes over
  // everything), so the house stands level even when the node is off its middle.
  const y = Math.min(maxX > apex.x ? eave(maxX) : maxY, minX < apex.x ? eave(minX) : maxY)
  const corners: Point[] = [apex]
  if (maxX > apex.x) corners.push({ x: maxX, y })
  corners.push({ x: maxX, y: maxY }, { x: minX, y: maxY })
  if (minX < apex.x) corners.push({ x: minX, y })
  return corners
}
