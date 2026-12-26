import { forwardRef, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { LabelSegment } from '../core/treeModel'
import { hasPlacedParts, labelSides, measureLabelHeight, placeSegments, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { renderMathToSvg } from '../core/mathRender'
import { DEFAULT_FONT_FAMILY } from '../core/textWidth'
import type { Connector } from '../core/movement'
import { branchStyleOf } from '../core/branchStyle'
import { dashArray, ptToPx, resolveLineStyle, type EndMarker, type LineStyleSpec, type LineType, type PathLineType } from '../core/lineStyle'
import { arrowheadSize, isSmallMarker, smallMarkerHalf, commandSamples, commandsLength, commandsPathData, ellipsePerimeter, pathDrawings, perimeter, runCommands, type PathCommand } from './pathGeometry'
import { doubleLines, doubleRun, ellipseOutline, polylineData, rectOutline, singleTuck, trimPolyline } from './doubleLine'
import { domainDrawings } from './domainGeometry'
import { labelLine } from './lineLabel'
import {
  nodeGeometry,
  triangleGeometry,
  roofGeometry,
  branchStartY,
  treeBranches,
  sharedBranchDrawings,
  curveHandleOffset,
  connectorEnds,
  placeConnectors,
  arrowEndKey,
  resolvePos,
  routeCommands,
  routeLabelPoint,
  figureExtent,
  type Adjustments,
  type ArrowAdjustments,
  type NodeAdjustment,
  type PlacedConnector,
  type Point,
} from './geometry'

export type { Adjustments, NodeAdjustment, ArrowAdjustments, AspectScale } from './geometry'

/** `lengthPx` (and `closed` for an outline) fit a dash pattern to the line: see
 *  `dashPattern`. */
function strokeProps(widthPt: number, lineType: LineType, lengthPx?: number, closed = false) {
  const strokeWidth = ptToPx(widthPt)
  return {
    stroke: 'black',
    strokeWidth,
    strokeDasharray: dashArray(lineType, strokeWidth, lengthPx, closed),
    strokeLinecap: lineType === 'dotted' ? ('round' as const) : undefined,
  }
}

/** The two lines of a double line (see doubleLine.ts), in `stroke`, each `widthPx` wide. */
function DoubleStroke({ lines, closed = false, stroke, widthPx }: { lines: Point[][]; closed?: boolean; stroke: string; widthPx: number }) {
  return <path d={lines.map((l) => polylineData(l, closed)).join(' ')} fill="none" stroke={stroke} strokeWidth={widthPx} />
}

/** A closed outline through `points` in the tree's black: a double line, or a polygon
 *  stroked as `strokeProps` says. */
function Outline({ points, widthPt, lineType }: { points: Point[]; widthPt: number; lineType: LineType }) {
  if (lineType === 'double') return <DoubleStroke lines={doubleLines(points, ptToPx(widthPt), true)} closed stroke="black" widthPx={ptToPx(widthPt)} />
  return <polygon points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" {...strokeProps(widthPt, lineType, perimeter(points), true)} />
}

interface TreeCanvasProps {
  layout: LayoutResult
  options: LayoutOptions
  adjustments: Adjustments
  onAdjustNode: (path: string, adjustment: NodeAdjustment) => void
  onResetNode: (path: string) => void
  connectors: Connector[]
  lineStyles: Map<string, LineStyleSpec>
  arrowAdjustments: ArrowAdjustments
  onAdjustArrow: (id: string, adjustment: NodeAdjustment) => void
  onResetArrow: (id: string) => void
  /** Independent horizontal/vertical stretch factors (1 = 100%, unchanged). */
  scaleX?: number
  scaleY?: number
  padding?: number
}


/** A label with no math segment renders exactly as before: one `<text>` with `<tspan>`
 *  children, centered via `textAnchor="middle"`. A label containing a math segment
 *  can't use that approach (a `$...$` segment is an embedded SVG fragment, not text
 *  content a `<tspan>` can hold), so it instead lays every segment out manually with a
 *  left-to-right cursor -- widths measured the same way `layout.ts` measured them, so
 *  the whole row centers on the same total width the tree actually reserved. Math
 *  segments are top-anchored at this node's own topY (not baseline-aligned to
 *  neighboring plain text), a deliberate simplification: getting a multi-row formula's
 *  baseline to line up with a text baseline isn't worth the complexity for what's
 *  normally a label that's entirely math anyway. */
function LabelText({
  segments,
  x,
  y,
  fontSize,
  opts,
}: {
  segments: LabelSegment[]
  x: number
  y: number
  fontSize: number
  opts: LayoutOptions
}) {
  const hasMath = segments.some((s) => s.script === 'math')
  const fontFamily = opts.font?.css ?? DEFAULT_FONT_FAMILY
  const fill = opts.font?.color ? `#${opts.font.color}` : undefined
  if (!hasMath && !hasPlacedParts(segments)) {
    // Each tspan shifts the baseline with a relative `dy` that also undoes the previous
    // segment's shift (dy persists to following tspans). An absolute `y` per tspan must
    // NOT be used: SVG 1.1 makes every absolutely positioned tspan its own "text chunk",
    // and WebKit (Safari / the macOS desktop app) then applies text-anchor="middle" to
    // each chunk separately -- a subscript drifted away from its word, and a label
    // starting "[_{A} ..." piled its pieces on top of each other.
    let offset = 0
    return (
      <text x={x} y={y} textAnchor="middle" fontSize={fontSize} fontFamily={fontFamily} fill={fill}>
        {segments.map((seg, i) => {
          const isScript = seg.script === 'sub' || seg.script === 'sup'
          const target = seg.script === 'sub' ? fontSize * 0.28 : seg.script === 'sup' ? -fontSize * 0.32 : 0
          const dy = target - offset
          offset = target
          return (
            <tspan
              key={i}
              dy={dy !== 0 ? dy : undefined}
              fontSize={isScript ? fontSize * 0.68 : undefined}
              fontStyle={seg.script === 'italic' || seg.style === 'italic' ? 'italic' : undefined}
              fontWeight={seg.script === 'bold' || seg.style === 'bold' ? 'bold' : undefined}
            >
              {seg.text}
            </tspan>
          )
        })}
      </text>
    )
  }

  // Placed piece by piece: around math, spaces (`\quad`) and overhangs (`\rlap`). Without
  // math, sub- and superscripts take the room they are drawn in, as in a `<tspan>` above.
  const topY = y - fontSize
  const { lefts } = placeSegments(segments, opts, !hasMath)

  return (
    <g fill={fill} color={fill}>
      {segments.map((seg, i) => {
        const segX = x + lefts[i]
        if (seg.space) return null
        if (seg.script === 'math') {
          const math = renderMathToSvg(seg.text, seg.display ?? false, fontSize)
          // A short/inline formula (e.g. `$\mathit{v}$` mixed into an otherwise plain
          // label) needs its own baseline lined up with the surrounding text's
          // baseline (at `y`), or it visibly floats relative to neighboring plain
          // text -- `depthPx` (how far MathJax says the glyph extends below its own
          // baseline) gives us exactly that offset. A genuinely tall formula (roughly,
          // a whole label that's a multi-row matrix) instead stays top-anchored at
          // this node's topY, same as before: baseline-aligning it too would push it
          // upward past topY and risk colliding with the parent row above, which
          // layout.ts only ever reserves extra room *below* a tall label for.
          const mathY = math.heightPx <= fontSize * 1.5 ? y - (math.heightPx - math.depthPx) : topY
          return <g key={i} dangerouslySetInnerHTML={{ __html: math.svg }} transform={`translate(${segX}, ${mathY})`} />
        }
        if (seg.script === 'normal' || seg.script === 'italic' || seg.script === 'bold') {
          return (
            <text
              key={i}
              x={segX}
              y={y}
              textAnchor="start"
              fontSize={fontSize}
              fontFamily={fontFamily}
              fontStyle={seg.script === 'italic' ? 'italic' : undefined}
              fontWeight={seg.script === 'bold' ? 'bold' : undefined}
            >
              {seg.text}
            </text>
          )
        }
        const scriptY = seg.script === 'sub' ? y + fontSize * 0.28 : y - fontSize * 0.32
        return (
          <text
            key={i}
            x={segX}
            y={scriptY}
            textAnchor="start"
            fontSize={fontSize * 0.68}
            fontFamily={fontFamily}
            fontStyle={seg.style === 'italic' ? 'italic' : undefined}
            fontWeight={seg.style === 'bold' ? 'bold' : undefined}
          >
            {seg.text}
          </text>
        )
      })}
    </g>
  )
}

function DraggableNode({
  n,
  opts,
  adjustments,
  onAdjustNode,
  onResetNode,
  scaleX,
  scaleY,
}: {
  n: LayoutNode
  opts: LayoutOptions
  adjustments: Adjustments
  onAdjustNode: (path: string, adjustment: NodeAdjustment) => void
  onResetNode: (path: string) => void
  scaleX: number
  scaleY: number
}) {
  const pos = resolvePos(n, adjustments, scaleX, scaleY)
  const hasLabel = n.node.label.length > 0
  const g = nodeGeometry(pos.y, opts, hasLabel)
  const t = triangleGeometry(n, pos.y, opts, scaleY)
  const dragState = useRef<{ pointerId: number; startClientX: number; startClientY: number; startAdj: NodeAdjustment } | null>(null)

  const handlePointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    e.stopPropagation()
    const current = adjustments[n.node.path] ?? { dx: 0, dy: 0 }
    dragState.current = { pointerId: e.pointerId, startClientX: e.clientX, startClientY: e.clientY, startAdj: current }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  // Pointer movement happens in screen pixels, but adjustments are stored in the
  // canvas's own pre-scale coordinate space (the space `n.x`/`n.y` live in), so a
  // screen-pixel delta has to be divided back down by the aspect scale to land the
  // node back under the cursor.
  const handlePointerMove = (e: ReactPointerEvent<SVGGElement>) => {
    const drag = dragState.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dx = drag.startAdj.dx + (e.clientX - drag.startClientX) / scaleX
    const dy = drag.startAdj.dy + (e.clientY - drag.startClientY) / scaleY
    onAdjustNode(n.node.path, { dx, dy })
  }

  const handlePointerUp = (e: ReactPointerEvent<SVGGElement>) => {
    if (dragState.current?.pointerId === e.pointerId) dragState.current = null
  }

  const outline = branchStyleOf(n.node, 0, opts.branchWidthPt)

  // Generous invisible hit area covering the label, plus -- for a triangle -- the
  // triangle body and its yield text, each shaped to fit. Not one bounding box: a
  // triangle is often much wider than its label, and a box spanning its whole width at
  // the label row would cover (and steal clicks from) a sister such as the D in
  // [DP D [NP△ ...]] sitting beside the triangle's apex.
  const mathHeight = measureLabelHeight(n.node, opts)
  const hitTop = g.topY - 4
  const labelBottom = Math.max(g.labelY + 6, g.topY + mathHeight + 6)
  const sides = labelSides(n.node.label, opts)
  const hitWidth = Math.max((n.node.isTriangle ? 2 * Math.max(sides.left, sides.right) : n.width) + 16, 32)

  return (
    <g
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onResetNode(n.node.path)
      }}
      style={{ cursor: 'grab' }}
    >
      <rect
        x={pos.x - hitWidth / 2}
        y={hitTop}
        width={hitWidth}
        height={labelBottom - hitTop}
        fill="transparent"
      />
      {n.node.isTriangle && (
        <>
          <polygon
            points={`${pos.x},${t.apexY - 6} ${pos.x - n.width / 2 - 6},${t.baseY + 2} ${pos.x + n.width / 2 + 6},${t.baseY + 2}`}
            fill="transparent"
          />
          <rect
            x={pos.x - n.width / 2 - 6}
            y={t.baseY}
            width={n.width + 12}
            height={opts.fontSize + 6}
            fill="transparent"
          />
        </>
      )}
      {hasLabel && <LabelText segments={n.node.label} x={pos.x} y={g.labelY} fontSize={opts.fontSize} opts={opts} />}
      {n.node.isTriangle && (
        <>
          {outline.lineType !== 'none' && (
            <Outline
              points={[{ x: pos.x, y: t.apexY }, { x: pos.x - n.width / 2, y: t.baseY }, { x: pos.x + n.width / 2, y: t.baseY }]}
              widthPt={outline.widthPt}
              lineType={outline.lineType}
            />
          )}
          {n.node.triangleYield && (
            <LabelText segments={n.node.triangleYield} x={pos.x} y={t.yieldTextY} fontSize={opts.fontSize} opts={opts} />
          )}
        </>
      )}
      {n.node.roof && outline.lineType !== 'none' && (() => {
        const { apex, left, right } = roofGeometry(n, adjustments, opts, scaleX, scaleY)
        return <Outline points={[apex, left, right]} widthPt={outline.widthPt} lineType={outline.lineType} />
      })()}
    </g>
  )
}

