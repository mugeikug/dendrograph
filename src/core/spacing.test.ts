import { describe, expect, it } from 'vitest'
import { parseDocument } from './parser'
import { defaultLayoutOptions, labelPieces, labelSides, layoutTree, placeSegments } from './layout'
import { approximateMeasureText } from './textWidth'
import type { LabelSegment } from './treeModel'
import { buildTreeShapes, layoutToOoxml } from '../export/ooxml'
import { treeShapesToGvmlDrawing } from '../export/gvml'
import { treeToForestCode } from '../export/forest'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
const label = (src: string): LabelSegment[] => parseDocument(src).tree.children[0].label
const w = (text: string) => approximateMeasureText(text, opts.fontSize)

describe('spaces in labels', () => {
  it('drops the spaces at a label’s ends and takes spaces in a row as one', () => {
    expect(label('[S [{   NP-ga} a] b]')).toEqual([{ text: 'NP-ga', script: 'normal' }])
    expect(label('[S [{ NP  big } a] b]')).toEqual([{ text: 'NP big', script: 'normal' }])
  })

  it('reads TeX’s spacing commands', () => {
    const segs = label('[S [{\\,\\;\\quad NP} a] b]')
    expect(segs.map((s) => s.space?.em)).toEqual([3 / 18, 5 / 18, 1, undefined])
    expect(segs[3].text).toBe('NP')
    expect(label('[S [{NP\\!x} a] b]')[1].space?.em).toBe(-3 / 18)
    expect(label('[S [{NP\\qquad} a] b]')[1].space?.em).toBe(2)
  })

  it('keeps `\\ ` at the end, as the font’s own space', () => {
    const segs = label('[S [{NP\\ } a] b]')
    expect(segs).toEqual([{ text: 'NP', script: 'normal' }, { text: '', script: 'normal', space: { word: true, tex: '\\ ' } }])
  })

  it('reads \\hspace in em, pt, mm, and leaves one without a unit as text', () => {
    expect(label('[S [{\\hspace{0.5em}NP} a] b]')[0].space).toEqual({ em: 0.5, tex: '\\hspace{0.5em}' })
    expect(label('[S [{\\hspace*{2pt}NP} a] b]')[0].space).toEqual({ pt: 2, tex: '\\hspace{2pt}' })
    expect(label('[S [{\\hspace{1mm}NP} a] b]')[0].space?.pt).toBeCloseTo(2.835, 3)
    expect(label('[S [{\\hspace{3}NP} a] b]')[0].space).toBeUndefined()
  })

  it('moves the text over by half the space, the label still centered', () => {
    const segs = label('[S [{\\quad NP} a] b]')
    const { lefts, left, right } = placeSegments(segs, opts, true)
    const total = opts.fontSize + w('NP')
    expect(lefts).toEqual([-total / 2, -total / 2 + opts.fontSize])
    expect([left, right]).toEqual([total / 2, total / 2])
  })
})

describe('\\rlap and \\llap', () => {
  it('marks what is inside, math and names too', () => {
    expect(label('[S [NP\\rlap{-ga} a] b]')).toEqual([{ text: 'NP', script: 'normal' }, { text: '-ga', script: 'normal', lap: 'right' }])
    const segs = label('[S [\\llap{$x$`m\\,}NP a] b]')
    expect(segs[0]).toMatchObject({ script: 'math', text: 'x', anchor: 'm', lap: 'left' })
    expect(segs[1]).toMatchObject({ space: { em: 3 / 18 }, lap: 'left' })
    expect(segs[2]).toEqual({ text: 'NP', script: 'normal' })
  })

  it('centers the rest, the overhang reaching out to its side', () => {
    const segs = label('[S [NP\\rlap{-ga} a] b]')
    const { lefts, left, right } = placeSegments(segs, opts, true)
    expect(lefts).toEqual([-w('NP') / 2, w('NP') / 2])
    expect(left).toBe(w('NP') / 2)
    expect(right).toBe(w('NP') / 2 + w('-ga'))
    expect(labelSides(segs, opts)).toEqual({ left, right })
  })

  it('overlaps what follows, in the middle of a label', () => {
    const segs = label('[S [N\\rlap{xx}P a] b]')
    expect(placeSegments(segs, opts, true).lefts[2]).toBe(placeSegments(segs, opts, true).lefts[1])
  })

  it('leaves the node over its children, and pushes a sister on the right clear', () => {
    const plain = layoutTree(parseDocument('[S [NP a b] [VP c d]]').tree, opts)
    const lapped = layoutTree(parseDocument('[S [NP\\rlap{-ga-ga-ga-ga} a b] [VP c d]]').tree, opts)
    const np = (r: typeof plain) => r.nodesByPath.get('0-0')!
    const a = (r: typeof plain) => r.nodesByPath.get('0-0-0')!
    const b = (r: typeof plain) => r.nodesByPath.get('0-0-1')!
    expect(np(lapped).x).toBeCloseTo((a(lapped).x + b(lapped).x) / 2)
    const vp = (r: typeof plain) => r.nodesByPath.get('0-1')!
    const gap = (r: typeof plain) => vp(r).x - np(r).x
    expect(gap(lapped)).toBeGreaterThan(gap(plain))
    // The overhang keeps clear of VP's label.
    expect(np(lapped).x + w('NP') / 2 + w('-ga-ga-ga-ga')).toBeLessThan(vp(lapped).x - w('VP') / 2)
  })
})

