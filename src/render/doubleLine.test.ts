import { describe, expect, it } from 'vitest'
import { parseDocument } from '../core/parser'
import { defaultLayoutOptions, layoutTree } from '../core/layout'
import { approximateMeasureText } from '../core/textWidth'
import { renderMathToSvg } from '../core/mathRender'
import { detectConnectors } from '../core/movement'
import { layoutToOoxml } from '../export/ooxml'
import { doubleLines, doubleRun, headOutline, offsetPolyline, trimPolyline } from './doubleLine'
import { arrowDrawings, pathLines } from './geometry'
import { arrowheadSize } from './pathGeometry'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText, measureMath: renderMathToSvg }

describe('double lines', () => {
  it('runs its two lines one line width apart, either side of the middle', () => {
    const [a, b] = doubleLines([{ x: 0, y: 0 }, { x: 10, y: 0 }], 2, false)
    expect(a.map((p) => p.y)).toEqual([-2, -2])
    expect(b.map((p) => p.y)).toEqual([2, 2])
  })

  it('mitres a corner, so both lines stay the same distance from it', () => {
    const out = offsetPolyline([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], 1, false)
    expect(out[1].x).toBeCloseTo(11, 6)
    expect(out[1].y).toBeCloseTo(-1, 6)
  })

  it('stops under an arrowhead at its back, and under a wedge at its notch', () => {
    const run = [{ op: 'M' as const, to: { x: 0, y: 0 } }, { op: 'L' as const, to: { x: 100, y: 0 } }]
    const s = arrowheadSize(1)
    expect(doubleRun(run, 1, 'none', 'arrow', s, s)[0].at(-1)!.x).toBeCloseTo(100 - 0.75 * s, 6)
    expect(doubleRun(run, 1, 'wedge', 'none', s, s)[0][0].x).toBeCloseTo(0.33 * s, 6)
    expect(trimPolyline([{ x: 0, y: 0 }, { x: 4, y: 0 }], 3, 3)).toHaveLength(2)
  })

  it('reads type=double in every command that takes a line type', () => {
    const doc = parseDocument('[S~a [NP~n b] [VP~1 c~1]]\n\\linestyle[type=double]{1}\n\\path[type=double]{n}{a}\n\\domain[double]{n}\n\\branchstyle[1pt, double]')
    expect(doc.lineStyles.get('1')?.lineType).toBe('double')
    expect(doc.tree.paths?.[0].lineType).toBe('double')
    expect(doc.tree.domains?.[0].line?.lineType).toBe('double')
    expect(doc.tree.branchStyles?.[0]).toEqual({ widthPt: 1, lineType: 'double' })
  })

  it('gives dendrograph-core the two lines of a double arrow and \\path', () => {
    const doc = parseDocument('[S~a [NP~n b] [VP c~1 [d~1 e]]]\n\\linestyle[type=double]{1}\n\\path[type=double]{n}{a}')
    const layout = layoutTree(doc.tree, opts)
    const arrow = arrowDrawings(layout, detectConnectors(doc.tree), opts, doc.lineStyles)[0]
    expect(arrow.doublePieces).toHaveLength(1)
    expect(arrow.doublePieces![0].match(/M /g)).toHaveLength(2)
    expect(pathLines(layout, opts)[0].doublePieces?.length).toBeGreaterThan(0)
  })

  it('draws them in Word as real lines, with the arrowhead as a filled shape', () => {
    const doc = parseDocument('[S [NP b] [VP c~1 [d~1 e]]]\n\\linestyle[type=double]{1}\n\\branchstyle[double]')
    const layout = layoutTree(doc.tree, opts)
    const xml = layoutToOoxml(layout, opts, {}, detectConnectors(doc.tree), doc.lineStyles)
    expect(xml).not.toContain('<a:tailEnd type="triangle"')
    expect(xml).not.toContain('prst="line"')
    expect(xml).toContain('stroke="0"')
  })
})

describe('end markers', () => {
  it('puts a wedge\'s notch 0.45 in from its back, its tip where an arrowhead\'s is, and makes it 0.9 as wide', () => {
    const s = arrowheadSize(1)
    const [tip, back, notch] = headOutline('wedge', { x: 0, y: 0 }, { x: 1, y: 0 }, s)
    expect(tip.x).toBeCloseTo(0.2 * s, 6)
    expect(notch.x).toBeCloseTo(-0.35 * s, 6)
    expect(Math.abs(back.y)).toBeCloseTo(0.45 * s, 6)
  })

  it('sizes an arrowhead from the font size and the line width, and by tosize= and fromsize=', () => {
    expect(arrowheadSize(4 / 3, 16)).toBeCloseTo(2 * (4 / 3) + 6.4, 6)
    expect(arrowheadSize(4 / 3, 32)).toBeGreaterThan(arrowheadSize(4 / 3, 16))
    const doc = parseDocument('[A~a [B~b b~1 [C~1 c]]]\n\\linestyle[tosize=150%, fromsize=50%]{1}\n\\path[tosize=200%]{b}{a}')
    expect(doc.lineStyles.get('1')).toMatchObject({ sizeTo: 1.5, sizeFrom: 0.5 })
    expect(doc.tree.paths?.[0].sizeTo).toBe(2)
    const layout = layoutTree(doc.tree, opts)
    const arrow = arrowDrawings(layout, detectConnectors(doc.tree), opts, doc.lineStyles)[0]
    expect(arrow.style.sizeTo).toBeCloseTo(1.5 * arrowheadSize(arrow.style.widthPx, opts.fontSize), 6)
    expect(arrow.style.sizeFrom).toBeCloseTo(0.5 * arrowheadSize(arrow.style.widthPx, opts.fontSize), 6)
    expect(pathLines(layout, opts)[0].sizeTo).toBeCloseTo(2 * arrowheadSize(pathLines(layout, opts)[0].widthPx, opts.fontSize), 6)
  })
})