function TreeNodeSvg({
  n,
  opts,
  adjustments,
  onAdjustNode,
  onResetNode,
  scaleX,
  scaleY,
}: {
  n: LayoutNode
  opts: LayoutOptions
  adjustments: Adjustments
  onAdjustNode: (path: string, adjustment: NodeAdjustment) => void
  onResetNode: (path: string) => void
  scaleX: number
  scaleY: number
}) {
  return (
    <g>
      {/* The root of several trees is not there either (`TreeNode.rows`). */}
      {!n.node.rows && (
        <DraggableNode
          n={n}
          opts={opts}
          adjustments={adjustments}
          onAdjustNode={onAdjustNode}
          onResetNode={onResetNode}
          scaleX={scaleX}
          scaleY={scaleY}
        />
      )}

      {/* A child written `=name` draws nothing and cannot be dragged: it is not there. */}
      {n.children.filter((child) => !child.node.shared).map((child) => (
        <TreeNodeSvg
          key={child.node.path}
          n={child}
          opts={opts}
          adjustments={adjustments}
          onAdjustNode={onAdjustNode}
          onResetNode={onResetNode}
          scaleX={scaleX}
          scaleY={scaleY}
        />
      ))}
    </g>
  )
}

interface MarkerUse {
  kind: EndMarker
  color: string
  /** The arrowhead size at that end, px (see `arrowheadSize`). */
  size: number
}

