import { describe, expect, it } from 'vitest'
import { defaultLayoutOptions } from '../core/layout'
import { cutRuns, labelLine, placeLabel } from './lineLabel'
import type { PathCommand } from './pathGeometry'

const opts = defaultLayoutOptions
const label = [{ text: 'Agree', script: 'normal' as const }]
const level: PathCommand[] = [{ op: 'M', to: { x: 0, y: 100 } }, { op: 'L', to: { x: 200, y: 100 } }]

describe('placeLabel', () => {
  it('puts the label over the middle of the line, clear of it', () => {
    const above = placeLabel([level], label, 'above', opts)!
    expect(above.center.x).toBeCloseTo(100, 0)
    expect(above.box.y + above.box.h).toBeLessThan(100)
    const below = placeLabel([level], label, 'below', opts)!
    expect(below.box.y).toBeGreaterThan(100)
    expect(placeLabel([level], label, 'on', opts)!.center).toEqual({ x: 100, y: 100 })
  })

  it('goes beside an upright line, on its left for above', () => {
    const upright: PathCommand[] = [{ op: 'M', to: { x: 50, y: 0 } }, { op: 'L', to: { x: 50, y: 200 } }]
    const placed = placeLabel([upright], label, 'above', opts)!
    expect(placed.box.x + placed.box.w).toBeLessThan(50)
  })
})

describe('cutRuns', () => {
  it('cuts the stretch under a label out of lines and curves', () => {
    const box = { x: 90, y: 90, w: 20, h: 20 }
    const cut = cutRuns([level], box)
    expect(cut).toHaveLength(2)
    expect(cut[0].at(-1)!.to.x).toBeCloseTo(87, 3)
    expect(cut[1][0].to.x).toBeCloseTo(113, 3)
    const curve: PathCommand[] = [{ op: 'M', to: { x: 0, y: 100 } }, { op: 'C', c1: { x: 60, y: 100 }, c2: { x: 140, y: 100 }, to: { x: 200, y: 100 } }]
    const pieces = cutRuns([curve], box)
    expect(pieces).toHaveLength(2)
    expect(pieces[0][1].op).toBe('C')
    expect(pieces[0][1].to.x).toBeCloseTo(87, 1)
  })

  it('leaves a line alone when the label is only beside it', () => {
    expect(labelLine([level], { segments: label, position: 'above' }, opts).runs).toEqual([level])
    expect(labelLine([level], { segments: label, position: 'on' }, opts).runs).toHaveLength(2)
  })
})
