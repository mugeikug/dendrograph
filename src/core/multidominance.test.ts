import { describe, expect, it } from 'vitest'
import { ParseError, parseDocument } from './parser'
import { defaultLayoutOptions, layoutTree } from './layout'
import { approximateMeasureText } from './textWidth'
import { renderMathToSvg } from './mathRender'
import { branchLines } from './branchStyle'
import { detectConnectors } from './movement'
import { layoutToOoxml } from '../export/ooxml'
import { treeToForestCode } from '../export/forest'
import { sharedBranchLines } from '../render/geometry'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText, measureMath: renderMathToSvg }
const COORDINATION = '[S John [VP_1 wrote =x] and [VP_2 played [NP~x a scherzo]]]'
const WH = "[CP =1 [C' did [IP John [I' I [VP buy what~1]]]]]"

describe('multidominance (=name)', () => {
  it('reads =name as a child standing for the node named ~name', () => {
    const { tree } = parseDocument(COORDINATION)
    const slot = tree.children[1].children[1]
    expect(slot.shared).toMatchObject({ name: 'x', path: '0-3-1' })
    expect(slot.label).toEqual([])
    expect(parseDocument('[S = a]').tree.children[0].label[0].text).toBe('=')
    expect(parseDocument('[S \\=x a]').tree.children[0].label[0].text).toBe('=x')
  })

  it('reports a name no node has, and a node standing for its own mother', () => {
    expect(() => parseDocument('[S [VP a =y] b]')).toThrow(ParseError)
    expect(() => parseDocument('[S~r [VP a =r] b]')).toThrow(ParseError)
  })

  it('places the mother where she would be over the named node, without drawing a branch there', () => {
    const layout = layoutTree(parseDocument(COORDINATION).tree, opts)
    const plain = layoutTree(parseDocument('[S John [VP_1 wrote [NP a scherzo]] and [VP_2 played [NP a scherzo]]]').tree, opts)
    const vp1 = layout.nodesByPath.get('0-1')!
    const wrote = layout.nodesByPath.get('0-1-0')!
    const ref = { vp1: plain.nodesByPath.get('0-1')!, wrote: plain.nodesByPath.get('0-1-0')! }
    expect(vp1.x - wrote.x).toBeGreaterThan(0)
    expect(vp1.x - wrote.x).toBeCloseTo(ref.vp1.x - ref.wrote.x, -1)
    expect(branchLines(layout.root, 1).some((b) => b.to.node.shared)).toBe(false)
  })

  it('draws a straight branch to a node under another mother, and goes round to one under her own child', () => {
    const straight = sharedBranchLines(layoutTree(parseDocument(COORDINATION).tree, opts), opts)
    expect(straight).toHaveLength(1)
    expect(straight[0]).toMatchObject({ around: false })
    expect(straight[0].d).toMatch(/^M [\d.]+,[\d.]+ L /)
    const round = sharedBranchLines(layoutTree(parseDocument(WH).tree, opts), opts)
    expect(round[0].around).toBe(true)
    expect(round[0].d).toContain('C ')
  })

  it('goes into Word and leaves it out of forest', () => {
    const doc = parseDocument(WH)
    const layout = layoutTree(doc.tree, opts)
    const xml = layoutToOoxml(layout, opts, {}, detectConnectors(doc.tree), doc.lineStyles)
    expect(xml).toContain('<a:cubicBezTo>')
    expect(treeToForestCode(doc.tree)).not.toContain('=1')
  })
})