/** The id of the SVG marker drawing `kind` in `color` at `size` (see `MarkerDefs`). */
function markerId({ kind, color, size }: MarkerUse): string {
  return `dendrograph-${kind}-${color}-${Math.round(size * 100)}`
}

/** A wedge (➤) in a marker's 10 × 10 box: an arrowhead 9/10 as wide, its back cut in by
 *  9/20, so that it is not taken for one (user's choice, 2026-12-26; it was cut in by
 *  3/10, and as wide). */
const WEDGE_PATH = 'M 0 0.5 L 10 5 L 0 9.5 L 4.5 5 z'

function markerUrl(kind: EndMarker, color: string, size: number): string | undefined {
  return kind === 'none' ? undefined : `url(#${markerId({ kind, color, size })})`
}

/** The end markers the figure uses, each in each color and size it is drawn in. An
 *  arrowhead or a wedge is `size` across, in px; a circle, square or diamond is
 *  `smallMarkerHalf` × 2 along the line. */
function MarkerDefs({ markers }: { markers: MarkerUse[] }) {
  const seen = new Set<string>()
  const unique = markers.filter((m) => m.kind !== 'none' && !seen.has(markerId(m)) && seen.add(markerId(m)))
  if (unique.length === 0) return null
  return (
    <defs>
      {unique.map((m) => {
        const { kind, color } = m
        const fill = `#${color}`
        if (kind === 'arrow' || kind === 'wedge') {
          const size = m.size
          return (
            <marker key={markerId(m)} id={markerId(m)} viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth={size} markerHeight={size} orient="auto-start-reverse">
              <path d={kind === 'arrow' ? 'M 0 0 L 10 5 L 0 10 z' : WEDGE_PATH} fill={fill} />
            </marker>
          )
        }
        if (!isSmallMarker(kind)) return null
        const size = smallMarkerHalf(kind, m.size) * 2
        return (
          <marker key={markerId(m)} id={markerId(m)} viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse" markerWidth={size} markerHeight={size} orient="auto-start-reverse">
            {kind === 'circle' ? (
              <circle cx="5" cy="5" r="5" fill={fill} />
            ) : kind === 'square' ? (
              <rect x="0" y="0" width="10" height="10" fill={fill} />
            ) : (
              <path d="M 10 5 L 5 0 L 0 5 L 5 10 z" fill={fill} />
            )}
          </marker>
        )
      })}
    </defs>
  )
}