describe('spaces and overhangs in Word and LaTeX', () => {
  it('splits a label into text and gaps, an overhang at an end moving the box instead', () => {
    const segs = label('[S [{NP\\quad x\\rlap{-ga}} a] b]')
    const { pieces, shift } = labelPieces(segs, opts)
    expect(pieces).toEqual([{ seg: segs[0] }, { gap: opts.fontSize }, { seg: segs[2] }, { seg: segs[3] }])
    expect(shift).toBe(w('-ga') / 2)
    // Word puts no letter left of the one before it: one in the middle stays in line.
    const middle = label('[S [{N\\rlap{xx}P} a] b]')
    expect(labelPieces(middle, opts)).toEqual({ pieces: middle.map((seg) => ({ seg })), shift: 0 })
  })

  it('narrows the letter before a space less than 0, and drops one with no letter before it', () => {
    const segs = label('[S [{\\!N\\!\\!P\\,\\!x} a] b]')
    const { pieces } = labelPieces(segs, opts)
    expect(pieces).toEqual([{ seg: segs[1], after: (-6 / 18) * opts.fontSize }, { seg: segs[4] }, { seg: segs[7] }])
  })

  it('writes the narrowed letter in a run of its own', () => {
    const xml = layoutToOoxml(layoutTree(parseDocument('[S [{NP\\!x} a] b]').tree, opts), opts, {})
    expect(xml).toContain(`<w:t xml:space="preserve">N</w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:spacing w:val="${Math.round((-3 / 18) * opts.fontSize * 15)}"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">P</w:t>`)
    expect(xml).toContain('<w:snapToGrid w:val="0"/>')
  })

  it('writes a gap as a no-break space, widened (Word and the clipboard drawing)', () => {
    const doc = parseDocument('[S [{\\quad NP} a] b]')
    const layout = layoutTree(doc.tree, opts)
    const extra = opts.fontSize - w(' ')
    expect(layoutToOoxml(layout, opts, {})).toContain(`<w:spacing w:val="${Math.round(extra * 15)}"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">\u00A0</w:t>`)
    expect(treeShapesToGvmlDrawing(buildTreeShapes(layout, opts, {}), opts)).toContain(`spc="${Math.round(extra * 75)}"`)
  })

  it('moves the label’s box right by half an \\rlap at its end', () => {
    const plain = buildTreeShapes(layoutTree(parseDocument('[S [NP a] b]').tree, opts), opts, {})
    const lapped = buildTreeShapes(layoutTree(parseDocument('[S [NP\\rlap{-ga} a] b]').tree, opts), opts, {})
    const box = (t: typeof plain) => t.shapes.filter((s) => s.kind === 'text')[1] as { x: number; w: number }
    const center = (t: typeof plain) => box(t).x + box(t).w / 2
    // In EMU, 9525 a px; both trees have NP at the same place relative to the group.
    const np = (src: string) => layoutTree(parseDocument(src).tree, opts).nodesByPath.get('0-0')!.x
    const offset = np('[S [NP\\rlap{-ga} a] b]') - np('[S [NP a] b]')
    expect((center(lapped) - center(plain)) / 9525).toBeCloseTo(offset + w('-ga') / 2, 0)
  })

  it('passes the commands on to forest as written', () => {
    const code = treeToForestCode(parseDocument('[S [NP\\rlap{-ga} a] [{\\quad VP\\,} b]]').tree)
    expect(code).toContain('{NP\\rlap{-ga}}')
    expect(code).toContain('{\\quad{}VP\\,}')
  })
})
