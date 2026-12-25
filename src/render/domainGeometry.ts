import { defaultLayoutOptions, labelSides, measureLabelHeight, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { ptToPx, type DomainSpec } from '../core/lineStyle'
import { houseShape } from '../core/outline'
import { nodeGeometry, resolvePos, triangleGeometry, type Adjustments, type Point } from './geometry'

export { houseShape }

/** A `\domain` ready to draw: a box or an oval (`box` its bounding box), or a polygon. */
export type DomainDrawing =
  /** `radius`: how far a `rounded` box's corners are rounded, px. */
  | { spec: DomainSpec; kind: 'rect' | 'ellipse'; box: { x: number; y: number; w: number; h: number }; radius?: number }
  | { spec: DomainSpec; kind: 'polygon'; points: Point[] }

/** The corners of what a constituent shows -- its labels, words, triangles -- each pushed
 *  `pad` outwards. A node without a label shows only the point where its branches meet. */
function constituentPoints(top: LayoutNode, opts: LayoutOptions, adjustments: Adjustments, scaleX: number, scaleY: number, pad: number): Point[] {
  const points: Point[] = []
  const box = (x1: number, y1: number, x2: number, y2: number) =>
    points.push({ x: x1 - pad, y: y1 - pad }, { x: x2 + pad, y: y1 - pad }, { x: x2 + pad, y: y2 + pad }, { x: x1 - pad, y: y2 + pad })
  const visit = (n: LayoutNode) => {
    // A child written `=name` shows nothing (`TreeNode.shared`).
    if (n.node.shared) return
    const pos = resolvePos(n, adjustments, scaleX, scaleY)
    if (n.node.label.length > 0) {
      const g = nodeGeometry(pos.y, opts, true)
      const { left, right } = labelSides(n.node.label, opts)
      const bottom = Math.max(g.labelY + opts.fontSize * 0.25, pos.y + measureLabelHeight(n.node, opts))
      box(pos.x - left, pos.y + opts.fontSize * 0.1, pos.x + right, bottom)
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
    if (spec.shape === 'hull') {
      // The apex: where the node's branches meet, or a little above its label.
      const pos = resolvePos(top, adjustments, scaleX, scaleY)
      const pad = ptToPx(spec.paddingPt)
      const apexY = top.node.label.length > 0 ? pos.y + opts.fontSize * 0.1 - pad - opts.fontSize * 0.6 : pos.y - pad
      return [{ spec, kind: 'polygon', points: houseShape({ x: pos.x, y: apexY }, points) }]
    }
    const minX = Math.min(...points.map((q) => q.x))
    const minY = Math.min(...points.map((q) => q.y))
    const maxX = Math.max(...points.map((q) => q.x))
    const maxY = Math.max(...points.map((q) => q.y))
    if (spec.shape === 'square') return [{ spec, kind: 'rect', box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } }]
    if (spec.shape === 'rounded') {
      const box = { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
      return [{ spec, kind: 'rect', box, radius: Math.min(DOMAIN_RADIUS * opts.fontSize, box.w / 2, box.h / 2) }]
    }
    // The oval through the box's corners: √2 times the box each way.
    const w = (maxX - minX) * Math.SQRT2
    const h = (maxY - minY) * Math.SQRT2
    return [{ spec, kind: 'ellipse', box: { x: (minX + maxX - w) / 2, y: (minY + maxY - h) / 2, w, h } }]
  })
}

/** How far a `rounded` domain's corners are rounded, in font sizes. */
const DOMAIN_RADIUS = 0.5

/** The points a domain reaches, for the figure's extent. */
export function domainExtentPoints(d: DomainDrawing): Point[] {
  if (d.kind === 'polygon') return d.points
  return [
    { x: d.box.x, y: d.box.y },
    { x: d.box.x + d.box.w, y: d.box.y + d.box.h },
  ]
}