/** The `\domain` shapes (see `domainDrawings`), drawn behind everything else. */
function DomainsLayer({
  layout,
  options,
  adjustments,
  scaleX,
  scaleY,
}: {
  layout: LayoutResult
  options: LayoutOptions
  adjustments: Adjustments
  scaleX: number
  scaleY: number
}) {
  const drawings = domainDrawings(layout, options, adjustments, scaleX, scaleY)
  if (drawings.length === 0) return null
  return (
    <g>
      {drawings.map((d, i) => {
        const { fill, line } = d.spec
        const around = d.kind === 'polygon' ? perimeter(d.points) : d.kind === 'rect' ? 2 * (d.box.w + d.box.h) : ellipsePerimeter(d.box.w / 2, d.box.h / 2)
        if (line?.lineType === 'double') {
          // The fill alone, then the outline's two lines over it.
          const points = d.kind === 'polygon' ? d.points : d.kind === 'rect' ? rectOutline(d.box, d.radius) : ellipseOutline(d.box)
          return (
            <g key={i}>
              {fill && <polygon points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill={`#${fill}`} />}
              <DoubleStroke lines={doubleLines(points, ptToPx(line.widthPt), true)} closed stroke={`#${line.color}`} widthPx={ptToPx(line.widthPt)} />
            </g>
          )
        }
        const look = {
          fill: fill ? `#${fill}` : 'none',
          ...(line ? strokeProps(line.widthPt, line.lineType, around, true) : {}),
          ...(line ? { stroke: `#${line.color}` } : {}),
        }
        if (d.kind === 'polygon') return <polygon key={i} points={d.points.map((p) => `${p.x},${p.y}`).join(' ')} strokeLinejoin="round" {...look} />
        if (d.kind === 'rect') return <rect key={i} x={d.box.x} y={d.box.y} width={d.box.w} height={d.box.h} {...(d.radius && { rx: d.radius, ry: d.radius })} {...look} />
        return <ellipse key={i} cx={d.box.x + d.box.w / 2} cy={d.box.y + d.box.h / 2} rx={d.box.w / 2} ry={d.box.h / 2} {...look} />
      })}
    </g>
  )
}

