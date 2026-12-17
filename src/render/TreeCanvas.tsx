import { forwardRef, useMemo, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { LabelSegment } from '../core/treeModel'
import { measureLabelHeight, measureSegmentWidth, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { renderMathToSvg } from '../core/mathRender'
import type { Connector } from '../core/movement'
import { ptToPx, resolveLineStyle, type LineStyleSpec, type LineType } from '../core/lineStyle'
import {
  nodeGeometry,
  resolveConnectorBendPoint,
  connectorObstacles,
  connectorEnds,
  arrowEndKey,
  resolvePos,
  type Adjustments,
  type ArrowAdjustments,
  type NodeAdjustment,
} from './geometry'

export type { Adjustments, NodeAdjustment, ArrowAdjustments, AspectScale } from './geometry'

/** Solid lines need no `stroke-dasharray`; dashed/dotted patterns scale with the
 *  line's own width so a thick dashed connector doesn't look like a row of tiny
 *  ticks. Dotted uses a zero-length dash with a round line cap, the standard SVG
 *  trick for evenly-spaced round dots. */
function dashArray(lineType: LineType, widthPx: number): string | undefined {
  if (lineType === 'solid') return undefined
  if (lineType === 'dashed') return `${widthPx * 4} ${widthPx * 2.5}`
  return `0 ${widthPx * 2.5}`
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

const FONT_FAMILY = '"Times New Roman", "Yu Mincho", serif'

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
  if (!hasMath) {
    // Each tspan shifts the baseline with a relative `dy` that also undoes the previous
    // segment's shift (dy persists to following tspans). An absolute `y` per tspan must
    // NOT be used: SVG 1.1 makes every absolutely positioned tspan its own "text chunk",
    // and WebKit (Safari / the macOS desktop app) then applies text-anchor="middle" to
    // each chunk separately -- a subscript drifted away from its word, and a label
    // starting "[_{A} ..." piled its pieces on top of each other.
    let offset = 0
    return (
      <text x={x} y={y} textAnchor="middle" fontSize={fontSize} fontFamily={FONT_FAMILY}>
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
              fontStyle={seg.script === 'italic' ? 'italic' : undefined}
              fontWeight={seg.script === 'bold' ? 'bold' : undefined}
            >
              {seg.text}
            </tspan>
          )
        })}
      </text>
    )
  }

  const topY = y - fontSize
  const widths = segments.map((seg) => measureSegmentWidth(seg, opts))
  const totalWidth = widths.reduce((a, b) => a + b, 0)
  let cursorX = x - totalWidth / 2

  return (
    <g>
      {segments.map((seg, i) => {
        const segX = cursorX
        cursorX += widths[i]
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
              fontFamily={FONT_FAMILY}
              fontStyle={seg.script === 'italic' ? 'italic' : undefined}
              fontWeight={seg.script === 'bold' ? 'bold' : undefined}
            >
              {seg.text}
            </text>
          )
        }
        const scriptY = seg.script === 'sub' ? y + fontSize * 0.28 : y - fontSize * 0.32
        return (
          <text key={i} x={segX} y={scriptY} textAnchor="start" fontSize={fontSize * 0.68} fontFamily={FONT_FAMILY}>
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

  // Generous invisible hit area covering the label, plus -- for a triangle -- the
  // triangle body and its yield text, each shaped to fit. Not one bounding box: a
  // triangle is often much wider than its label, and a box spanning its whole width at
  // the label row would cover (and steal clicks from) a sister such as the D in
  // [DP D [NP△ ...]] sitting beside the triangle's apex.
  const mathHeight = measureLabelHeight(n.node, opts)
  const hitTop = g.topY - 4
  const labelBottom = Math.max(g.labelY + 6, g.topY + mathHeight + 6)
  const labelWidth = n.node.label.reduce((w, s) => w + measureSegmentWidth(s, opts), 0)
  const hitWidth = Math.max((n.node.isTriangle ? labelWidth : n.width) + 16, 32)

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
            points={`${pos.x},${g.triangleApexY - 6} ${pos.x - n.width / 2 - 6},${g.triangleBaseY + 2} ${pos.x + n.width / 2 + 6},${g.triangleBaseY + 2}`}
            fill="transparent"
          />
          <rect
            x={pos.x - n.width / 2 - 6}
            y={g.triangleBaseY}
            width={n.width + 12}
            height={opts.fontSize + 6}
            fill="transparent"
          />
        </>
      )}
      {hasLabel && <LabelText segments={n.node.label} x={pos.x} y={g.labelY} fontSize={opts.fontSize} opts={opts} />}
      {n.node.isTriangle && (
        <>
          <polygon
            points={`${pos.x},${g.triangleApexY} ${pos.x - n.width / 2},${g.triangleBaseY} ${pos.x + n.width / 2},${g.triangleBaseY}`}
            fill="none"
            stroke="black"
            strokeWidth={ptToPx(opts.branchWidthPt)}
          />
          {n.node.triangleYield && (
            <LabelText segments={n.node.triangleYield} x={pos.x} y={g.yieldTextY} fontSize={opts.fontSize} opts={opts} />
          )}
        </>
      )}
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
  const pos = resolvePos(n, adjustments, scaleX, scaleY)
  const g = nodeGeometry(pos.y, opts, n.node.label.length > 0)
  // A tall math label (e.g. a multi-row feature matrix) can reach past the label row's
  // normal childEdgeY -- start the edge below it instead, or the line would cut through
  // the formula. `layout.ts` already reserves extra room below this row for exactly
  // this case, so pushing the edge start down here never collides with the child row.
  const mathHeight = measureLabelHeight(n.node, opts)
  const edgeStartY = mathHeight > 0 ? Math.max(g.childEdgeY, pos.y + mathHeight + opts.labelGap) : g.childEdgeY

  return (
    <g>
      {n.children.map((child) => {
        const childPos = resolvePos(child, adjustments, scaleX, scaleY)
        return (
          <line
            key={child.node.path}
            x1={pos.x}
            y1={edgeStartY}
            x2={childPos.x}
            y2={nodeGeometry(childPos.y, opts).topY}
            stroke="black"
            strokeWidth={ptToPx(opts.branchWidthPt)}
          />
        )
      })}

      <DraggableNode
        n={n}
        opts={opts}
        adjustments={adjustments}
        onAdjustNode={onAdjustNode}
        onResetNode={onResetNode}
        scaleX={scaleX}
        scaleY={scaleY}
      />

      {n.children.map((child) => (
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

function ConnectorPath({
  connector,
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
  connector: Connector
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
  const { from, to } = connectorEnds(connector, layout, adjustments, options, arrowAdjustments, scaleX, scaleY)
  const resolved = resolveLineStyle(connector.tag, lineStyles, options.branchWidthPt)
  const obstacles = useMemo(
    () => connectorObstacles(layout, adjustments, options, scaleX, scaleY),
    [layout, adjustments, options, scaleX, scaleY],
  )
  const bend = resolveConnectorBendPoint(connector.id, resolved.shape, from, to, arrowAdjustments, obstacles)
  // One drag mechanism for all three handles: the bend point (keyed by the connector
  // id) and the two ends (keyed by `arrowEndKey`). Each stores an offset from its
  // automatic position; double-clicking a handle drops that offset again.
  const dragState = useRef<{ key: string; pointerId: number; startClientX: number; startClientY: number; startAdj: NodeAdjustment } | null>(null)

  const handleProps = (key: string) => ({
    className: 'dg-handle',
    style: { cursor: 'grab' },
    onPointerDown: (e: ReactPointerEvent<SVGElement>) => {
      e.stopPropagation()
      const current = arrowAdjustments[key] ?? { dx: 0, dy: 0 }
      dragState.current = { key, pointerId: e.pointerId, startClientX: e.clientX, startClientY: e.clientY, startAdj: current }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: ReactPointerEvent<SVGElement>) => {
      const drag = dragState.current
      if (!drag || drag.key !== key || drag.pointerId !== e.pointerId) return
      const dx = drag.startAdj.dx + (e.clientX - drag.startClientX) / scaleX
      const dy = drag.startAdj.dy + (e.clientY - drag.startClientY) / scaleY
      onAdjustArrow(key, { dx, dy })
    },
    onPointerUp: (e: ReactPointerEvent<SVGElement>) => {
      if (dragState.current?.pointerId === e.pointerId) dragState.current = null
    },
    onDoubleClick: (e: React.MouseEvent<SVGElement>) => {
      e.stopPropagation()
      onResetArrow(key)
    },
  })
  // A "square" connector is a 3-segment コ-shaped staple: down from `from` to the bus
  // row (`bend.y`), across to `to`'s x, then up/down to `to` -- only `bend.y` (not
  // bend.x) is used, since the two corners sit at from.x/to.x, not at the handle.
  const d =
    resolved.shape === 'square'
      ? `M ${from.x},${from.y} L ${from.x},${bend.y} L ${to.x},${bend.y} L ${to.x},${to.y}`
      : `M ${from.x},${from.y} Q ${bend.x},${bend.y} ${to.x},${to.y}`

  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke="black"
        strokeWidth={resolved.widthPx}
        strokeDasharray={dashArray(resolved.lineType, resolved.widthPx)}
        strokeLinecap={resolved.lineType === 'dotted' ? 'round' : undefined}
        markerStart={resolved.headFrom === 'arrow' ? 'url(#dendrograph-arrowhead)' : undefined}
        markerEnd={resolved.headTo === 'arrow' ? 'url(#dendrograph-arrowhead)' : undefined}
      />
      <circle cx={bend.x} cy={bend.y} r={5} fill="white" stroke="#888" strokeWidth={1} {...handleProps(connector.id)} />
      {(['from', 'to'] as const).map((which) => {
        const p = which === 'from' ? from : to
        return (
          <rect
            key={which}
            x={p.x - 3.5}
            y={p.y - 3.5}
            width={7}
            height={7}
            fill="white"
            fillOpacity={0.6}
            stroke="#888"
            strokeWidth={1}
            {...handleProps(arrowEndKey(connector.id, which))}
          />
        )
      })}
    </g>
  )
}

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
  if (connectors.length === 0) return null
  return (
    <g>
      <defs>
        <marker
          id="dendrograph-arrowhead"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="black" />
        </marker>
      </defs>
      {connectors.map((connector) => (
        <ConnectorPath
          key={connector.id}
          connector={connector}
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
      ))}
    </g>
  )
}

/** A curve's control point or a square connector's corner can sit below the tree's
 *  own bounding box (and, for a curve, by the convex-hull property of Bezier curves,
 *  the whole curve never exceeds the max y of {from, bend, to}), so the canvas needs
 *  to reserve that much extra height or the connector gets clipped. */
export function connectorsMaxY(
  connectors: Connector[],
  layout: LayoutResult,
  options: LayoutOptions,
  adjustments: Adjustments,
  lineStyles: Map<string, LineStyleSpec>,
  arrowAdjustments: ArrowAdjustments,
  scaleX = 1,
  scaleY = 1,
): number {
  let maxY = 0
  const obstacles = connectors.length > 0 ? connectorObstacles(layout, adjustments, options, scaleX, scaleY) : undefined
  for (const connector of connectors) {
    const { from, to } = connectorEnds(connector, layout, adjustments, options, arrowAdjustments, scaleX, scaleY)
    const shape = resolveLineStyle(connector.tag, lineStyles, options.branchWidthPt).shape
    const bend = resolveConnectorBendPoint(connector.id, shape, from, to, arrowAdjustments, obstacles)
    maxY = Math.max(maxY, from.y, to.y, bend.y)
  }
  return maxY
}

/** The canvas's total rendered size (including padding and the aspect-ratio scale),
 *  shared with callers that need to size a container around the `<svg>` (e.g. the
 *  zoom/pan viewport) without duplicating this math. */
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
): { width: number; height: number } {
  const height = Math.max(
    layout.height * scaleY,
    connectorsMaxY(connectors, layout, options, adjustments, lineStyles, arrowAdjustments, scaleX, scaleY),
  )
  return { width: layout.width * scaleX + padding * 2, height: height + padding * 2 }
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
  const { width, height } = canvasSize(layout, connectors, options, adjustments, lineStyles, arrowAdjustments, scaleX, scaleY, padding)

  return (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
      style={{ background: 'white' }}
    >
      <g transform={`translate(${padding}, ${padding})`}>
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
