import type { LabelSegment } from '../core/treeModel'
import { measureLabelHeight, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { renderMathToOmml } from '../core/mathRender'
import type { Connector } from '../core/movement'
import { branchStyleOf, type BranchLine } from '../core/branchStyle'
import { ptToPx, resolveLineStyle, type ConnectorShape, type EndMarker, type LineStyleSpec, type LineType } from '../core/lineStyle'
import {
  nodeGeometry,
  triangleGeometry,
  treeBranches,
  resolveConnectorRoute,
  connectorObstacles,
  connectorEnds,
  resolvePos,
  figureExtent,
  curveSegments,
  type Adjustments,
  type CurveSegment,
  type ArrowAdjustments,
  type Point,
} from '../render/geometry'

const EMU_PER_PX = 9525 // 914400 EMU/inch ÷ 96 px/inch (CSS px)

export interface OoxmlExportOptions {
  padding?: number
  groupName?: string
  /** Independent horizontal/vertical stretch factors (1 = 100%, unchanged), applied to
   *  node/arrow positions only -- text boxes stay at their normal, undistorted size,
   *  only moving to follow their (stretched) node. Triangles span their row. */
  scaleX?: number
  scaleY?: number
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function runsFromSegments(segments: LabelSegment[], fontSizePx: number): string {
  const baseHalfPt = Math.round(fontSizePx * 0.75 * 2)
  const smallHalfPt = Math.round(baseHalfPt * 0.68)
  const fonts = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'
  return segments
    .map((seg) => {
      // A native Word equation object -- not a text run at all. Verified against real
      // Word insertion (including a multi-row feature matrix with an auto-growing
      // bracket) that `<m:oMath>` renders correctly as a sibling of `<w:r>` runs inside
      // a `w:txbxContent` paragraph; see the Phase 6 spike notes in the project plan.
      if (seg.script === 'math') return renderMathToOmml(seg.text, seg.display ?? false)
      let rPr: string
      if (seg.script === 'sub' || seg.script === 'sup') {
        rPr = `<w:rPr>${fonts}<w:sz w:val="${smallHalfPt}"/><w:vertAlign w:val="${seg.script === 'sub' ? 'subscript' : 'superscript'}"/></w:rPr>`
      } else if (seg.script === 'italic') {
        rPr = `<w:rPr>${fonts}<w:i/><w:sz w:val="${baseHalfPt}"/></w:rPr>`
      } else if (seg.script === 'bold') {
        rPr = `<w:rPr>${fonts}<w:b/><w:sz w:val="${baseHalfPt}"/></w:rPr>`
      } else {
        rPr = `<w:rPr>${fonts}<w:sz w:val="${baseHalfPt}"/></w:rPr>`
      }
      return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(seg.text)}</w:t></w:r>`
    })
    .join('')
}

/** A drawing-format-neutral description of one shape in the tree's group, in EMU, in
 *  the group's own coordinate space. Serialized either as WordprocessingML shapes
 *  (`wps:wsp`, for `insertOoxml`/`InsertXML` and .docx) or as plain DrawingML shapes
 *  (`a:sp`/`a:cxnSp`, for the "Art::GVML ClipFormat" clipboard package -- see gvml.ts). */
export type ShapeSpec =
  | { kind: 'line'; id: number; name: string; x1: number; y1: number; x2: number; y2: number; strokeWidthEmu: number; lineType: LineType }
  | { kind: 'triangle'; id: number; name: string; x: number; y: number; w: number; h: number; strokeWidthEmu: number; lineType: LineType }
  | { kind: 'text'; id: number; name: string; segments: LabelSegment[]; x: number; y: number; w: number; h: number }
  | {
      kind: 'connector'
      id: number
      name: string
      from: Point
      /** A square connector's bus point (only its y is used). */
      bend: Point
      /** A curve's cubic pieces (empty for a square connector). */
      segments: CurveSegment[]
      to: Point
      shape: ConnectorShape
      headFrom: EndMarker
      headTo: EndMarker
      strokeWidthEmu: number
      lineType: LineType
    }

export interface TreeShapes {
  groupName: string
  widthEmu: number
  heightEmu: number
  shapes: ShapeSpec[]
}

/** Goes right after the line's fill in `a:ln` (the schema fixes the order). */
function dashXml(lineType: LineType): string {
  return lineType === 'solid' ? '' : `<a:prstDash val="${lineType === 'dashed' ? 'dash' : 'sysDot'}"/>`
}

/** Inner `a:xfrm` + geometry + fill/line of a shape's `spPr`, shared verbatim by both
 *  the WordprocessingML (`wps:spPr`) and DrawingML (`a:spPr`) serializations. */
export function spPrBody(s: ShapeSpec): string {
  switch (s.kind) {
    case 'line': {
      const left = Math.min(s.x1, s.x2)
      const top = Math.min(s.y1, s.y2)
      const w = Math.abs(s.x2 - s.x1) || 1
      const h = Math.abs(s.y2 - s.y1) || 1
      const flip = `${s.x2 < s.x1 ? ' flipH="1"' : ''}${s.y2 < s.y1 ? ' flipV="1"' : ''}`
      return `
    <a:xfrm${flip}><a:off x="${left}" y="${top}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>
    <a:prstGeom prst="line"><a:avLst/></a:prstGeom>
    <a:ln w="${s.strokeWidthEmu}"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>${dashXml(s.lineType)}</a:ln>
  `
    }
    case 'triangle':
      return `
    <a:xfrm><a:off x="${s.x}" y="${s.y}"/><a:ext cx="${s.w}" cy="${s.h}"/></a:xfrm>
    <a:prstGeom prst="triangle"><a:avLst/></a:prstGeom>
    <a:noFill/>
    <a:ln w="${s.strokeWidthEmu}"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>${dashXml(s.lineType)}</a:ln>
  `
    case 'text':
      return `
    <a:xfrm><a:off x="${s.x}" y="${s.y}"/><a:ext cx="${s.w}" cy="${s.h}"/></a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
    <a:ln><a:noFill/></a:ln>
  `
    case 'connector':
      return connectorSpPrBody(s.from, s.bend, s.segments, s.to, s.shape, s.headFrom, s.headTo, s.strokeWidthEmu, s.lineType)
  }
}

function toWps(s: ShapeSpec, opts: LayoutOptions): string {
  switch (s.kind) {
    case 'line':
      return `<wps:wsp>
  <wps:cNvPr id="${s.id}" name="${escapeXml(s.name)}${s.id}"/>
  <wps:cNvCnPr><a:cxnSpLocks noChangeShapeType="1"/></wps:cNvCnPr>
  <wps:spPr>${spPrBody(s)}</wps:spPr>
  <wps:bodyPr/>
</wps:wsp>`
    case 'triangle':
    case 'connector':
      return `<wps:wsp>
  <wps:cNvPr id="${s.id}" name="${escapeXml(s.name)}${s.id}"/>
  <wps:cNvSpPr/>
  <wps:spPr>${spPrBody(s)}</wps:spPr>
  <wps:bodyPr/>
</wps:wsp>`
    case 'text':
      return textBoxShape(s.id, s.name, s.segments, s.x, s.y, s.w, s.h, opts)
  }
}

function textBoxShape(id: number, name: string, segments: LabelSegment[], xEmu: number, yEmu: number, wEmu: number, hEmu: number, opts: LayoutOptions): string {
  return `<wps:wsp>
  <wps:cNvPr id="${id}" name="${escapeXml(name)}${id}"/>
  <wps:cNvSpPr txBox="1"/>
  <wps:spPr>
    <a:xfrm><a:off x="${xEmu}" y="${yEmu}"/><a:ext cx="${wEmu}" cy="${hEmu}"/></a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
    <a:ln><a:noFill/></a:ln>
  </wps:spPr>
  <wps:txbx>
    <w:txbxContent>
      <w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>${runsFromSegments(segments, opts.fontSize)}</w:p>
    </w:txbxContent>
  </wps:txbx>
  <wps:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t">
    <a:noAutofit/>
  </wps:bodyPr>
</wps:wsp>`
}

/** A connector between two nodes: `curve` is a `custGeom` path of `a:cubicBezTo`
 *  pieces (`segments`, see `curveSegments`); `square` is a 3-segment
 *  コ-shaped staple (`a:lnTo` x3) -- down from `from` to `bend`'s y (the shared "bus"
 *  row), across, then up/down to `to` (only `bend.y` is used; the two actual corners
 *  sit at `from.x`/`to.x`, not at `bend.x` -- see `defaultElbowBusPoint`).
 *  `from`/`bend`/`segments`/`to` are all in EMU, already in the group's shared coordinate space
 *  (see `emuX()`/`emuY()` in `buildTreeShapes`). The path's local `w`/`h` are set equal to the
 *  shape's own EMU extent, so path coordinates can be used as EMU directly (verified
 *  against the ECMA-376 Part 3 Primer: this makes the path's local coordinate system
 *  1:1 with the shape's own, no extra scaling needed). `headFrom`/`headTo` put an
 *  arrowhead at the `from`/`to` end respectively (verified against real Word
 *  insertion, including the auto-growing-bracket delimiter fix -- see the Phase 6/7
 *  spike notes in the project plan). */
function connectorSpPrBody(
  from: Point,
  bend: Point,
  curve: CurveSegment[],
  to: Point,
  shape: ConnectorShape,
  headFrom: EndMarker,
  headTo: EndMarker,
  strokeWidthEmu: number,
  lineType: LineType,
): string {
  const corner1: Point = { x: from.x, y: bend.y }
  const corner2: Point = { x: to.x, y: bend.y }
  const segments = shape === 'square' ? [] : curve
  const allPoints = shape === 'square' ? [from, corner1, corner2, to] : [from, ...segments.flatMap((s) => [s.c1, s.c2, s.to])]
  const minX = Math.min(...allPoints.map((p) => p.x))
  const minY = Math.min(...allPoints.map((p) => p.y))
  const w = Math.max(1, Math.max(...allPoints.map((p) => p.x)) - minX)
  const h = Math.max(1, Math.max(...allPoints.map((p) => p.y)) - minY)
  const local = (p: Point) => ({ x: Math.round(p.x - minX), y: Math.round(p.y - minY) })
  const lFrom = local(from)
  const lTo = local(to)
  const pathBody =
    shape === 'square'
      ? `<a:moveTo><a:pt x="${lFrom.x}" y="${lFrom.y}"/></a:moveTo><a:lnTo><a:pt x="${local(corner1).x}" y="${local(corner1).y}"/></a:lnTo><a:lnTo><a:pt x="${local(corner2).x}" y="${local(corner2).y}"/></a:lnTo><a:lnTo><a:pt x="${lTo.x}" y="${lTo.y}"/></a:lnTo>`
      : `<a:moveTo><a:pt x="${lFrom.x}" y="${lFrom.y}"/></a:moveTo>` +
        segments.map((s) => `<a:cubicBezTo>${[s.c1, s.c2, s.to].map((p) => `<a:pt x="${local(p).x}" y="${local(p).y}"/>`).join('')}</a:cubicBezTo>`).join('')
  const headEndType = headFrom === 'arrow' ? 'triangle' : 'none'
  const tailEndType = headTo === 'arrow' ? 'triangle' : 'none'
  return `
    <a:xfrm><a:off x="${Math.round(minX)}" y="${Math.round(minY)}"/><a:ext cx="${Math.round(w)}" cy="${Math.round(h)}"/></a:xfrm>
    <a:custGeom>
      <a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/>
      <a:rect l="0" t="0" r="0" b="0"/>
      <a:pathLst>
        <a:path w="${Math.round(w)}" h="${Math.round(h)}">
          ${pathBody}
        </a:path>
      </a:pathLst>
    </a:custGeom>
    <a:noFill/>
    <a:ln w="${strokeWidthEmu}">
      <a:solidFill><a:srgbClr val="000000"/></a:solidFill>
      ${dashXml(lineType)}
      <a:headEnd type="${headEndType}"${headEndType === 'triangle' ? ' w="med" len="med"' : ''}/>
      <a:tailEnd type="${tailEndType}"${tailEndType === 'triangle' ? ' w="med" len="med"' : ''}/>
    </a:ln>
  `
}

/** The `w:document` element holding the tree as one anchored, ungroupable group --
 *  shared by the flat-OPC package (`insertOoxml`/`InsertXML`) and the .docx export. */
export function documentXml(groupName: string, widthEmu: number, heightEmu: number, shapesXml: string): string {
  return `<w:document
        mc:Ignorable="w14 wp14"
        xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
        xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
        xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing"
        xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
        xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
        xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"
        xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"
        xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"
        xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
        xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <w:body>
          <w:p>
            <w:r>
              <w:drawing>
                <wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">
                  <wp:simplePos x="0" y="0"/>
                  <wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset></wp:positionH>
                  <wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>
                  <wp:extent cx="${widthEmu}" cy="${heightEmu}"/>
                  <wp:effectExtent l="0" t="0" r="0" b="0"/>
                  <wp:wrapNone/>
                  <wp:docPr id="1" name="${escapeXml(groupName)}"/>
                  <wp:cNvGraphicFramePr/>
                  <a:graphic>
                    <a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup">
                      <wpg:wgp>
                        <wpg:cNvGrpSpPr/>
                        <wpg:grpSpPr>
                          <a:xfrm>
                            <a:off x="0" y="0"/>
                            <a:ext cx="${widthEmu}" cy="${heightEmu}"/>
                            <a:chOff x="0" y="0"/>
                            <a:chExt cx="${widthEmu}" cy="${heightEmu}"/>
                          </a:xfrm>
                        </wpg:grpSpPr>
                        ${shapesXml}
                      </wpg:wgp>
                    </a:graphicData>
                  </a:graphic>
                </wp:anchor>
              </w:drawing>
            </w:r>
          </w:p>
        </w:body>
      </w:document>`
}

function wrapPackage(groupName: string, widthEmu: number, heightEmu: number, shapesXml: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">
  <pkg:part pkg:name="/_rels/.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml" pkg:padding="512">
    <pkg:xmlData>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
      </Relationships>
    </pkg:xmlData>
  </pkg:part>
  <pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml">
    <pkg:xmlData>
      ${documentXml(groupName, widthEmu, heightEmu, shapesXml)}
    </pkg:xmlData>
  </pkg:part>
</pkg:package>`
}

export function shapesToWpsXml(tree: TreeShapes, layoutOptions: LayoutOptions): string {
  return tree.shapes.map((s) => toWps(s, layoutOptions)).join('\n')
}

/** Lays the tree out as a flat list of format-neutral shapes (see `ShapeSpec`). */
export function buildTreeShapes(
  layout: LayoutResult,
  layoutOptions: LayoutOptions,
  adjustments: Adjustments,
  connectors: Connector[] = [],
  lineStyles: Map<string, LineStyleSpec> = new Map(),
  arrowAdjustments: ArrowAdjustments = {},
  exportOptions: OoxmlExportOptions = {},
): TreeShapes {
  const padding = exportOptions.padding ?? 24
  const groupName = exportOptions.groupName ?? 'Dendrograph'
  // Baked into every node/connector position below (not a blanket group transform), so
  // branches and connectors stretch with the aspect-ratio control while text and
  // shapes keep their normal, undistorted size -- matching the SVG preview's approach.
  const scaleX = exportOptions.scaleX ?? 1
  const scaleY = exportOptions.scaleY ?? 1
  const strokeEmu = (widthPt: number) => Math.round(ptToPx(widthPt) * EMU_PER_PX)
  const branchesByPath = new Map<string, BranchLine[]>()
  for (const line of treeBranches(layout, adjustments, layoutOptions)) {
    const path = line.from.node.path
    branchesByPath.set(path, [...(branchesByPath.get(path) ?? []), line])
  }

  // Shapes are placed after the extent is known: an arrow may swing out left of or above
  // the tree, and the group then starts there.
  const origin = figureExtent(layout, connectors, layoutOptions, adjustments, lineStyles, arrowAdjustments, scaleX, scaleY)
  const emuX = (v: number) => Math.round((v + padding - origin.minX) * EMU_PER_PX) // absolute position (includes padding offset)
  const emuY = (v: number) => Math.round((v + padding - origin.minY) * EMU_PER_PX)
  const emuSize = (v: number) => Math.round(v * EMU_PER_PX) // width/height (no padding offset)
  const emuPoint = (p: { x: number; y: number }) => ({ x: emuX(p.x), y: emuY(p.y) })

  const shapes: ShapeSpec[] = []
  let nextId = 2 // id 1 is reserved for the outer wp:docPr

  function walk(n: LayoutNode) {
    const pos = resolvePos(n, adjustments, scaleX, scaleY)
    const hasLabel = n.node.label.length > 0
    const g = nodeGeometry(pos.y, layoutOptions, hasLabel)

    // Word's own line-height for the label text box renders taller than the SVG
    // preview's baseline-only model, so the edge needs a bit more clearance here
    // than `labelGap` alone provides to avoid visually touching the label text.
    // An unlabeled node has no label to clear -- its edges meet exactly at childEdgeY.
    // A tall math label (e.g. a multi-row feature matrix) needs the edge pushed down
    // further still, past the formula's own rendered height (mirrors the same fix in
    // the SVG renderer; `layout.ts` already reserves the extra row space for this).
    const mathHeight = measureLabelHeight(n.node, layoutOptions)
    const edgeStartY = hasLabel
      ? Math.max(g.childEdgeY + layoutOptions.fontSize * 0.3, mathHeight > 0 ? pos.y + mathHeight + layoutOptions.labelGap : 0)
      : g.childEdgeY

    for (const { to, widthPt, lineType } of branchesByPath.get(n.node.path) ?? []) {
      const end = resolvePos(to, adjustments, scaleX, scaleY)
      shapes.push({ kind: 'line', id: nextId++, name: 'Edge', x1: emuX(pos.x), y1: emuY(edgeStartY), x2: emuX(end.x), y2: emuY(end.y), strokeWidthEmu: strokeEmu(widthPt), lineType })
    }

    if (hasLabel) {
      // Never shorter than one normal text line: a short inline formula (`$\alpha$`,
      // `$[+N]$`) measures well under Word's own equation line height, and the
      // clip-overflow text box then hid the equation entirely. Tall formulas (matrices)
      // still get their full rendered height.
      const labelHeight = Math.max(mathHeight, layoutOptions.fontSize * 1.5)
      shapes.push({
        kind: 'text',
        id: nextId++,
        name: 'Label',
        segments: n.node.label,
        x: emuX(pos.x - n.width / 2),
        y: emuY(g.topY),
        w: emuSize(n.width),
        h: emuSize(labelHeight),
      })
    }

    if (n.node.isTriangle) {
      const { baseY } = triangleGeometry(n, pos.y, layoutOptions, scaleY)
      const { widthPt, lineType } = branchStyleOf(n.node, 0, layoutOptions.branchWidthPt)
      if (lineType !== 'none') shapes.push({
        kind: 'triangle',
        id: nextId++,
        name: 'Triangle',
        x: emuX(pos.x - n.width / 2),
        // Apex level with where the sister edges start (`edgeStartY`, which sits a
        // little below `childEdgeY` in Word for label clearance), not at the bare
        // `childEdgeY`, or the triangle pokes up above its sisters' branches.
        y: emuY(edgeStartY),
        w: emuSize(n.width),
        h: emuSize(Math.max(baseY - edgeStartY, 1)),
        strokeWidthEmu: strokeEmu(widthPt),
        lineType,
      })
      if (n.node.triangleYield) {
        shapes.push({
          kind: 'text',
          id: nextId++,
          name: 'Yield',
          segments: n.node.triangleYield,
          x: emuX(pos.x - n.width / 2),
          y: emuY(baseY),
          w: emuSize(n.width),
          h: emuSize(layoutOptions.fontSize * 1.5),
        })
      }
    }

    for (const child of n.children) walk(child)
  }

  walk(layout.root)

  const obstacles = connectors.length > 0 ? connectorObstacles(layout, adjustments, layoutOptions, scaleX, scaleY) : undefined
  for (const connector of connectors) {
    const { from, to } = connectorEnds(connector, layout, adjustments, layoutOptions, arrowAdjustments, scaleX, scaleY)
    const resolved = resolveLineStyle(connector.tag, lineStyles, layoutOptions.branchWidthPt)
    const route = resolveConnectorRoute(connector.id, resolved.shape, from, to, arrowAdjustments, obstacles, layout.height * scaleY, scaleX, scaleY)
    const segments = route.shape === 'curve' ? curveSegments(from, to, route.curve) : []
    const strokeWidthEmu = Math.round(resolved.widthPx * EMU_PER_PX)
    shapes.push({
      kind: 'connector',
      id: nextId++,
      name: 'Connector',
      from: emuPoint(from),
      bend: emuPoint(route.handle),
      segments: segments.map((g) => ({ c1: emuPoint(g.c1), c2: emuPoint(g.c2), to: emuPoint(g.to) })),
      to: emuPoint(to),
      shape: resolved.shape,
      headFrom: resolved.headFrom,
      headTo: resolved.headTo,
      strokeWidthEmu,
      lineType: resolved.lineType,
    })
  }

  const extent = figureExtent(layout, connectors, layoutOptions, adjustments, lineStyles, arrowAdjustments, scaleX, scaleY)
  const widthEmu = Math.round((extent.maxX - extent.minX + padding * 2) * EMU_PER_PX)
  const heightEmu = Math.round((extent.maxY - extent.minY + padding * 2) * EMU_PER_PX)

  return { groupName, widthEmu, heightEmu, shapes }
}

export function layoutToOoxml(
  layout: LayoutResult,
  layoutOptions: LayoutOptions,
  adjustments: Adjustments,
  connectors: Connector[] = [],
  lineStyles: Map<string, LineStyleSpec> = new Map(),
  arrowAdjustments: ArrowAdjustments = {},
  exportOptions: OoxmlExportOptions = {},
): string {
  const tree = buildTreeShapes(layout, layoutOptions, adjustments, connectors, lineStyles, arrowAdjustments, exportOptions)
  return wrapPackage(tree.groupName, tree.widthEmu, tree.heightEmu, shapesToWpsXml(tree, layoutOptions))
}
