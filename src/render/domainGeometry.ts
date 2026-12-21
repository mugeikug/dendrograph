import { defaultLayoutOptions, measureLabelHeight, measureSegmentWidth, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { ptToPx, type DomainSpec } from '../core/lineStyle'
import { nodeGeometry, resolvePos, triangleGeometry, type Adjustments, type Point } from './geometry'

/** A `\domain` ready to draw: a box or an oval (`box` its bounding box), or a polygon. */
export type DomainDrawing =
  | { spec: DomainSpec; kind: 'rect' | 'ellipse'; box: { x: number; y: number; w: number; h: number } }
  | { spec: DomainSpec; kind: 'polygon'; points: Point[] }

/** The corners of what a constituent shows -- its labels, words, triangles -- each pushed
 *  `pad` outwards. A node without a label shows only the point where its branches meet. */
function constituentPoints(top: LayoutNode, opts: LayoutOptions, adjustments: Adjustments, scaleX: number, scaleY: number, pad: number): Point[] {
  const points: Point[] = []
  const box = (x1: number, y1: number, x2: number, y2: number) =>
    points.push({ x: x1 - pad, y: y1 - pad }, { x: x2 + pad, y: y1 - pad }, { x: x2 + pad, y: y2 + pad }, { x: x1 - pad, y: y2 + pad })
  const visit = (n: LayoutNode) => {
    const pos = resolvePos(n, adjustments, scaleX, scaleY)
    if (n.node.label.length > 0) {
      const g = nodeGeometry(pos.y, opts, true)
      const width = n.node.label.reduce((w, s) => w + measureSegmentWidth(s, opts), 0)
      const bottom = Math.max(g.labelY + opts.fontSize * 0.25, pos.y + measureLabelHeight(n.node, opts))
      box(pos.x - width / 2, pos.y + opts.fontSize * 0.1, pos.x + width / 2, bottom)
    } else {
      points.push({ x: pos.x, y: pos.y - pad })
    }
    if (n.node.isTriangle) {
      const t = triangleGeometry(n, pos.y, opts, scaleY)
      const bottom = n.node.triangleYield ? t.yieldTextY + opts.fontSize * 0.25 : t.baseY
      box(pos.x - n.width / 2, t.baseY, pos.x + n.width / 2, bottom)
    }
    n.children.forEach(visit)
  }
  visit(top)
  return points
}

/** The convex hull of `points`, clockwise on screen (Andrew's monotone chain). */
export function convexHull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (p.length < 3) return p
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const lower: Point[] = []
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop()
    lower.push(q)
  }
  const upper: Point[] = []
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop()
    upper.push(q)
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)]
}

/** Every `\domain` of the tree (see `TreeNode.domains`), in the order written: later
 *  ones are drawn over earlier ones, and all of them behind the tree. */
export function domainDrawings(
  layout: LayoutResult,
  options: Partial<LayoutOptions> = {},
  adjustments: Adjustments = {},
  scaleX = 1,
  scaleY = 1,
): DomainDrawing[] {
  const opts = { ...defaultLayoutOptions, ...options }
  return (layout.root.node.domains ?? []).flatMap((spec): DomainDrawing[] => {
    const top = layout.nodesByPath.get(spec.path)
    if (!top) return []
    const points = constituentPoints(top, opts, adjustments, scaleX, scaleY, ptToPx(spec.paddingPt))
    if (spec.shape === 'hull') return [{ spec, kind: 'polygon', points: convexHull(points) }]
    const minX = Math.min(...points.map((q) => q.x))
    const minY = Math.min(...points.map((q) => q.y))
    const maxX = Math.max(...points.map((q) => q.x))
    const maxY = Math.max(...points.map((q) => q.y))
    if (spec.shape === 'square') return [{ spec, kind: 'rect', box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } }]
    // The oval through the box's corners: √2 times the box each way.
    const w = (maxX - minX) * Math.SQRT2
    const h = (maxY - minY) * Math.SQRT2
    return [{ spec, kind: 'ellipse', box: { x: (minX + maxX - w) / 2, y: (minY + maxY - h) / 2, w, h } }]
  })
}

/** The points a domain reaches, for the figure's extent. */
export function domainExtentPoints(d: DomainDrawing): Point[] {
  if (d.kind === 'polygon') return d.points
  return [
    { x: d.box.x, y: d.box.y },
    { x: d.box.x + d.box.w, y: d.box.y + d.box.h },
  ]
}
