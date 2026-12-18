import { describe, expect, it } from 'vitest'
import { unzipSync, strFromU8 } from 'fflate'
import { parseTree } from '../core/parser'
import { defaultLayoutOptions, layoutTree } from '../core/layout'
import { approximateMeasureText } from '../core/textWidth'
import { renderMathToSvg } from '../core/mathRender'
import { buildTreeShapes } from './ooxml'
import { shapesBounds, treeShapesToGvmlDrawing, treeShapesToGvmlPackage } from './gvml'
import { treeShapesToDocx } from './docx'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText, measureMath: renderMathToSvg }

function shapesFor(input: string) {
  return buildTreeShapes(layoutTree(parseTree(input), opts), opts, {})
}

describe('GVML clipboard package', () => {
  it('zips the drawing part at the path Word itself uses', () => {
    const files = unzipSync(treeShapesToGvmlPackage(shapesFor('[VP saw him]'), opts))
    expect(Object.keys(files).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'clipboard/drawings/_rels/drawing1.xml.rels',
      'clipboard/drawings/drawing1.xml',
      'clipboard/theme/theme1.xml',
    ])
    expect(strFromU8(files['_rels/.rels'])).toContain('Target="clipboard/drawings/drawing1.xml"')
    expect(strFromU8(files['clipboard/drawings/_rels/drawing1.xml.rels'])).toContain('Target="../theme/theme1.xml"')
    // Must be the clipboard-specific root, as in Word's own GVML: an ordinary
    // <a:theme> root made Word silently refuse the paste.
    const theme = strFromU8(files['clipboard/theme/theme1.xml'])
    expect(theme).toContain('<a:clipboardTheme')
    expect(theme).toContain('<a:clrMap ')
    expect(theme).not.toContain('<a:theme ')
  })

  it('wraps a named group in a locked canvas, with lines as cxnSp and labels as text sp', () => {
    const xml = treeShapesToGvmlDrawing(shapesFor('[VP saw him]'), opts)
    expect(xml).toContain('<lc:lockedCanvas')
    expect(xml).toContain('<a:cNvPr id="1" name="Dendrograph"/>')
    expect(xml.match(/<a:cxnSp>/g)?.length).toBe(2)
    expect(xml.match(/<a:cNvSpPr txBox="1"\/>/g)?.length).toBe(3)
    expect(xml).not.toContain('wps:')
    expect(xml).not.toContain('w:txbxContent')
  })

  it('writes sub/superscript with the baseline offsets Word uses', () => {
    const xml = treeShapesToGvmlDrawing(shapesFor('[NP a_{1} dog^{*}]'), opts)
    expect(xml).toContain('baseline="-25000"')
    expect(xml).toContain('baseline="30000"')
  })

  it('sizes the group to exactly the box its shapes cover (Word refits children to the group on paste)', () => {
    const tree = shapesFor('[S [NP! the old man] [VP saw]]')
    const b = shapesBounds(tree.shapes)
    // The export padding is not part of the shapes' box.
    expect(b.w).toBeLessThan(tree.widthEmu)
    expect(b.h).toBeLessThan(tree.heightEmu)
    const xml = treeShapesToGvmlDrawing(tree, opts)
    expect(xml).toContain(`<a:chOff x="${b.x}" y="${b.y}"/><a:chExt cx="${b.w}" cy="${b.h}"/>`)
    expect(xml.match(new RegExp(`<a:ext cx="${b.w}" cy="${b.h}"/>`, 'g'))?.length).toBe(2)
  })

  it('leaves line spacing to Word (an exact spacing measured worse than the grid default)', () => {
    expect(treeShapesToGvmlDrawing(shapesFor('[VP saw him]'), opts)).not.toContain('a:lnSpc')
  })

  it('escapes label text', () => {
    const xml = treeShapesToGvmlDrawing(shapesFor('[{A&B} {x<y}]'), opts)
    expect(xml).toContain('A&amp;B')
    expect(xml).toContain('x&lt;y')
  })

  it('embeds math labels as a14:m equations without WordprocessingML run properties', () => {
    const xml = treeShapesToGvmlDrawing(shapesFor('[$\\alpha$ b]'), opts)
    expect(xml).toContain('<a14:m><m:oMath')
    expect(xml).not.toContain('<w:rPr>')
  })
})

describe('.docx export', () => {
  it('produces a minimal package whose document holds the anchored group', () => {
    const files = unzipSync(treeShapesToDocx(shapesFor('[VP saw him]'), opts))
    expect(Object.keys(files).sort()).toEqual(['[Content_Types].xml', '_rels/.rels', 'word/document.xml'])
    const doc = strFromU8(files['word/document.xml'])
    expect(doc.startsWith('<?xml')).toBe(true)
    expect(doc).toContain('<wp:anchor')
    expect(doc).toContain('<wpg:wgp>')
    expect(doc.match(/<wps:wsp>/g)?.length).toBe(5)
  })
})
