import { describe, expect, it } from 'vitest'
import { dashArray, dashPattern } from './lineStyle'

describe('dashPattern', () => {
  it('keeps the plain pattern when the length is not known', () => {
    expect(dashPattern('dashed', 2)).toEqual({ dash: 8, gap: 5 })
    expect(dashPattern('dotted', 2)).toEqual({ dash: 0, gap: 5 })
    expect(dashPattern('solid', 2)).toBeUndefined()
    expect(dashArray('wavy', 2, 100)).toBeUndefined()
  })

  it('fits an open line so that it starts and ends with a dash', () => {
    for (const length of [20, 47, 100, 333]) {
      const { dash, gap } = dashPattern('dashed', 2, length)!
      const n = (length + gap) / (dash + gap)
      expect(n).toBeCloseTo(Math.round(n), 9)
      expect(dash / gap).toBeCloseTo(4 / 2.5, 9)
    }
  })

  it('shows at least 3 dashes or 4 dots on a short line', () => {
    const d = dashPattern('dashed', 2, 10)!
    expect((10 + d.gap) / (d.dash + d.gap)).toBeCloseTo(3, 9)
    const o = dashPattern('dotted', 2, 6)!
    expect(6 / o.gap + 1).toBeCloseTo(4, 9)
  })

  it('repeats a whole number of times round a closed outline', () => {
    const { dash, gap } = dashPattern('dashed', 1, 101, true)!
    expect(101 / (dash + gap)).toBeCloseTo(Math.round(101 / (dash + gap)), 9)
  })
})
