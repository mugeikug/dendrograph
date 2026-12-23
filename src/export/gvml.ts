import { zipSync, strToU8 } from 'fflate'
import { commandPoints } from '../render/pathGeometry'
import type { LabelSegment } from '../core/treeModel'
import { labelPieces, type LayoutOptions } from '../core/layout'
import { renderMathToOmml } from '../core/mathRender'
import type { LabelFont } from '../core/fontStyle'
import { spPrBody, type ShapeSpec, type TreeShapes } from './ooxml'

/** Builds the "Art::GVML ClipFormat" clipboard payload: the zip package Office itself
 *  puts on the clipboard when shapes are copied, and the format Word turns back into
 *  native, ungroupable shapes on paste. Structure mirrors what Word 365 emits for a
 *  copied Dendrograph group (inspected 2026-12-10): `/clipboard/drawings/drawing1.xml`
 *  holding an `a:graphic` > `lc:lockedCanvas` with plain DrawingML shapes
 *  (`a:sp`/`a:cxnSp`, text in `a:txSp`), plus a theme part. Pasting that exact package
 *  back on its own (no RTF/HTML/images) was confirmed in real Word to yield editable,
 *  ungroupable shapes identical to the original. */

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const NS_LC = 'http://schemas.openxmlformats.org/drawingml/2006/lockedCanvas'
const NS_A14 = 'http://schemas.microsoft.com/office/drawing/2010/main'
const NS_M = 'http://schemas.openxmlformats.org/officeDocument/2006/math'
const NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** A run's font (and color, which goes before it in a:rPr): Times New Roman unless
 *  \fontstyle names others. */
function runFont(font: LabelFont | undefined): string {
  if (!font) return '<a:latin typeface="Times New Roman"/><a:ea typeface="Times New Roman"/><a:cs typeface="Times New Roman"/>'
  const fill = font.color ? `<a:solidFill><a:srgbClr val="${font.color.toUpperCase()}"/></a:solidFill>` : ''
  const latin = escapeXml(font.latin)
  return `${fill}<a:latin typeface="${latin}"/><a:ea typeface="${escapeXml(font.eastAsia)}"/><a:cs typeface="${latin}"/>`
}

/** DrawingML text runs for a label. Sizes are in hundredths of a point; sub/superscript
 *  use the same `baseline` offsets Word itself writes for them (-25000 / 30000). */
function drawingRuns(segments: LabelSegment[], opts: LayoutOptions): string {
  const font = opts.font
  const basePt = Math.round(opts.fontSize * 0.75 * 2) / 2
  const sz = (pt: number) => Math.round(pt * 100)
  const space = opts.measureText(' ', opts.fontSize, font?.css)
  return labelPieces(segments, opts)
    .pieces.map((piece) => {
      // A space: a no-break space, widened (`spc`, in hundredths of a pt), as in the Word
      // output (ooxml.ts).
      if ('gap' in piece) return `<a:r><a:rPr lang="en-US" sz="${sz(basePt)}" spc="${Math.round((piece.gap - space) * 75)}">${runFont(font)}</a:rPr><a:t>\u00A0</a:t></a:r>`
      const seg = piece.seg
      if (piece.after !== undefined && seg.script !== 'math') {
        // Narrowed after its last letter (`\!`): that letter in a run of its own.
        const letters = Array.from(seg.text)
        const head = letters.slice(0, -1).join('')
        const tail = drawingRuns([{ ...seg, text: letters[letters.length - 1] }], opts).replace('<a:rPr ', `<a:rPr spc="${Math.round(piece.after * 75)}" `)
        return (head.length > 0 ? drawingRuns([{ ...seg, text: head }], opts) : '') + tail
      }
      if (seg.script === 'math') {
        // Equations in DrawingML text live in `a14:m` (Office 2010+). The OMML from
        // mathml2omml carries WordprocessingML run properties (`w:rPr`), which have no
        // meaning inside a DrawingML text body, so they're dropped.
        const omml = renderMathToOmml(seg.text, seg.display ?? false).replace(/<w:rPr>[\s\S]*?<\/w:rPr>/g, '')
        return `<a14:m>${omml}</a14:m>`
      }
      let attrs = `lang="en-US" sz="${sz(basePt)}"`
      // Word shrinks a run with a baseline shift by itself (as it does a docx subscript),
      // so the run keeps the full size.
      if (seg.script === 'sub') attrs += ' baseline="-25000"'
      else if (seg.script === 'sup') attrs += ' baseline="30000"'
      if (seg.script === 'italic' || seg.style === 'italic') attrs += ' i="1"'
      else if (seg.script === 'bold' || seg.style === 'bold') attrs += ' b="1"'
      return `<a:r><a:rPr ${attrs}>${runFont(font)}</a:rPr><a:t>${escapeXml(seg.text)}</a:t></a:r>`
    })
    .join('')
}

