import { describe, expect, it } from 'vitest'
import { parseDocument } from './parser'
import { ParseError } from './parseError'
import { defaultLayoutOptions, layoutTree } from './layout'
import { approximateMeasureText } from './textWidth'
import { applyFontStyle, bundledFont, labelFont } from './fontStyle'
import { buildTreeShapes, layoutToOoxml } from '../export/ooxml'
import { treeShapesToGvmlDrawing } from '../export/gvml'

const base = { ...defaultLayoutOptions, measureText: approximateMeasureText }

describe('\\fontstyle', () => {
  it('reads a face, a size and a color, in any order', () => {
    expect(parseDocument('[S a b] \\fontstyle["STIX Two Text", 10pt, gray]').fontStyle).toEqual({ face: 'STIX Two Text', sizePt: 10, color: '808080' })
    expect(parseDocument('[S a b] \\fontstyle[#333, 11pt, sans]').fontStyle).toEqual({ face: 'sans', sizePt: 11, color: '333333' })
  })

  it('takes a second name as the Japanese face, or one named cjkface=', () => {
    expect(parseDocument('[S a b] \\fontstyle["Charis SIL", "IPAexMincho"]').fontStyle).toEqual({ face: 'Charis SIL', cjkFace: 'IPAexMincho' })
    expect(parseDocument('[S a b] \\fontstyle[cjkface=sans]').fontStyle).toEqual({ cjkFace: 'sans' })
  })

  it('reads a name with a comma or a bracket in it, inside the quotes', () => {
    expect(parseDocument('[S a b] \\fontstyle["A, B [x]"]').fontStyle).toEqual({ face: 'A, B [x]' })
  })

  it('is empty when not written, and later ones win part by part', () => {
    expect(parseDocument('[S a b]').fontStyle).toEqual({})
    expect(parseDocument('[S a b] \\fontstyle[10pt, red] \\fontstyle[9pt]').fontStyle).toEqual({ sizePt: 9, color: 'ff0000' })
  })

  it('goes along with the other directives', () => {
    const doc = parseDocument('[S [NP a]@1 b] \\treesize[80%] \\fontstyle[sans] \\branchstyle[2pt]{1}')
    expect(doc.fontStyle).toEqual({ face: 'sans' })
    expect(doc.treeSize).toEqual({ height: 0.8 })
  })

  it('refuses a name without quotes, and a missing "]"', () => {
    expect(() => parseDocument('[S a b] \\fontstyle[Times]')).toThrow(ParseError)
    expect(() => parseDocument('[S a b] \\fontstyle["Times"')).toThrow(/\]/)
  })
})

describe('labelFont', () => {
  it('is Times New Roman with Yu Mincho by default', () => {
    const f = labelFont()
    expect(f.latin).toBe('Times New Roman')
    expect(f.eastAsia).toBe('Yu Mincho')
    expect(f.css).toMatch(/^"Times New Roman", "Yu Mincho"/)
    expect(f.color).toBeUndefined()
  })

  it('puts a named face first, then the default Latin and Japanese faces to fall back on', () => {
    const f = labelFont({ face: 'STIX Two Text', color: '333333' })
    expect(f.css).toMatch(/^"STIX Two Text", "Times New Roman", "Yu Mincho"/)
    expect(f.css.endsWith('serif')).toBe(true)
    expect(f.latin).toBe('STIX Two Text')
    expect(f.color).toBe('333333')
    expect(f.bundled?.dir).toBe('stix-two-text')
  })

  it('knows a bundled font whatever its case and spacing, and writes its own name', () => {
    expect(bundledFont('charis sil')?.family).toBe('Charis SIL')
    expect(labelFont({ face: 'texgyretermes' }).latin).toBe('TeX Gyre Termes')
    const noto = labelFont({ face: 'Noto Sans' })
    expect(noto.css).toMatch(/^"Noto Sans", Arial, .*"Yu Gothic".*sans-serif$/)
    expect(noto.eastAsia).toBe('Yu Gothic')
  })

  it('takes sans for both faces, and a Japanese face of its own', () => {
    const f = labelFont({ face: 'sans' })
    expect([f.latin, f.eastAsia]).toEqual(['Arial', 'Yu Gothic'])
    const g = labelFont({ face: 'Libertinus Serif', cjkFace: 'IPAexMincho' })
    expect(g.eastAsia).toBe('IPAexMincho')
    expect(g.css).toMatch(/^"Libertinus Serif", "Times New Roman", "IPAexMincho", serif$/)
  })

  it('leaves black out', () => {
    expect(labelFont({ color: '000000' }).color).toBeUndefined()
  })
})

describe('applyFontStyle', () => {
  it('leaves the sizes alone at 12pt', () => {
    const o = applyFontStyle(base, { face: 'serif' })
    expect([o.fontSize, o.rowHeight, o.siblingGap]).toEqual([base.fontSize, base.rowHeight, base.siblingGap])
    expect(o.font?.latin).toBe('Times New Roman')
  })

  it('scales the tree with the text, but not the lines', () => {
    const o = applyFontStyle({ ...base, branchWidthPt: 1.5 }, { sizePt: 9 })
    expect(o.fontSize).toBeCloseTo(12)
    expect(o.rowHeight).toBeCloseTo(base.rowHeight * 0.75)
    expect(o.labelGap).toBeCloseTo(base.labelGap * 0.75)
    expect(o.branchWidthPt).toBe(1.5)
    const { tree } = parseDocument('[S [NP the dog] [VP barks]]')
    const big = layoutTree(tree, base)
    const small = layoutTree(tree, o)
    expect(small.height).toBeCloseTo(big.height * 0.75, 0)
    expect(small.width).toBeCloseTo(big.width * 0.75, 0)
  })

  it('measures in the face it gives', () => {
    const seen: (string | undefined)[] = []
    const o = applyFontStyle({ ...base, measureText: (t, s, f) => (seen.push(f), approximateMeasureText(t, s)) }, { face: 'Gentium Plus' })
    layoutTree(parseDocument('[S a b]').tree, o)
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((f) => f?.startsWith('"Gentium Plus"'))).toBe(true)
  })
})

describe('Word output in the label font', () => {
  const doc = parseDocument('[S [NP \\it{the} dog] barks] \\fontstyle["Charis SIL", "IPAexMincho", 10pt, #336699]')
  const opts = applyFontStyle(base, doc.fontStyle)
  const layout = layoutTree(doc.tree, opts)

  it('names the faces, the size and the color in each run (WordprocessingML)', () => {
    const xml = layoutToOoxml(layout, opts, {})
    expect(xml).toContain('<w:rFonts w:ascii="Charis SIL" w:hAnsi="Charis SIL" w:cs="Charis SIL" w:eastAsia="IPAexMincho"/>')
    expect(xml).toContain('<w:i/><w:color w:val="336699"/><w:sz w:val="20"/>')
    expect(xml).not.toContain('Times New Roman')
  })

  it('does so in the clipboard drawing too (DrawingML), the fill before the faces', () => {
    const xml = treeShapesToGvmlDrawing(buildTreeShapes(layout, opts, {}), opts)
    expect(xml).toContain('sz="1000"')
    expect(xml).toContain('<a:solidFill><a:srgbClr val="336699"/></a:solidFill><a:latin typeface="Charis SIL"/><a:ea typeface="IPAexMincho"/>')
  })

  it('stays as before without a label font', () => {
    const plain = layoutTree(doc.tree, base)
    expect(layoutToOoxml(plain, base, {})).toContain('<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>')
  })
})
