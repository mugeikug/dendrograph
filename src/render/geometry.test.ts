import { describe, expect, it } from 'vitest'
import { defaultLayoutOptions, layoutTree, type LayoutNode } from '../core/layout'
import { parseTree } from '../core/parser'
import { approximateMeasureText } from '../core/textWidth'
import { arrowAnchor, arrowEndKey, clearBendPoint, connectorEnds, connectorObstacles, defaultArrowControlPoint, defaultElbowBusPoint, nodeGeometry, triangleGeometry, resolveArrowControlPoint, resolveConnectorBendPoint } from './geometry'

describe('nodeGeometry', () => {
  it('places the label a fontSize below topY and the child-edge start below that, by default', () => {
    const g = nodeGeometry(100, defaultLayoutOptions)
    expect(g.labelY).toBe(100 + defaultLayoutOptions.fontSize)
    expect(g.childEdgeY).toBe(g.labelY + defaultLayoutOptions.labelGap)
  })

  it('collapses the label row entirely when hasLabel is false: incoming and outgoing edges meet at topY', () => {
    const g = nodeGeometry(100, defaultLayoutOptions, false)
    expect(g.labelY).toBe(100)
    expect(g.childEdgeY).toBe(100)
    expect(g.topY).toBe(100)
  })
})

describe('triangleGeometry', () => {
  const layout = layoutTree(parseTree("[TP [NP! John] [T' T vP]]"), defaultLayoutOptions)
  const np = layout.root.children[0]
  const t = layout.root.children[1].children[0]

  it.each([0.5, 0.67, 1, 1.5])('lines the yield up with the next row at height x%s', (s) => {
    const g = triangleGeometry(np, np.y * s, defaultLayoutOptions, s)
    expect(g.baseY).toBeCloseTo(t.y * s, 5)
    expect(g.yieldTextY).toBeCloseTo(nodeGeometry(t.y * s, defaultLayoutOptions).labelY, 5)
    expect(g.baseY).toBeGreaterThan(g.apexY)
  })

  it('never turns the triangle upside down, and works on the last row', () => {
    const { root } = layoutTree(parseTree('[NP! John]'), defaultLayoutOptions)
    expect(root.rowBelow).toBe(defaultLayoutOptions.rowHeight)
    const g = triangleGeometry(root, 0, defaultLayoutOptions, 0.1)
    expect(g.baseY).toBeGreaterThan(g.apexY)
  })
})

describe('defaultArrowControlPoint', () => {
  it('sits on the x-midpoint and bulges downward (larger y) past the y-midpoint of the two anchors', () => {
    const from = { x: 0, y: 200 }
    const to = { x: 100, y: 50 }
    const c = defaultArrowControlPoint(from, to)
    expect(c.x).toBeCloseTo((from.x + to.x) / 2, 5)
    expect(c.y).toBeGreaterThan((from.y + to.y) / 2)
  })
})

describe('resolveArrowControlPoint', () => {
  it('returns the default control point when no adjustment exists', () => {
    const from = { x: 0, y: 0 }
    const to = { x: 100, y: 0 }
    const def = defaultArrowControlPoint(from, to)
    const resolved = resolveArrowControlPoint('a->b', from, to, {})
    expect(resolved).toEqual(def)
  })

  it('applies a stored {dx,dy} adjustment as an offset from the default', () => {
    const from = { x: 0, y: 0 }
    const to = { x: 100, y: 0 }
    const def = defaultArrowControlPoint(from, to)
    const resolved = resolveArrowControlPoint('a->b', from, to, { 'a->b': { dx: 10, dy: -20 } })
    expect(resolved).toEqual({ x: def.x + 10, y: def.y - 20 })
  })
})

describe('defaultElbowBusPoint', () => {
  it('sits below the deeper (larger-y) of the two anchors, so the staple reads unambiguously コ-shaped', () => {
    const from = { x: 20, y: 200 } // deeper
    const to = { x: 300, y: 50 } // shallower
    const bus = defaultElbowBusPoint(from, to)
    expect(bus.y).toBeGreaterThan(Math.max(from.y, to.y))
  })

  it('is centered horizontally between the two anchors', () => {
    const from = { x: 20, y: 200 }
    const to = { x: 300, y: 50 }
    expect(defaultElbowBusPoint(from, to).x).toBeCloseTo((from.x + to.x) / 2, 5)
  })

  it('still sits below both anchors when they share a row', () => {
    const from = { x: 20, y: 100 }
    const to = { x: 300, y: 100 }
    expect(defaultElbowBusPoint(from, to).y).toBeGreaterThan(100)
  })
})

describe('resolveConnectorBendPoint', () => {
  const from = { x: 0, y: 200 }
  const to = { x: 100, y: 50 }

  it('dispatches to the curve control point for shape "curve"', () => {
    expect(resolveConnectorBendPoint('a->b', 'curve', from, to, {})).toEqual(defaultArrowControlPoint(from, to))
  })

  it('dispatches to the elbow bus point for shape "square"', () => {
    expect(resolveConnectorBendPoint('a->b', 'square', from, to, {})).toEqual(defaultElbowBusPoint(from, to))
  })

  it('applies a stored adjustment on top of the square shape\'s default bus point', () => {
    const def = defaultElbowBusPoint(from, to)
    const resolved = resolveConnectorBendPoint('a->b', 'square', from, to, { 'a->b': { dx: 5, dy: 9 } })
    expect(resolved).toEqual({ x: def.x + 5, y: def.y + 9 })
  })
})