function emptyTxSp(): string {
  return '<a:txSp><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></a:txBody><a:useSpRect/></a:txSp>'
}

function toDrawingMl(s: ShapeSpec, opts: LayoutOptions): string {
  const cNvPr = `<a:cNvPr id="${s.id}" name="${escapeXml(s.name)}${s.id}"/>`
  switch (s.kind) {
    case 'line':
      return `<a:cxnSp><a:nvCxnSpPr>${cNvPr}<a:cNvCxnSpPr><a:cxnSpLocks noChangeShapeType="1"/></a:cNvCxnSpPr></a:nvCxnSpPr><a:spPr>${spPrBody(s)}</a:spPr></a:cxnSp>`
    case 'triangle':
    case 'connector':
    case 'path':
    case 'area':
      return `<a:sp><a:nvSpPr>${cNvPr}<a:cNvSpPr/></a:nvSpPr><a:spPr>${spPrBody(s)}</a:spPr>${emptyTxSp()}</a:sp>`
    case 'text':
      return `<a:sp><a:nvSpPr>${cNvPr}<a:cNvSpPr txBox="1"/></a:nvSpPr><a:spPr>${spPrBody(s)}</a:spPr><a:txSp><a:txBody><a:bodyPr vertOverflow="clip" horzOverflow="clip" wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="ctr"><a:buNone/></a:pPr>${drawingRuns(s.segments, opts)}<a:endParaRPr lang="en-US" sz="${Math.round(opts.fontSize * 0.75 * 100)}"/></a:p></a:txBody><a:useSpRect/></a:txSp></a:sp>`
  }
}

/** The box actually covered by the shapes (EMU, group coordinates). */
export function shapesBounds(shapes: ShapeSpec[]): { x: number; y: number; w: number; h: number } {
  const xs: number[] = []
  const ys: number[] = []
  for (const s of shapes) {
    switch (s.kind) {
      case 'line':
        xs.push(s.x1, s.x2)
        ys.push(s.y1, s.y2)
        break
      case 'triangle':
      case 'text':
      case 'area':
        xs.push(s.x, s.x + s.w)
        ys.push(s.y, s.y + s.h)
        break
      case 'connector':
        // The same points that set the connector's own box (see `connectorSpPrBody`).
        for (const p of [...(s.shape === 'square' ? [s.from, { x: s.from.x, y: s.bend.y }, { x: s.to.x, y: s.bend.y }, s.to] : [s.from, ...s.segments.flatMap((c) => [c.c1, c.c2, c.to])]), ...s.squares.flat()]) {
          xs.push(p.x)
          ys.push(p.y)
        }
        break
      case 'path':
        for (const p of [...s.commands.flatMap(commandPoints), ...s.squares.flat()]) {
          xs.push(p.x)
          ys.push(p.y)
        }
        break
    }
  }
  if (xs.length === 0) return { x: 0, y: 0, w: 1, h: 1 }
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) }
}

/** The `drawing1.xml` part: the tree as one named group inside a locked canvas.
 *  The group's child extent must be exactly the box its shapes cover: measured in real
 *  Word (2026-12-11, PDF of a paste), Word refits the children to fill the group's
 *  `ext` on paste, so the export padding around the tree (which is empty) stretched the
 *  whole tree -- by ~14% across and ~23% down for a small tree -- while label text kept
 *  its size, which opened the gap under every label. */
