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
import { pathDrawings } from '../render/pathGeometry'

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

  describe('a \\path ending at =x~w', () => {
    const TAGGED = '[S~y John [VP_1 wrote =x~w] and [VP_2 played [NP~x a scherzo~z]]]'

    it('takes the name only for a \\path to end at', () => {
      const slot = parseDocument(TAGGED).tree.children[1].children[1]
      expect(slot).toMatchObject({ arrowTag: 'w', shared: { name: 'x' } })
      expect(parseDocument(`${TAGGED}\n\\path{y}{w}`).tree.paths?.[0]).toMatchObject({ fromPath: '0-1-1', toPath: '0' })
      // Never passed through, never the upper end, and used by nothing else.
      expect(() => parseDocument(`${TAGGED}\n\\path{z}{w}`)).toThrow(ParseError)
      expect(() => parseDocument(`${TAGGED}\n\\linestyle{y}{w}`)).toThrow(ParseError)
      expect(() => parseDocument('[S [VP_1 wrote =x~w] [VP_2 t~w [NP~x a]]]')).toThrow(ParseError)
    })

    it('goes one way only between two nodes: by the branches as written', () => {
      const doc = parseDocument(`${TAGGED}\n\\path{z}{y}`)
      const [p] = pathDrawings(layoutTree(doc.tree, opts), opts)
      const vp2 = layoutTree(doc.tree, opts).nodesByPath.get('0-3')!
      expect(p.runs.some((r) => r.some((q) => Math.abs(q.x - vp2.x) < 20))).toBe(true)
    })

    it('runs on along the branch to x and stops beside it', () => {
      const layout = layoutTree(parseDocument(`${TAGGED}\n\\path{w}{y}`).tree, opts)
      const np = layout.nodesByPath.get('0-3-1')!
      const [p] = pathDrawings(layout, opts)
      const end = p.runs.at(-1)!.at(-1)!
      expect(Math.abs(end.x - np.x)).toBeLessThan(np.width / 2 + 4)
      expect(end.y).toBeLessThanOrEqual(np.y + 1)
      const round = pathDrawings(layoutTree(parseDocument(`${WH.replace('=1', '=1~s').replace('[CP', '[CP~c')}\n\\path{s}{c}`).tree, opts), opts)
      expect(round[0].runs.at(-1)!.length).toBeGreaterThan(10)
    })
  })

  it('climbs to a node above the mother outside the tree, clear of every word, onto it from above', () => {
    const layout = layoutTree(parseDocument("[CP what~1 [C' did [IP John [I' I [VP buy =1]]]]]").tree, opts)
    const [b] = sharedBranchLines(layout, opts)
    const points = [...b.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }))
    const what = layout.nodesByPath.get('0-0')!
    // Out past the leftmost word, and the last control point straight above the node.
    expect(Math.min(...points.map((p) => p.x))).toBeLessThan(what.x - what.width / 2)
    const [c2, end] = points.slice(-2)
    expect(c2.x).toBeCloseTo(end.x)
    expect(c2.y).toBeLessThan(end.y)
  })

  it('goes into Word and leaves it out of forest', () => {
    const doc = parseDocument(WH)
    const layout = layoutTree(doc.tree, opts)
    const xml = layoutToOoxml(layout, opts, {}, detectConnectors(doc.tree), doc.lineStyles)
    expect(xml).toContain('<a:cubicBezTo>')
    expect(treeToForestCode(doc.tree)).not.toContain('=1')
  })
})