describe('arrowAnchor', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const layout = layoutTree(
    parseTree(`[TP [DP~1 their [D' D [NP destruction [PP! of the city]]]] [vP v [VP seemed [TP to [vP t~1 [v' v [VP surprise John]]]]]]]`),
    opts,
  )
  const find = (label: string) => [...layout.nodesByPath.values()].find((n) => n.node.label[0]?.text === label)!
  const subtree = (n: LayoutNode): LayoutNode[] => [n, ...n.children.flatMap(subtree)]

  it('anchors a phrase 2:3 across its box, ~1.25 lines under the lowest terminal on that line', () => {
    const dp = find('DP')
    const a = arrowAnchor(dp.node.path, layout, {}, opts)
    const nodes = subtree(dp)
    const left = Math.min(...nodes.map((n) => n.x - n.width / 2))
    const right = Math.max(...nodes.map((n) => n.x + n.width / 2))
    expect(a.x).toBeCloseTo(left + (right - left) * 0.4, 5)
    // The DP's 2:3 line falls on "destruction" (not on "of the city" further right),
    // so the arrow ends under "destruction" and reaches up into the DP's box.
    const destruction = find('destruction')
    expect(destruction.x - destruction.width / 2).toBeLessThanOrEqual(a.x)
    expect(destruction.x + destruction.width / 2).toBeGreaterThanOrEqual(a.x)
    expect(a.y).toBe(nodeGeometry(destruction.y, opts).labelY + 4 + opts.fontSize * 1.5)
  })

  it('falls back to the nearest terminal when the middle runs through a gap', () => {
    const l = layoutTree(parseTree('[XP [Y aaaaaaaa] [Z bbbbbbbb]]'), opts)
    const xp = [...l.nodesByPath.values()].find((n) => n.node.label[0]?.text === 'XP')!
    const a = arrowAnchor(xp.node.path, l, {}, opts)
    const y = [...l.nodesByPath.values()].find((n) => n.node.label[0]?.text === 'aaaaaaaa')!
    expect(a.y).toBe(nodeGeometry(y.y, opts).labelY + 4 + opts.fontSize * 1.5)
  })
  it('still anchors a plain leaf just under its own label', () => {
    const t = find('t')
    const a = arrowAnchor(t.node.path, layout, {}, opts)
    expect(a.x).toBeCloseTo(t.x, 5)
    expect(a.y).toBe(nodeGeometry(t.y, opts).labelY + 4)
  })
})

describe('clearBendPoint', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const layout = layoutTree(
    parseTree(String.raw`[TP [DP~1 their [D' D [NP destruction [PP! of the city]]]] [vP v [VP seemed [TP to [vP t~1 [v' v [VP surprise John]]]]]]]`),
    opts,
  )
  const find = (label: string) => [...layout.nodesByPath.values()].find((n) => n.node.label[0]?.text === label)!
  const obstacles = connectorObstacles(layout, {}, opts)
  const from = arrowAnchor(find('t').node.path, layout, {}, opts)
  const to = arrowAnchor(find('DP').node.path, layout, {}, opts)

  it('finds a curve for the movement arrow that crosses no label or branch', () => {
    const bend = clearBendPoint('curve', from, to, obstacles)
    const steps = 200
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      const u = 1 - t
      const p = { x: u * u * from.x + 2 * u * t * bend.x + t * t * to.x, y: u * u * from.y + 2 * u * t * bend.y + t * t * to.y }
      if (Math.hypot(p.x - from.x, p.y - from.y) < 8 || Math.hypot(p.x - to.x, p.y - to.y) < 8) continue
      for (const b of obstacles.boxes) expect(p.x > b.x1 && p.x < b.x2 && p.y > b.y1 && p.y < b.y2).toBe(false)
    }
  })

  it('keeps the plain default when nothing is in the way', () => {
    const empty = { boxes: [], segments: [] }
    expect(clearBendPoint('curve', from, to, empty)).toEqual(defaultArrowControlPoint(from, to))
    expect(clearBendPoint('square', from, to, empty)).toEqual(defaultElbowBusPoint(from, to))
  })
})

describe('connectorEnds', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const layout = layoutTree(parseTree('[CP [DP~1 which book] [C\' C [VP read t~1]]]'), opts)
  const find = (label: string) => [...layout.nodesByPath.values()].find((n) => n.node.label[0]?.text === label)!
  const connector = { id: 'c1', fromPath: find('t').node.path, toPath: find('DP').node.path }

  it('uses the automatic anchors when nothing was dragged', () => {
    const ends = connectorEnds(connector, layout, {}, opts, {})
    expect(ends.from).toEqual(arrowAnchor(connector.fromPath, layout, {}, opts))
    expect(ends.to).toEqual(arrowAnchor(connector.toPath, layout, {}, opts))
  })

  it('shifts each end by its own stored nudge (scaled like node positions)', () => {
    const adj = { [arrowEndKey('c1', 'to')]: { dx: 10, dy: -5 } }
    const base = connectorEnds(connector, layout, {}, opts, {}, 2, 1)
    const ends = connectorEnds(connector, layout, {}, opts, adj, 2, 1)
    expect(ends.from).toEqual(base.from)
    expect(ends.to).toEqual({ x: base.to.x + 20, y: base.to.y - 5 })
  })
})