export function treeShapesToGvmlDrawing(tree: TreeShapes, opts: LayoutOptions): string {
  const b = shapesBounds(tree.shapes)
  const outer = `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${b.w}" cy="${b.h}"/><a:chOff x="0" y="0"/><a:chExt cx="${b.w}" cy="${b.h}"/></a:xfrm>`
  const inner = `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${b.w}" cy="${b.h}"/><a:chOff x="${b.x}" y="${b.y}"/><a:chExt cx="${b.w}" cy="${b.h}"/></a:xfrm>`
  const shapes = tree.shapes.map((s) => toDrawingMl(s, opts)).join('')
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<a:graphic xmlns:a="${NS_A}"><a:graphicData uri="${NS_LC}">` +
    `<lc:lockedCanvas xmlns:lc="${NS_LC}" xmlns:a14="${NS_A14}" xmlns:m="${NS_M}" xmlns:w="${NS_W}">` +
    `<a:nvGrpSpPr><a:cNvPr id="0" name=""/><a:cNvGrpSpPr/></a:nvGrpSpPr><a:grpSpPr>${outer}</a:grpSpPr>` +
    `<a:grpSp><a:nvGrpSpPr><a:cNvPr id="1" name="${escapeXml(tree.groupName)}"/><a:cNvGrpSpPr/></a:nvGrpSpPr><a:grpSpPr>${inner}</a:grpSpPr>` +
    shapes +
    `</a:grpSp></lc:lockedCanvas></a:graphicData></a:graphic>`
  )
}

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/clipboard/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' +
  '<Override PartName="/clipboard/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
  '</Types>'

const DRAWING_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>' +
  '</Relationships>'

/** A minimal clipboard theme. Word's own GVML always carries one (the copied
 *  document's theme), and it is NOT an ordinary `a:theme`: the root is
 *  `a:clipboardTheme` holding just `a:themeElements` + `a:clrMap`. An `a:theme` root
 *  here made Word silently refuse the whole paste. Every required slot is filled with
 *  plain values; the tree itself only uses explicit black lines/no fill. */
function themeXml(): string {
  const solid = (v: string) => `<a:solidFill><a:srgbClr val="${v}"/></a:solidFill>`
  const ln = (w: number) => `<a:ln w="${w}"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln>`
  const font = (face: string) => `<a:latin typeface="${face}"/><a:ea typeface=""/><a:cs typeface=""/>`
  const colors = [
    ['dk1', '000000'], ['lt1', 'FFFFFF'], ['dk2', '44546A'], ['lt2', 'E7E6E6'],
    ['accent1', '4472C4'], ['accent2', 'ED7D31'], ['accent3', 'A5A5A5'], ['accent4', 'FFC000'],
    ['accent5', '5B9BD5'], ['accent6', '70AD47'], ['hlink', '0563C1'], ['folHlink', '954F72'],
  ]
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<a:clipboardTheme xmlns:a="${NS_A}"><a:themeElements>` +
    `<a:clrScheme name="Dendrograph">${colors.map(([k, v]) => `<a:${k}><a:srgbClr val="${v}"/></a:${k}>`).join('')}</a:clrScheme>` +
    `<a:fontScheme name="Dendrograph"><a:majorFont>${font('Times New Roman')}</a:majorFont><a:minorFont>${font('Times New Roman')}</a:minorFont></a:fontScheme>` +
    `<a:fmtScheme name="Dendrograph">` +
    `<a:fillStyleLst>${solid('FFFFFF').repeat(3)}</a:fillStyleLst>` +
    `<a:lnStyleLst>${ln(6350)}${ln(12700)}${ln(19050)}</a:lnStyleLst>` +
    `<a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>` +
    `<a:bgFillStyleLst>${solid('FFFFFF').repeat(3)}</a:bgFillStyleLst>` +
    `</a:fmtScheme></a:themeElements>` +
    `<a:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
    `</a:clipboardTheme>`
  )
}

const ROOT_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="clipboard/drawings/drawing1.xml"/>' +
  '</Relationships>'

/** The complete GVML zip package, ready to put on the clipboard as "Art::GVML ClipFormat". */
export function treeShapesToGvmlPackage(tree: TreeShapes, opts: LayoutOptions): Uint8Array {
  return zipSync({
    '[Content_Types].xml': strToU8(CONTENT_TYPES),
    '_rels/.rels': strToU8(ROOT_RELS),
    'clipboard/drawings/drawing1.xml': strToU8(treeShapesToGvmlDrawing(tree, opts)),
    'clipboard/drawings/_rels/drawing1.xml.rels': strToU8(DRAWING_RELS),
    'clipboard/theme/theme1.xml': strToU8(themeXml()),
  })
}
