import type { LabelSegment } from '../core/treeModel'
import { labelPieces, measureLabelHeight, type LayoutNode, type LayoutOptions, type LayoutResult } from '../core/layout'
import { renderMathToOmml } from '../core/mathRender'
import type { LabelFont } from '../core/fontStyle'
import type { Connector } from '../core/movement'
import { branchStyleOf, type BranchLine } from '../core/branchStyle'
import { dashPattern, ptToPx, type ConnectorShape, type EndMarker, type LineStyleSpec, type LineType, type PathLineType } from '../core/lineStyle'
import { commandPoints, commandsLength, ellipsePerimeter, isSmallMarker, pathDrawings, perimeter, runCommands, smallMarkerOutline, trimCommands, type PathCommand } from '../render/pathGeometry'
import { domainDrawings } from '../render/domainGeometry'
import { doubleLines, doubleRun, ellipseOutline, headOutline, rectOutline, singleTuck } from '../render/doubleLine'
import { labelLine, type PlacedLabel } from '../render/lineLabel'
import {
  nodeGeometry,
  triangleGeometry,
  roofGeometry,
  treeBranches,
  sharedBranchDrawings,
  routeCommands,
  routeLabelPoint,
  placeConnectors,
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

/** A run's font, in WordprocessingML: Times New Roman unless \fontstyle names others. */
function runFonts(font: LabelFont | undefined): string {
  if (!font) return '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'
  const latin = escapeXml(font.latin)
  return `<w:rFonts w:ascii="${latin}" w:hAnsi="${latin}" w:cs="${latin}" w:eastAsia="${escapeXml(font.eastAsia)}"/>`
}

function runsFromSegments(segments: LabelSegment[], opts: LayoutOptions): string {
  const font = opts.font
  const baseHalfPt = Math.round(opts.fontSize * 0.75 * 2)
  const fonts = runFonts(font)
  // w:color comes after w:b / w:i and before w:sz in w:rPr, and w:spacing between them.
  const color = font?.color ? `<w:color w:val="${font.color.toUpperCase()}"/>` : ''
  const space = opts.measureText(' ', opts.fontSize, font?.css)
  return labelPieces(segments, opts)
    .pieces.map((piece) => {
      // Letter spacing, in twentieths of a pt (it goes just before w:sz).
      const spacing = (px: number) => `<w:spacing w:val="${Math.round(px * 15)}"/>`
      // A space (`\quad`): a no-break space, which Word keeps at a line's ends, widened.
      if ('gap' in piece) return `<w:r><w:rPr>${fonts}${color}${spacing(piece.gap - space)}<w:sz w:val="${baseHalfPt}"/></w:rPr><w:t xml:space="preserve">\u00A0</w:t></w:r>`
      const seg = piece.seg
      if (piece.after !== undefined && seg.script !== 'math') {
        // Narrowed after its last letter (`\!`): that letter in a run of its own.
        const letters = Array.from(seg.text)
        const head = letters.slice(0, -1).join('')
        const runs = runsFromSegments([{ ...seg, text: head }], opts)
        const tail = runsFromSegments([{ ...seg, text: letters[letters.length - 1] }], opts).replace('<w:sz ', `${spacing(piece.after)}<w:sz `)
        return (head.length > 0 ? runs : '') + tail
      }
      // A native Word equation object -- not a text run at all. Verified against real
      // Word insertion (including a multi-row feature matrix with an auto-growing
      // bracket) that `<m:oMath>` renders correctly as a sibling of `<w:r>` runs inside
      // a `w:txbxContent` paragraph; see the Phase 6 spike notes in the project plan.
      if (seg.script === 'math') return renderMathToOmml(seg.text, seg.display ?? false)
      let rPr: string
      if (seg.script === 'sub' || seg.script === 'sup') {
        const style = seg.style === 'italic' ? '<w:i/>' : seg.style === 'bold' ? '<w:b/>' : ''
        // Word draws a run marked as a sub/superscript smaller by itself, so it gets
        // the full size here: a smaller size on top of that made it far too small.
        rPr = `<w:rPr>${fonts}${style}${color}<w:sz w:val="${baseHalfPt}"/><w:vertAlign w:val="${seg.script === 'sub' ? 'subscript' : 'superscript'}"/></w:rPr>`
      } else if (seg.script === 'italic') {
        rPr = `<w:rPr>${fonts}<w:i/>${color}<w:sz w:val="${baseHalfPt}"/></w:rPr>`
      } else if (seg.script === 'bold') {
        rPr = `<w:rPr>${fonts}<w:b/>${color}<w:sz w:val="${baseHalfPt}"/></w:rPr>`
      } else {
        rPr = `<w:rPr>${fonts}${color}<w:sz w:val="${baseHalfPt}"/></w:rPr>`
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
      /** 6 hex digits. */
      color: string
      /** Circle, square and diamond end marks, drawn as filled polygons (see `endMarks`). */
      squares: Point[][]
    }
  | {
      kind: 'area'
      id: number
      name: string
      /** A box or an oval in `x`..`h`, or a polygon through `points` (all EMU). */
      geom: 'rect' | 'ellipse' | 'polygon'
      /** A box's corner radius (EMU), for a rounded one. */
      radius?: number
      x: number
      y: number
      w: number
      h: number
      points: Point[]
      fill?: string
      line?: { widthEmu: number; lineType: LineType; color: string }
    }
  | {
      kind: 'path'
      id: number
      name: string
      /** In EMU. */
      commands: PathCommand[]
      headFrom: EndMarker
      headTo: EndMarker
      strokeWidthEmu: number
      lineType: PathLineType
      color: string
      squares: Point[][]
    }

export interface TreeShapes {
  groupName: string
  widthEmu: number
  heightEmu: number
  shapes: ShapeSpec[]
}

/** Goes right after the line's fill in `a:ln` (the schema fixes the order). The same
 *  pattern as the SVG, fitted to the line's length (see `dashPattern`): Word measures a
 *  custom dash in thousandths of a percent of the line's width, so any unit will do for
 *  `widthEmu` and `lengthEmu` as long as it is the same. */
function dashXml(lineType: PathLineType, widthEmu: number, lengthEmu: number, closed = false): string {
  const p = dashPattern(lineType, widthEmu, lengthEmu, closed)
  if (!p) return ''
  const pct = (v: number) => Math.max(1, Math.round((v / widthEmu) * 100000))
  // Word counts a round cap into the dash and out of the space (seen in its PDF export:
  // a dash of d is drawn d − width long, with caps), so a round dot is a dash one width
  // long, and the space between dots is the step from dot to dot less that width.
  if (lineType === 'dotted') return `<a:custDash><a:ds d="100000" sp="${pct(p.gap - widthEmu)}"/></a:custDash>`
  return `<a:custDash><a:ds d="${pct(p.dash)}" sp="${pct(p.gap)}"/></a:custDash>`
}

/** A line end in Word: an arrowhead (`triangle`) or a wedge (`stealth`, Word's ➤). A
 *  circle, square or diamond is drawn as a filled shape instead, the size of the SVG one
 *  (see `endMarks`). */
function lineEndXml(tag: 'headEnd' | 'tailEnd', kind: EndMarker): string {
  const type = kind === 'arrow' ? 'triangle' : kind === 'wedge' ? 'stealth' : 'none'
  return `<a:${tag} type="${type}"${type === 'none' ? '' : ' w="med" len="med"'}/>`
}

/** The filled marks (px) at the ends of a line whose ends point out along `fromDir` and
 *  `toDir`, `sizeFrom` and `sizeTo` its arrowhead sizes there: a polygon for each mark,
 *  arrowheads and wedges too. Word's own line ends come in three sizes only, set by the
 *  line's width, and in shapes of their own, so they are drawn as the SVG draws them
 *  (user's choice, 2026-12-26; see `arrowheadSize`). */
export function endMarks(headFrom: EndMarker, from: Point, fromDir: Point, headTo: EndMarker, to: Point, toDir: Point, sizeFrom: number, sizeTo: number): Point[][] {
  const marks: Point[][] = []
  if (isSmallMarker(headFrom)) marks.push(smallMarkerOutline(headFrom, from, fromDir, sizeFrom))
  else if (headFrom === 'arrow' || headFrom === 'wedge') marks.push(headOutline(headFrom, from, fromDir, sizeFrom))
  if (isSmallMarker(headTo)) marks.push(smallMarkerOutline(headTo, to, toDir, sizeTo))
  else if (headTo === 'arrow' || headTo === 'wedge') marks.push(headOutline(headTo, to, toDir, sizeTo))
  return marks
}

/** A `custGeom` line from path commands (EMU), with filled squares for square markers:
 *  the line path is not filled, the squares are filled and not stroked, so the shape's
 *  fill is the line's color. */
function customLineSpPr(commands: PathCommand[], squares: Point[][], headFrom: EndMarker, headTo: EndMarker, strokeWidthEmu: number, lineType: PathLineType, color: string): string {
  const all = [...commands.flatMap(commandPoints), ...squares.flat()]
  const minX = Math.min(...all.map((p) => p.x))
  const minY = Math.min(...all.map((p) => p.y))
  const w = Math.max(1, Math.round(Math.max(...all.map((p) => p.x)) - minX))
  const h = Math.max(1, Math.round(Math.max(...all.map((p) => p.y)) - minY))
  const pt = (p: Point) => `<a:pt x="${Math.round(p.x - minX)}" y="${Math.round(p.y - minY)}"/>`
  const tags = { M: 'moveTo', L: 'lnTo', Q: 'quadBezTo', C: 'cubicBezTo' }
  const line = commands.map((c) => `<a:${tags[c.op]}>${commandPoints(c).map(pt).join('')}</a:${tags[c.op]}>`).join('')
  const boxes = squares.map((q) => `<a:path w="${w}" h="${h}" stroke="0">` + `<a:moveTo>${pt(q[0])}</a:moveTo>` + q.slice(1).map((p) => `<a:lnTo>${pt(p)}</a:lnTo>`).join('') + '<a:close/></a:path>').join('')
  return `
    <a:xfrm><a:off x="${Math.round(minX)}" y="${Math.round(minY)}"/><a:ext cx="${w}" cy="${h}"/></a:xfrm>
    <a:custGeom>
      <a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/>
      <a:rect l="0" t="0" r="0" b="0"/>
      <a:pathLst>
        <a:path w="${w}" h="${h}" fill="none">${line}</a:path>${boxes}
      </a:pathLst>
    </a:custGeom>
    ${squares.length > 0 ? `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>` : '<a:noFill/>'}
    <a:ln w="${strokeWidthEmu}"${lineType === 'dotted' ? ' cap="rnd"' : ''}>
      <a:solidFill><a:srgbClr val="${color}"/></a:solidFill>
      ${dashXml(lineType, strokeWidthEmu, commandsLength(commands))}
      ${lineEndXml('headEnd', headFrom)}
      ${lineEndXml('tailEnd', headTo)}
    </a:ln>
  `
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
    <a:ln w="${s.strokeWidthEmu}"${s.lineType === 'dotted' ? ' cap="rnd"' : ''}><a:solidFill><a:srgbClr val="000000"/></a:solidFill>${dashXml(s.lineType, s.strokeWidthEmu, Math.hypot(s.x2 - s.x1, s.y2 - s.y1))}</a:ln>
  `
    }
    case 'triangle':
      return `
    <a:xfrm><a:off x="${s.x}" y="${s.y}"/><a:ext cx="${s.w}" cy="${s.h}"/></a:xfrm>
    <a:prstGeom prst="triangle"><a:avLst/></a:prstGeom>
    <a:noFill/>
    <a:ln w="${s.strokeWidthEmu}"${s.lineType === 'dotted' ? ' cap="rnd"' : ''}><a:solidFill><a:srgbClr val="000000"/></a:solidFill>${dashXml(s.lineType, s.strokeWidthEmu, s.w + 2 * Math.hypot(s.w / 2, s.h), true)}</a:ln>
  `
    case 'text':
      return `
    <a:xfrm><a:off x="${s.x}" y="${s.y}"/><a:ext cx="${s.w}" cy="${s.h}"/></a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
    <a:ln><a:noFill/></a:ln>
  `
    case 'connector':
      return connectorSpPrBody(s)
    case 'path':
      return customLineSpPr(s.commands, s.squares, s.headFrom, s.headTo, s.strokeWidthEmu, s.lineType, s.color)
    case 'area': {
      const geometry =
        s.geom === 'polygon'
          ? `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="0" b="0"/><a:pathLst><a:path w="${s.w}" h="${s.h}">` +
            s.points.map((p, i) => `<a:${i === 0 ? 'moveTo' : 'lnTo'}><a:pt x="${Math.round(p.x - s.x)}" y="${Math.round(p.y - s.y)}"/></a:${i === 0 ? 'moveTo' : 'lnTo'}>`).join('') +
            '<a:close/></a:path></a:pathLst></a:custGeom>'
          : s.geom === 'rect' && s.radius
            ? // Word's rounded box: the corner radius as a share (of 100000) of its shorter side.
              `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.round((s.radius / Math.max(1, Math.min(s.w, s.h))) * 100000)}"/></a:avLst></a:prstGeom>`
            : `<a:prstGeom prst="${s.geom}"><a:avLst/></a:prstGeom>`
      const fill = s.fill ? `<a:solidFill><a:srgbClr val="${s.fill}"/></a:solidFill>` : '<a:noFill/>'
      const around = s.geom === 'polygon' ? perimeter(s.points) : s.geom === 'rect' ? 2 * (s.w + s.h) : ellipsePerimeter(s.w / 2, s.h / 2)
      const line = s.line
        ? `<a:ln w="${s.line.widthEmu}"${s.line.lineType === 'dotted' ? ' cap="rnd"' : ''}><a:solidFill><a:srgbClr val="${s.line.color}"/></a:solidFill>${dashXml(s.line.lineType, s.line.widthEmu, around, true)}<a:round/></a:ln>`
        : '<a:ln><a:noFill/></a:ln>'
      return `
    <a:xfrm><a:off x="${s.x}" y="${s.y}"/><a:ext cx="${s.w}" cy="${s.h}"/></a:xfrm>
    ${geometry}
    ${fill}
    ${line}
  `
    }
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
    case 'path':
    case 'area':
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

/** A label's text box. Its paragraph keeps off the document's line grid (`w:snapToGrid`
 *  0): in a document with one, as Japanese Word makes them, a line with Japanese text in
 *  it was moved down onto the grid and cut off by the bottom of the box (seen in Word
 *  365, 2026-12-24). */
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
      <w:p><w:pPr><w:snapToGrid w:val="0"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${runsFromSegments(segments, opts)}</w:p>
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
function connectorSpPrBody(s: Extract<ShapeSpec, { kind: 'connector' }>): string {
  const { from, bend, to } = s
  const commands: PathCommand[] =
    s.shape === 'square'
      ? [
          { op: 'M', to: from },
          { op: 'L', to: { x: from.x, y: bend.y } },
          { op: 'L', to: { x: to.x, y: bend.y } },
          { op: 'L', to },
        ]
      : [{ op: 'M', to: from }, ...s.segments.map((g): PathCommand => ({ op: 'C', c1: g.c1, c2: g.c2, to: g.to }))]
  return customLineSpPr(commands, s.squares, s.headFrom, s.headTo, s.strokeWidthEmu, s.lineType, s.color)
}

function mapCommand(c: PathCommand, f: (p: Point) => Point): PathCommand {
  switch (c.op) {
    case 'M':
    case 'L':
      return { op: c.op, to: f(c.to) }
    case 'Q':
      return { op: 'Q', c: f(c.c), to: f(c.to) }
    case 'C':
      return { op: 'C', c1: f(c.c1), c2: f(c.c2), to: f(c.to) }
  }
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
  /** A closed polygon through `points` (px), filled or outlined in one solid line. */
  const pushPolygon = (points: Point[], name: string, look: { fill?: string; line?: { widthPx: number; color: string } }) => {
    const pts = points.map(emuPoint)
    const x = Math.min(...pts.map((p) => p.x))
    const y = Math.min(...pts.map((p) => p.y))
    shapes.push({
      kind: 'area',
      id: nextId++,
      name,
      geom: 'polygon',
      x,
      y,
      w: Math.max(1, Math.max(...pts.map((p) => p.x)) - x),
      h: Math.max(1, Math.max(...pts.map((p) => p.y)) - y),
      points: pts,
      ...(look.fill && { fill: look.fill }),
      ...(look.line && { line: { widthEmu: Math.round(look.line.widthPx * EMU_PER_PX), lineType: 'solid' as const, color: look.line.color } }),
    })
  }
  /** A double outline round `points` (px): its two lines, each a polygon of its own (see
   *  doubleLine.ts; drawn as real lines, as in the SVG). */
  const pushDoubleOutline = (points: Point[], widthPx: number, color: string, name: string) => {
    for (const line of doubleLines(points, widthPx, true)) pushPolygon(line, name, { line: { widthPx, color } })
  }
  /** The two lines of a double line (px), as one shape. */
  const pushDoubleLines = (lines: Point[][], widthPx: number, color: string, name: string, marks: Point[][] = []) => {
    shapes.push({
      kind: 'path',
      id: nextId++,
      name,
      commands: lines.flatMap((l) => l.map((p, i): PathCommand => ({ op: i === 0 ? 'M' : 'L', to: emuPoint(p) }))),
      headFrom: 'none',
      headTo: 'none',
      strokeWidthEmu: Math.round(widthPx * EMU_PER_PX),
      lineType: 'solid',
      color,
      squares: marks.map((q) => q.map(emuPoint)),
    })
  }
  let nextId = 2 // id 1 is reserved for the outer wp:docPr

  /** Where Word's branches start below a node: see the note in `walk`. */
  const wordBranchStart = (n: LayoutNode, topY: number) => {
    const g = nodeGeometry(topY, layoutOptions, n.node.label.length > 0)
    if (n.node.label.length === 0) return g.childEdgeY
    const mathHeight = measureLabelHeight(n.node, layoutOptions)
    return Math.max(g.childEdgeY + layoutOptions.fontSize * 0.3, mathHeight > 0 ? topY + mathHeight + layoutOptions.labelGap : 0)
  }

  // `\domain` shapes first, so that they sit behind the tree.
  for (const d of domainDrawings(layout, layoutOptions, adjustments, scaleX, scaleY)) {
    const line = d.spec.line
    if (line?.lineType === 'double') {
      const outline = d.kind === 'polygon' ? d.points : d.kind === 'rect' ? rectOutline(d.box, d.radius) : ellipseOutline(d.box)
      if (d.spec.fill) pushPolygon(outline, 'Domain', { fill: d.spec.fill })
      pushDoubleOutline(outline, ptToPx(line.widthPt), line.color, 'Domain')
      continue
    }
    const pts = d.kind === 'polygon' ? d.points.map(emuPoint) : []
    const box =
      d.kind === 'polygon'
        ? (() => {
            const x = Math.min(...pts.map((p) => p.x))
            const y = Math.min(...pts.map((p) => p.y))
            return { x, y, w: Math.max(1, Math.max(...pts.map((p) => p.x)) - x), h: Math.max(1, Math.max(...pts.map((p) => p.y)) - y) }
          })()
        : { x: emuX(d.box.x), y: emuY(d.box.y), w: emuSize(d.box.w), h: emuSize(d.box.h) }
    shapes.push({
      kind: 'area',
      id: nextId++,
      name: 'Domain',
      geom: d.kind,
      ...(d.kind === 'rect' && d.radius && { radius: emuSize(d.radius) }),
      ...box,
      points: pts,
      ...(d.spec.fill && { fill: d.spec.fill }),
      ...(d.spec.line && { line: { widthEmu: strokeEmu(d.spec.line.widthPt), lineType: d.spec.line.lineType, color: d.spec.line.color } }),
    })
  }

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
    const edgeStartY = wordBranchStart(n, pos.y)

    for (const { to, widthPt, lineType } of branchesByPath.get(n.node.path) ?? []) {
      const end = resolvePos(to, adjustments, scaleX, scaleY)
      if (lineType === 'double') {
        pushDoubleLines(doubleLines([{ x: pos.x, y: edgeStartY }, end], ptToPx(widthPt), false), ptToPx(widthPt), '000000', 'Edge')
        continue
      }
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
        // Moved right of the node as far as an `\rlap` at its end reaches (left for `\llap`).
        x: emuX(pos.x + labelPieces(n.node.label, layoutOptions).shift - n.width / 2),
        y: emuY(g.topY),
        w: emuSize(n.width),
        h: emuSize(labelHeight),
      })
    }

    if (n.node.isTriangle) {
      const { baseY } = triangleGeometry(n, pos.y, layoutOptions, scaleY)
      const { widthPt, lineType } = branchStyleOf(n.node, 0, layoutOptions.branchWidthPt)
      if (lineType === 'double') {
        const apex = { x: pos.x, y: edgeStartY }
        const base = Math.max(baseY, edgeStartY + 1)
        pushDoubleOutline([apex, { x: pos.x - n.width / 2, y: base }, { x: pos.x + n.width / 2, y: base }], ptToPx(widthPt), '000000', 'Triangle')
      } else if (lineType !== 'none') shapes.push({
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
          x: emuX(pos.x + labelPieces(n.node.triangleYield, layoutOptions).shift - n.width / 2),
          y: emuY(baseY),
          w: emuSize(n.width),
          h: emuSize(layoutOptions.fontSize * 1.5),
        })
      }
    }

    if (n.node.roof) {
      const { widthPt, lineType } = branchStyleOf(n.node, 0, layoutOptions.branchWidthPt)
      if (lineType !== 'none') {
        // The apex where Word's branches start (see the triangle above); the apex need
        // not be over the middle of the base, so it is a polygon, not Word's triangle.
        const { apex, left, right } = roofGeometry(n, adjustments, layoutOptions, scaleX, scaleY, edgeStartY)
        if (lineType === 'double') {
          pushDoubleOutline([apex, left, right], ptToPx(widthPt), '000000', 'Triangle')
          for (const child of n.children) walk(child)
          return
        }
        const pts = [apex, left, right].map((p) => ({ x: emuX(p.x), y: emuY(p.y) }))
        const x = Math.min(...pts.map((p) => p.x))
        const y = Math.min(...pts.map((p) => p.y))
        shapes.push({
          kind: 'area',
          id: nextId++,
          name: 'Triangle',
          geom: 'polygon',
          x,
          y,
          w: Math.max(1, Math.max(...pts.map((p) => p.x)) - x),
          h: Math.max(1, Math.max(...pts.map((p) => p.y)) - y),
          points: pts,
          line: { widthEmu: strokeEmu(widthPt), lineType, color: '000000' },
        })
      }
    }

    for (const child of n.children) walk(child)
  }

  walk(layout.root)

  // Branches to nodes written elsewhere (`=name`), from where Word's branches start.
  for (const b of sharedBranchDrawings(layout, adjustments, layoutOptions, scaleX, scaleY, wordBranchStart)) {
    const widthPx = ptToPx(b.widthPt)
    if (b.lineType === 'double') {
      pushDoubleLines(doubleRun(b.commands, widthPx), widthPx, '000000', 'Edge')
      continue
    }
    const [a, z] = [b.commands[0].to, b.commands[b.commands.length - 1].to]
    if (!b.commands.some((c) => c.op === 'C')) {
      shapes.push({ kind: 'line', id: nextId++, name: 'Edge', x1: emuX(a.x), y1: emuY(a.y), x2: emuX(z.x), y2: emuY(z.y), strokeWidthEmu: strokeEmu(b.widthPt), lineType: b.lineType })
      continue
    }
    shapes.push({
      kind: 'path',
      id: nextId++,
      name: 'Edge',
      commands: b.commands.map((c) => mapCommand(c, emuPoint)),
      headFrom: 'none',
      headTo: 'none',
      strokeWidthEmu: strokeEmu(b.widthPt),
      lineType: b.lineType,
      color: '000000',
      squares: [],
    })
  }

  // `\path` lines, alongside Word's own branches.
  /** A line cut into runs (by labels and gaps), each run its own shape: the start
   *  marker on the first, the end marker on the last. */
  const pushRuns = (runs: PathCommand[][], look: { headFrom: EndMarker; headTo: EndMarker; widthPx: number; lineType: PathLineType; color: string; sizeFrom: number; sizeTo: number }, name: string) => {
    runs.forEach((run, i) => {
      const headFrom = i === 0 ? look.headFrom : 'none'
      const headTo = i === runs.length - 1 ? look.headTo : 'none'
      const pts = run.flatMap(commandPoints)
      const n = pts.length
      const fromDir = n > 1 ? { x: pts[0].x - pts[1].x, y: pts[0].y - pts[1].y } : { x: -1, y: 0 }
      const toDir = n > 1 ? { x: pts[n - 1].x - pts[n - 2].x, y: pts[n - 1].y - pts[n - 2].y } : { x: 1, y: 0 }
      const squares = n > 1 ? endMarks(headFrom, pts[0], fromDir, headTo, pts[n - 1], toDir, look.sizeFrom, look.sizeTo) : []
      if (look.lineType === 'double') {
        pushDoubleLines(doubleRun(run, look.widthPx, headFrom, headTo, look.sizeFrom, look.sizeTo), look.widthPx, look.color, name, squares)
        return
      }
      // Under an arrowhead or a wedge the line stops inside it, as in the SVG (see
      // `singleTuck`): a thick line would stick out beside its point.
      const tuckFrom = singleTuck(headFrom, look.sizeFrom)
      const tuckTo = singleTuck(headTo, look.sizeTo)
      const drawn = trimCommands(run, tuckFrom, tuckTo)
      shapes.push({
        kind: 'path',
        id: nextId++,
        name,
        commands: drawn.map((c) => mapCommand(c, emuPoint)),
        headFrom: 'none',
        headTo: 'none',
        strokeWidthEmu: Math.round(look.widthPx * EMU_PER_PX),
        lineType: look.lineType,
        color: look.color,
        squares: squares.map((q) => q.map(emuPoint)),
      })
    })
  }
  /** A line's label, as a text box like a node's. */
  const pushLabel = (label: PlacedLabel | undefined) => {
    if (!label) return
    const slack = 4
    shapes.push({
      kind: 'text',
      id: nextId++,
      name: 'LineLabel',
      segments: label.segments,
      x: emuX(label.box.x - slack),
      y: emuY(label.baselineY - layoutOptions.fontSize),
      w: emuSize(label.box.w + slack * 2),
      h: emuSize(Math.max(label.box.h, layoutOptions.fontSize * 1.5)),
    })
  }

  // `\path` lines, alongside Word's own branches.
  for (const { spec, runs, widthPx, sizeFrom, sizeTo } of pathDrawings(layout, layoutOptions, adjustments, scaleX, scaleY, wordBranchStart)) {
    const lined = labelLine(
      runs.map((run) => runCommands(run, spec.lineType === 'wavy', widthPx)),
      spec.label,
      layoutOptions,
    )
    pushRuns(lined.runs, { ...spec, widthPx, sizeFrom, sizeTo }, 'Path')
    pushLabel(lined.label)
  }

  for (const { from, to, style: resolved, route } of placeConnectors(connectors, layout, adjustments, layoutOptions, lineStyles, arrowAdjustments, scaleX, scaleY)) {
    const lined = labelLine([routeCommands(from, to, route)], resolved.label, layoutOptions, routeLabelPoint(from, to, route))
    pushLabel(lined.label)
    const headed = [resolved.headFrom, resolved.headTo].some((k) => k === 'arrow' || k === 'wedge')
    if ((lined.label && resolved.label?.position === 'on') || route.shape === 'arc' || (route.shape === 'square' && route.rounded) || resolved.lineType === 'double' || headed) {
      // Cut by its label, or a line in a sentence, with rounded corners, double or with
      // an arrowhead or a wedge (a filled shape, the line stopping inside it): drawn as
      // the pieces it is made of.
      pushRuns(lined.runs, resolved, 'Connector')
      continue
    }
    const segments = route.shape === 'curve' ? curveSegments(from, to, route.curve) : []
    const strokeWidthEmu = Math.round(resolved.widthPx * EMU_PER_PX)
    // Which way each end points, outwards, for a filled mark.
    const fromDir = route.shape === 'curve' ? { x: from.x - segments[0].c1.x, y: from.y - segments[0].c1.y } : { x: 0, y: from.y - route.handle.y }
    const lastPiece = segments[segments.length - 1]
    const toDir = route.shape === 'curve' ? { x: to.x - lastPiece.c2.x, y: to.y - lastPiece.c2.y } : { x: 0, y: to.y - route.handle.y }
    const squares = endMarks(resolved.headFrom, from, fromDir, resolved.headTo, to, toDir, resolved.sizeFrom, resolved.sizeTo)
    shapes.push({
      kind: 'connector',
      id: nextId++,
      name: 'Connector',
      from: emuPoint(from),
      bend: emuPoint(route.handle),
      segments: segments.map((g) => ({ c1: emuPoint(g.c1), c2: emuPoint(g.c2), to: emuPoint(g.to) })),
      to: emuPoint(to),
      shape: route.shape,
      headFrom: resolved.headFrom,
      headTo: resolved.headTo,
      strokeWidthEmu,
      lineType: resolved.lineType,
      color: resolved.color,
      squares: squares.map((q) => q.map(emuPoint)),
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