/** The `\path` lines (see `pathDrawings`), drawn under the labels. */
function PathsLayer({
  layout,
  options,
  adjustments,
  scaleX,
  scaleY,
}: {
  layout: LayoutResult
  options: LayoutOptions
  adjustments: Adjustments
  scaleX: number
  scaleY: number
}) {
  const drawings = pathDrawings(layout, options, adjustments, scaleX, scaleY)
  if (drawings.length === 0) return null
  return (
    <g>
      {drawings.map(({ spec, runs, widthPx, sizeFrom, sizeTo }, i) => {
        const lined = labelLine(
          runs.map((run) => runCommands(run, spec.lineType === 'wavy', widthPx)),
          spec.label,
          options,
        )
        return (
          <g key={i}>
            {lined.runs.map((run, j) => (
              <LineRun
                key={j}
                run={run}
                look={{ color: spec.color, lineType: spec.lineType, widthPx, sizeFrom, sizeTo }}
                headFrom={j === 0 ? spec.headFrom : 'none'}
                headTo={j === lined.runs.length - 1 ? spec.headTo : 'none'}
                round
              />
            ))}
            {lined.label && <LabelText segments={lined.label.segments} x={lined.label.center.x} y={lined.label.baselineY} fontSize={options.fontSize} opts={options} />}
          </g>
        )
      })}
    </g>
  )
}

/** One run of a movement arrow or a `\path` line, with the markers at its ends. A double
 *  line is its two lines, and the markers go on an unstroked copy of the run. */
