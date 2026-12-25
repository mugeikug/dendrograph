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
    expect(doubleRun(run, 1, 'none', 'arrow')[0].at(-1)!.x).toBeCloseTo(100 - 0.75 * s, 6)
    expect(doubleRun(run, 1, 'wedge', 'none')[0][0].x).toBeCloseTo(0.5 * s, 6)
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
  it('puts a wedge\'s notch three tenths in from its back, its tip where an arrowhead\'s is', () => {
    const s = arrowheadSize(1)
    const [tip, , notch] = headOutline('wedge', { x: 0, y: 0 }, { x: 1, y: 0 }, 1)
    expect(tip.x).toBeCloseTo(0.2 * s, 6)
    expect(notch.x).toBeCloseTo(-0.5 * s, 6)
  })
})