function LineRun({
  run,
  look,
  headFrom,
  headTo,
  round = false,
}: {
  run: PathCommand[]
  look: { color: string; widthPx: number; lineType: PathLineType; sizeFrom: number; sizeTo: number }
  headFrom: EndMarker
  headTo: EndMarker
  /** Round corners (a `\path` line's). */
  round?: boolean
}) {
  const { color, widthPx, lineType, sizeFrom, sizeTo } = look
  const markers = { markerStart: markerUrl(headFrom, color, sizeFrom), markerEnd: markerUrl(headTo, color, sizeTo) }
  if (lineType === 'double') {
    return (
      <>
        <DoubleStroke lines={doubleRun(run, widthPx, headFrom, headTo, sizeFrom, sizeTo)} stroke={`#${color}`} widthPx={widthPx} />
        <path d={commandsPathData(run)} fill="none" stroke="none" {...markers} />
      </>
    )
  }
  const tuckFrom = singleTuck(headFrom, sizeFrom)
  const tuckTo = singleTuck(headTo, sizeTo)
  const stroke = {
    fill: 'none',
    stroke: `#${color}`,
    strokeWidth: widthPx,
    strokeDasharray: dashArray(lineType, widthPx, commandsLength(run)),
    strokeLinecap: lineType === 'dotted' ? ('round' as const) : undefined,
    strokeLinejoin: round ? ('round' as const) : undefined,
  }
  if (tuckFrom > 0 || tuckTo > 0) {
    // The line stops inside the arrowhead (see `singleTuck`); the markers go on the whole run.
    const pts = trimPolyline(commandSamples(run, 64), tuckFrom, tuckTo)
    const length = pts.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0)
    return (
      <>
        <path d={polylineData(pts)} {...stroke} strokeDasharray={dashArray(lineType, widthPx, length)} />
        <path d={commandsPathData(run)} fill="none" stroke="none" {...markers} />
      </>
    )
  }
  return <path d={commandsPathData(run)} {...stroke} {...markers} />
}

function ConnectorPath({
  placed,
  layout,
  options,
  adjustments,
  arrowAdjustments,
  onAdjustArrow,
  onResetArrow,
  scaleX,
  scaleY,
}: {
  placed: PlacedConnector
  layout: LayoutResult
  options: LayoutOptions
  adjustments: Adjustments
  arrowAdjustments: ArrowAdjustments
  onAdjustArrow: (id: string, adjustment: NodeAdjustment) => void
  onResetArrow: (id: string) => void
  scaleX: number
  scaleY: number
}) {
  const { connector, from, to, style: resolved, route } = placed
  // One drag mechanism for all three handles: the curve's handle (or a square
  // connector's bus point) and the two ends (keyed by `arrowEndKey`). Each stores an
  // offset from its automatic position; double-clicking a handle drops that offset again.
  const dragState = useRef<{ key: string; pointerId: number; startClientX: number; startClientY: number; startAdj: NodeAdjustment } | null>(null)
  // The handles show only while the pointer is near the line (or dragging one), so that
  // they hide nothing the rest of the time.
  const [near, setNear] = useState(false)
  const [dragging, setDragging] = useState(false)

  const handleProps = (key: string, which?: 'from' | 'to') => ({
    className: 'dg-handle',
    style: { cursor: 'grab' },
    onPointerDown: (e: ReactPointerEvent<SVGElement>) => {
      e.stopPropagation()
      let current = (key === route.handleKey && route.shape === 'curve' ? curveHandleOffset(connector.id, arrowAdjustments, scaleX, scaleY) : arrowAdjustments[key]) ?? { dx: 0, dy: 0 }
      if (which && !arrowAdjustments[key] && !layout.root.node.sentence) {
        // An end moved clear of another line (see `placeConnectors`) starts its drag where it is drawn.
        const base = connectorEnds(connector, layout, adjustments, options, arrowAdjustments, scaleX, scaleY)[which]
        const drawn = which === 'from' ? from : to
        current = { dx: (drawn.x - base.x) / scaleX, dy: (drawn.y - base.y) / scaleY }
      } else if (!which && route.shape === 'square' && !arrowAdjustments[key] && placed.bendShift) {
        // So does a bus moved off an arrowhead's shaft.
        current = { dx: placed.bendShift.x, dy: placed.bendShift.y }
      }
      dragState.current = { key, pointerId: e.pointerId, startClientX: e.clientX, startClientY: e.clientY, startAdj: current }
      e.currentTarget.setPointerCapture(e.pointerId)
      setDragging(true)
    },
    onPointerMove: (e: ReactPointerEvent<SVGElement>) => {
      const drag = dragState.current
      if (!drag || drag.key !== key || drag.pointerId !== e.pointerId) return
      const dx = drag.startAdj.dx + (e.clientX - drag.startClientX) / scaleX
      const dy = drag.startAdj.dy + (e.clientY - drag.startClientY) / scaleY
      onAdjustArrow(key, { dx, dy })
    },
    onPointerUp: (e: ReactPointerEvent<SVGElement>) => {
      if (dragState.current?.pointerId === e.pointerId) {
        dragState.current = null
        setDragging(false)
      }
    },
    onDoubleClick: (e: React.MouseEvent<SVGElement>) => {
      e.stopPropagation()
      onResetArrow(key)
    },
  })
  // A "square" connector is a 3-segment コ-shaped staple: down from `from` to the bus
  // row (`bend.y`), across to `to`'s x, then up/down to `to` -- only `bend.y` (not
  // bend.x) is used, since the two corners sit at from.x/to.x, not at the handle. A
  // label written `on` the line cuts it in two.
  const commands = routeCommands(from, to, route)
  const lined = labelLine([commands], resolved.label, options, routeLabelPoint(from, to, route))
  const shown = near || dragging ? 1 : 0

  return (
    <g onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)}>
      {lined.runs.map((run, j) => (
        <LineRun
          key={j}
          run={run}
          look={resolved}
          headFrom={j === 0 ? resolved.headFrom : 'none'}
          headTo={j === lined.runs.length - 1 ? resolved.headTo : 'none'}
        />
      ))}
      {lined.label && <LabelText segments={lined.label.segments} x={lined.label.center.x} y={lined.label.baselineY} fontSize={options.fontSize} opts={options} />}
      {/* What brings the handles up: a band along the whole line, wider than the line. */}
      <path className="dg-handle" d={commandsPathData(commands)} fill="none" stroke="transparent" strokeWidth={HOVER_BAND} />
      {/* Each handle takes the pointer over a disc wider than what is drawn. A ring, not a
          disc: a label is often written right where the middle handle sits. */}
      <g {...handleProps(route.handleKey)}>
        <circle cx={route.handle.x} cy={route.handle.y} r={HANDLE_GRAB} fill="transparent" />
        <circle cx={route.handle.x} cy={route.handle.y} r={5} fill="none" stroke="#888" strokeOpacity={0.8} strokeWidth={1} opacity={shown} pointerEvents="none" />
      </g>
      {(['from', 'to'] as const).map((which) => {
        const p = which === 'from' ? from : to
        return (
          <g key={which} {...handleProps(arrowEndKey(connector.id, which), which)}>
            <circle cx={p.x} cy={p.y} r={HANDLE_GRAB} fill="transparent" />
            <rect x={p.x - 3.5} y={p.y - 3.5} width={7} height={7} fill="white" fillOpacity={0.6} stroke="#888" strokeWidth={1} opacity={shown} pointerEvents="none" />
          </g>
        )
      })}
    </g>
  )
}

/** How wide the band along a connector is that shows its handles, and how far from a
 *  handle's middle it can be grabbed (px). */
const HOVER_BAND = 14
const HANDLE_GRAB = 9

function ConnectorsLayer({
  connectors,
  layout,
  options,
  adjustments,
  lineStyles,
  arrowAdjustments,
  onAdjustArrow,
  onResetArrow,
  scaleX,
  scaleY,
}: {
  connectors: Connector[]
  layout: LayoutResult
  options: LayoutOptions
  adjustments: Adjustments
  lineStyles: Map<string, LineStyleSpec>
  arrowAdjustments: ArrowAdjustments
  onAdjustArrow: (id: string, adjustment: NodeAdjustment) => void
  onResetArrow: (id: string) => void
  scaleX: number
  scaleY: number
}) {
  const placed = useMemo(
    () => placeConnectors(connectors, layout, adjustments, options, lineStyles, arrowAdjustments, scaleX, scaleY),
    [connectors, layout, adjustments, options, lineStyles, arrowAdjustments, scaleX, scaleY],
  )
  if (placed.length === 0) return null
  return (
    <g>
      {placed.map((p) => (
        <ConnectorPath
          key={p.connector.id}
          placed={p}
          layout={layout}
          options={options}
          adjustments={adjustments}
          arrowAdjustments={arrowAdjustments}
          onAdjustArrow={onAdjustArrow}
          onResetArrow={onResetArrow}
          scaleX={scaleX}
          scaleY={scaleY}
        />
      ))}
    </g>
  )
}

/** The canvas's total rendered size (including padding and the aspect-ratio scale),
 *  and where the tree's own origin sits in it: a movement arrow may swing out past the
 *  tree on any side, and the canvas grows to hold it. */
export function canvasSize(
  layout: LayoutResult,
  connectors: Connector[],
  options: LayoutOptions,
  adjustments: Adjustments,
  lineStyles: Map<string, LineStyleSpec>,
  arrowAdjustments: ArrowAdjustments,
  scaleX: number,
  scaleY: number,
  padding = 24,
): { width: number; height: number; originX: number; originY: number } {
  const e = figureExtent(layout, connectors, options, adjustments, lineStyles, arrowAdjustments, scaleX, scaleY)
  return { width: e.maxX - e.minX + padding * 2, height: e.maxY - e.minY + padding * 2, originX: padding - e.minX, originY: padding - e.minY }
}

export const TreeCanvas = forwardRef<SVGSVGElement, TreeCanvasProps>(function TreeCanvas(
  {
    layout,
    options,
    adjustments,
    onAdjustNode,
    onResetNode,
    connectors,
    lineStyles,
    arrowAdjustments,
    onAdjustArrow,
    onResetArrow,
    scaleX = 1,
    scaleY = 1,
    padding = 24,
  },
  ref,
) {
  const { width, height, originX, originY } = canvasSize(layout, connectors, options, adjustments, lineStyles, arrowAdjustments, scaleX, scaleY, padding)

  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
      style={{ background: 'white' }}
      data-dg-font={options.font?.bundled?.family}
    >
      <MarkerDefs
        markers={[
          ...connectors.flatMap((c) => {
            const r = resolveLineStyle(c.tag, lineStyles, options.branchWidthPt, options.fontSize)
            return [
              { kind: r.headTo, color: r.color, size: r.sizeTo },
              { kind: r.headFrom, color: r.color, size: r.sizeFrom },
            ]
          }),
          ...(layout.root.node.paths ?? []).flatMap((p) => {
            const widthPx = ptToPx(p.widthPt ?? options.branchWidthPt)
            return [
              { kind: p.headTo, color: p.color, size: arrowheadSize(widthPx, options.fontSize, p.sizeTo) },
              { kind: p.headFrom, color: p.color, size: arrowheadSize(widthPx, options.fontSize, p.sizeFrom) },
            ]
          }),
        ]}
      />
      <g transform={`translate(${originX}, ${originY})`}>
        <DomainsLayer layout={layout} options={options} adjustments={adjustments} scaleX={scaleX} scaleY={scaleY} />
        {/* All branches first, so that every node can be grabbed on top of them. */}
        {treeBranches(layout, adjustments, options).map(({ from, to, widthPt, lineType }) => {
          const start = resolvePos(from, adjustments, scaleX, scaleY)
          const end = resolvePos(to, adjustments, scaleX, scaleY)
          if (lineType === 'double') {
            const top = { x: start.x, y: branchStartY(from, start.y, options) }
            return <DoubleStroke key={to.node.path} lines={doubleLines([top, end], ptToPx(widthPt), false)} stroke="black" widthPx={ptToPx(widthPt)} />
          }
          return (
            <line
              key={to.node.path}
              x1={start.x}
              y1={branchStartY(from, start.y, options)}
              x2={end.x}
              y2={end.y}
              {...strokeProps(widthPt, lineType, Math.hypot(end.x - start.x, end.y - branchStartY(from, start.y, options)))}
            />
          )
        })}
        {/* Branches to nodes written elsewhere (`=name`). */}
        {sharedBranchDrawings(layout, adjustments, options, scaleX, scaleY).map(({ slot, commands, widthPt, lineType }) =>
          lineType === 'double' ? (
            <DoubleStroke key={slot.node.path} lines={[...doubleRun(commands, ptToPx(widthPt))]} stroke="black" widthPx={ptToPx(widthPt)} />
          ) : (
            <path key={slot.node.path} d={commandsPathData(commands)} fill="none" {...strokeProps(widthPt, lineType, commandsLength(commands))} />
          ),
        )}
        <PathsLayer layout={layout} options={options} adjustments={adjustments} scaleX={scaleX} scaleY={scaleY} />
        <TreeNodeSvg
          n={layout.root}
          opts={options}
          adjustments={adjustments}
          onAdjustNode={onAdjustNode}
          onResetNode={onResetNode}
          scaleX={scaleX}
          scaleY={scaleY}
        />
        <ConnectorsLayer
          connectors={connectors}
          layout={layout}
          options={options}
          adjustments={adjustments}
          lineStyles={lineStyles}
          arrowAdjustments={arrowAdjustments}
          onAdjustArrow={onAdjustArrow}
          onResetArrow={onResetArrow}
          scaleX={scaleX}
          scaleY={scaleY}
        />
      </g>
    </svg>
  )
})
