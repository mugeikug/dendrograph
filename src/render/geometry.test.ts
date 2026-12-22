import { describe, expect, it } from 'vitest'
import { defaultLayoutOptions, layoutTree, type LayoutNode } from '../core/layout'
import { detectConnectors } from '../core/movement'
import { parseDocument, parseTree } from '../core/parser'
import { approximateMeasureText } from '../core/textWidth'
import { houseShape } from './domainGeometry'
import { arrowheadSize } from './pathGeometry'
import {
  arrowAnchor,
  arrowEndKey,
  arrowDrawings,
  arrowMidKey,
  autoLambda,
  clearCurve,
  connectorEnds,
  connectorObstacles,
  curveMidpoint,
  curvePathData,
  curvePoints,
  curveSegments,
  defaultArrowControlPoint,
  defaultArrowCurve,
  defaultElbowBusPoint,
  figureBounds,
  figureExtent,
  fitCurveThrough,
  nodeGeometry,
  placeConnectors,
  resolveConnectorRoute,
  resolvePos,
  roofGeometry,
  routeSamples,
  supersededArrowKey,
  triangleGeometry,
  type Point,
} from './geometry'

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

describe('resolveConnectorRoute', () => {
  const from = { x: 0, y: 200 }
  const to = { x: 100, y: 50 }
  const H = 300

  it('draws the default curve with its handle halfway along it', () => {
    const route = resolveConnectorRoute('a->b', 'curve', from, to, {}, undefined, H)
    expect(route.shape).toBe('curve')
    if (route.shape !== 'curve') return
    expect(route.curve).toEqual(defaultArrowCurve(from, to, H))
    expect(route.handle).toEqual(curveMidpoint(from, to, route.curve))
    expect(route.handleKey).toBe(arrowMidKey('a->b'))
  })

  it('passes a dragged curve through its handle (scaled like node positions)', () => {
    const def = curveMidpoint(from, to, defaultArrowCurve(from, to, H))
    const route = resolveConnectorRoute('a->b', 'curve', from, to, { [arrowMidKey('a->b')]: { dx: 15, dy: 20 } }, undefined, H, 2, 1)
    expect(route.handle).toEqual({ x: def.x + 30, y: def.y + 20 })
    if (route.shape !== 'curve') return
    const mid = curveMidpoint(from, to, route.curve)
    expect(Math.hypot(mid.x - route.handle.x, mid.y - route.handle.y)).toBeLessThan(0.5)
  })

  it('reads an old file\'s bend-point nudge as half as far for the handle', () => {
    const def = curveMidpoint(from, to, defaultArrowCurve(from, to, H))
    const route = resolveConnectorRoute('a->b', 'curve', from, to, { 'a->b': { dx: 20, dy: 40 } }, undefined, H)
    expect(route.handle.x).toBeCloseTo(def.x + 10, 6)
    expect(route.handle.y).toBeCloseTo(def.y + 20, 6)
  })

  it('keeps the bare id for a square connector\'s bus point', () => {
    const def = defaultElbowBusPoint(from, to)
    const route = resolveConnectorRoute('a->b', 'square', from, to, { 'a->b': { dx: 5, dy: 9 } }, undefined, H)
    expect(route).toEqual({ shape: 'square', bend: { x: def.x + 5, y: def.y + 9 }, handle: { x: def.x + 5, y: def.y + 9 }, handleKey: 'a->b' })
  })

  it('names the old key a curve handle supersedes', () => {
    expect(supersededArrowKey(arrowMidKey('a->b'))).toBe('a->b')
    expect(supersededArrowKey(arrowEndKey('a->b', 'to'))).toBeUndefined()
  })
})

describe('arrowAnchor', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const find = (l: ReturnType<typeof layoutTree>, label: string) => [...l.nodesByPath.values()].find((n) => n.node.label[0]?.text === label)!
  const subtree = (n: LayoutNode): LayoutNode[] => [n, ...n.children.flatMap(subtree)]
  const boxMiddle = (n: LayoutNode) => {
    const nodes = subtree(n)
    return (Math.min(...nodes.map((d) => d.x - d.width / 2)) + Math.max(...nodes.map((d) => d.x + d.width / 2))) / 2
  }
  const textEdges = (n: LayoutNode) => {
    const w = opts.measureText(n.node.label[0].text, opts.fontSize)
    return { left: n.x - w / 2, right: n.x + w / 2 }
  }

  it('ends under the middle of a phrase whose middle falls between two words', () => {
    const l = layoutTree(parseTree('[XP [Y aaaaaaaa] [Z bbbbbbbb]]'), opts)
    const a = arrowAnchor(find(l, 'XP').node.path, l, {}, opts)
    expect(a.x).toBeCloseTo(boxMiddle(find(l, 'XP')), 6)
    expect(a.y).toBe(nodeGeometry(find(l, 'aaaaaaaa').y, opts).labelY + 4 + opts.fontSize * 0.5)
  })

  it('moves into the nearer gap when the middle runs through a word', () => {
    const l = layoutTree(parseTree(`[TP [DP~1 her [D' D [NP picture [PP of [DP the boys]]]]] [TP you [VP like t~1]]]`), opts)
    const dp = l.nodesByPath.get('0-0')!
    const of = find(l, 'of')
    // The DP's middle runs through "of", so the end sits beside it.
    expect(textEdges(of).left).toBeLessThan(boxMiddle(dp))
    expect(textEdges(of).right).toBeGreaterThan(boxMiddle(dp))
    const a = arrowAnchor('0-0', l, {}, opts)
    expect(a.x < textEdges(of).left || a.x > textEdges(of).right).toBe(true)
    expect(a.y).toBeGreaterThanOrEqual(nodeGeometry(of.y, opts).labelY + 4 + opts.fontSize * 0.5)
  })

  it('moves right when no gap lies to the left', () => {
    const l = layoutTree(parseTree('[XP wwwwwwwwwwwwwwwwwwwwwwwwwwww [YP a b]]'), opts)
    const xp = find(l, 'XP')
    const word = find(l, 'wwwwwwwwwwwwwwwwwwwwwwwwwwww')
    expect(textEdges(word).right).toBeGreaterThan(boxMiddle(xp))
    const a = arrowAnchor(xp.node.path, l, {}, opts)
    expect(a.x).toBeGreaterThan(textEdges(word).right)
    expect(a.x).toBeLessThan(textEdges(find(l, 'a')).left)
    expect(a.y).toBe(nodeGeometry(find(l, 'a').y, opts).labelY + 4 + opts.fontSize * 0.5)
  })

  it('moves into the nearer of the two gaps', () => {
    const l = layoutTree(parseTree('[XP [Y a] [Z bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb] [W c]]'), opts)
    const xp = find(l, 'XP')
    const long = find(l, 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb')
    const mid = boxMiddle(xp)
    expect(textEdges(long).left).toBeLessThan(mid)
    const a = arrowAnchor(xp.node.path, l, {}, opts)
    const nearerLeft = mid - textEdges(long).left <= textEdges(long).right - mid
    if (nearerLeft) expect(a.x).toBeLessThan(textEdges(long).left)
    else expect(a.x).toBeGreaterThan(textEdges(long).right)
  })

  it('ends right under the middle of a triangle', () => {
    const l = layoutTree(parseTree("[TP [DP! her picture of the boys] [T' T VP]]"), opts)
    const dp = find(l, 'DP')
    const a = arrowAnchor(dp.node.path, l, {}, opts)
    expect(a.x).toBeCloseTo(dp.x, 6)
    expect(a.y).toBe(triangleGeometry(dp, dp.y, opts).yieldTextY + 4 + opts.fontSize * 0.5)
  })

  it('anchors a plain leaf 7px under its own label', () => {
    const l = layoutTree(parseTree("[CP [DP~1 what] [C' did [VP see t~1]]]"), opts)
    const t = find(l, 't')
    const a = arrowAnchor(t.node.path, l, {}, opts)
    expect(a.x).toBeCloseTo(t.x, 5)
    expect(a.y).toBe(nodeGeometry(t.y, opts).labelY + 7)
  })
})

describe('clearCurve', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const layout = layoutTree(
    parseTree(String.raw`[TP [DP~1 their [D' D [NP destruction [PP! of the city]]]] [vP v [VP seemed [TP to [vP t~1 [v' v [VP surprise John]]]]]]]`),
    opts,
  )
  const find = (label: string) => [...layout.nodesByPath.values()].find((n) => n.node.label[0]?.text === label)!
  const obstacles = connectorObstacles(layout, {}, opts)
  const from = arrowAnchor(find('t').node.path, layout, {}, opts)
  const to = arrowAnchor(find('DP').node.path, layout, {}, opts)

  it('finds a curve for the movement arrow that crosses no label', () => {
    const curve = clearCurve(from, to, obstacles, layout.height)
    for (const p of curvePoints(from, to, curve)) {
      if (Math.hypot(p.x - from.x, p.y - from.y) < 8 || Math.hypot(p.x - to.x, p.y - to.y) < 8) continue
      for (const b of obstacles.boxes) expect(p.x > b.x1 && p.x < b.x2 && p.y > b.y1 && p.y < b.y2).toBe(false)
    }
  })

  it('keeps the plain default when nothing is in the way', () => {
    expect(clearCurve(from, to, { boxes: [], segments: [] }, layout.height)).toEqual(defaultArrowCurve(from, to, layout.height))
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

describe('the arrow curve', () => {
  const turnOver = (pts: Point[], i0: number, i1: number) => {
    let turn = 0
    for (let i = i0 + 1; i < i1; i++) {
      let d = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x) - Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x)
      while (d > Math.PI) d -= 2 * Math.PI
      while (d < -Math.PI) d += 2 * Math.PI
      turn += d
    }
    return turn
  }
  const from = { x: 0, y: 100 }
  const to = { x: 200, y: 60 }

  it('runs from one end to the other, turning by theta in all', () => {
    const pts = curvePoints(from, to, { theta: 2, lambda: 0.2 }, 400)
    expect(pts[0]).toEqual(from)
    expect(pts[pts.length - 1].x).toBeCloseTo(to.x, 6)
    expect(pts[pts.length - 1].y).toBeCloseTo(to.y, 6)
    expect(turnOver(pts, 0, 400)).toBeCloseTo(2, 1)
  })

  it('leaves its start almost straight and bends more towards its end', () => {
    const pts = curvePoints(from, to, { theta: 3, lambda: 0.3 }, 400)
    expect(Math.abs(turnOver(pts, 0, 20))).toBeLessThan(Math.abs(turnOver(pts, 380, 400)) / 4)
  })

  it('is a circular arc when lambda is 0', () => {
    const pts = curvePoints(from, to, { theta: 2.5, lambda: 0 }, 400)
    const [a, b, c] = [pts[0], pts[200], pts[400]]
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
    const sq = (p: Point) => p.x * p.x + p.y * p.y
    const ox = (sq(a) * (b.y - c.y) + sq(b) * (c.y - a.y) + sq(c) * (a.y - b.y)) / d
    const oy = (sq(a) * (c.x - b.x) + sq(b) * (a.x - c.x) + sq(c) * (b.x - a.x)) / d
    const r = Math.hypot(a.x - ox, a.y - oy)
    for (const p of pts) expect(Math.abs(Math.hypot(p.x - ox, p.y - oy) - r)).toBeLessThan(0.5)
  })

  it('is written as cubic pieces that follow it closely', () => {
    for (const curve of [{ theta: 4.2, lambda: 0.3 }, { theta: -1.2, lambda: 0.1 }, { theta: 0, lambda: 0.15 }]) {
      const pts = curvePoints(from, to, curve, 2000)
      const segments = curveSegments(from, to, curve)
      expect(segments.length).toBeGreaterThanOrEqual(Math.max(2, Math.ceil(Math.abs(curve.theta) / (Math.PI / 4))))
      expect(segments[segments.length - 1].to).toEqual(to)
      let start = from
      for (const { c1, c2, to: end } of segments) {
        for (let i = 0; i <= 10; i++) {
          const t = i / 10
          const u = 1 - t
          const p = { x: u ** 3 * start.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * end.x, y: u ** 3 * start.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * end.y }
          expect(Math.min(...pts.map((q) => Math.hypot(q.x - p.x, q.y - p.y)))).toBeLessThan(1)
        }
        start = end
      }
    }
  })

  it('takes lambda from its length over the tree\'s height, at most 0.3', () => {
    expect(autoLambda(100, 400)).toBeCloseTo(0.0625, 6)
    expect(autoLambda(240, 400)).toBeCloseTo(0.15, 6)
    expect(autoLambda(600, 400)).toBe(0.3)
  })

  it('fits a curve through a dragged handle', () => {
    const known = { theta: 2.4, lambda: 0.4 }
    const target = curveMidpoint(from, to, known)
    const fitted = fitCurveThrough(from, to, target, { theta: 1, lambda: 0.15 })
    const mid = curveMidpoint(from, to, fitted)
    expect(Math.hypot(mid.x - target.x, mid.y - target.y)).toBeLessThan(0.5)
  })
})

describe('movement arrow round a phrase whose terminals do not line up', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const tree = parseTree(`[TP [DP~1 her [D' D [NP picture [PP of [DP the boys]]]]] [TP you [VP like t~1]]]`)
  const layout = layoutTree(tree, opts)
  const connectors = detectConnectors(tree)
  const find = (label: string) => [...layout.nodesByPath.values()].find((n) => n.node.label[0]?.text === label)!
  const obstacles = connectorObstacles(layout, {}, opts)
  const from = arrowAnchor(find('t').node.path, layout, {}, opts)
  const to = arrowAnchor('0-0', layout, {}, opts) // the moved (outer) DP
  const route = resolveConnectorRoute(connectors[0].id, 'curve', from, to, {}, obstacles, layout.height)
  const pts = routeSamples(from, to, route)

  it('goes round under the PP instead of crossing its branches', () => {
    for (const p of pts) {
      if (Math.hypot(p.x - from.x, p.y - from.y) < 8 || Math.hypot(p.x - to.x, p.y - to.y) < 8) continue
      for (const b of obstacles.boxes) expect(p.x > b.x1 && p.x < b.x2 && p.y > b.y1 && p.y < b.y2).toBe(false)
    }
    // It reaches below the lowest words ("the boys"), and leaves t heading down-right.
    expect(Math.max(...pts.map((p) => p.y))).toBeGreaterThan(Math.max(...obstacles.boxes.map((b) => b.y2)))
    expect(pts[3].x).toBeGreaterThan(from.x)
    expect(pts[3].y).toBeGreaterThan(from.y)
  })

  it('grows the figure to hold the arrow', () => {
    const e = figureExtent(layout, connectors, opts, {}, new Map(), {})
    expect(e.maxY).toBeGreaterThanOrEqual(Math.max(...pts.map((p) => p.y)))
    expect(e.minX).toBeLessThanOrEqual(Math.min(...pts.map((p) => p.x)))
    expect(e.maxX).toBeGreaterThanOrEqual(Math.max(...pts.map((p) => p.x)))
  })
})

describe('arrowDrawings / figureBounds (dendrograph-core)', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const tree = parseTree(`[TP [DP~1 her [D' D [NP picture [PP of [DP the boys]]]]] [TP you [VP like t~1]]]`)
  const layout = layoutTree(tree, opts)
  const connectors = detectConnectors(tree)

  it('draws each arrow as the app does with nothing dragged', () => {
    const [drawing] = arrowDrawings(layout, connectors, { measureText: approximateMeasureText })
    const { from, to } = connectorEnds(connectors[0], layout, {}, opts, {})
    const route = resolveConnectorRoute(connectors[0].id, 'curve', from, to, {}, connectorObstacles(layout, {}, opts), layout.height)
    expect(drawing.from).toEqual(from)
    expect(drawing.to).toEqual(to)
    expect(route.shape === 'curve' && drawing.d).toBe(route.shape === 'curve' && curvePathData(from, to, route.curve))
    expect(drawing.style).toMatchObject({ shape: 'curve', headTo: 'arrow', headFrom: 'none' })
  })

  it('draws a square connector as three straight legs', () => {
    const doc = parseDocument(`${'[S [A a~1] [B b~1]]'}\n\\linestyle[square, arrow, none, 1pt, solid]{1}`)
    const l = layoutTree(doc.tree, opts)
    const [drawing] = arrowDrawings(l, detectConnectors(doc.tree), opts, doc.lineStyles)
    expect(drawing.d).toMatch(/^M [\d.,-]+ L [\d.,-]+ L [\d.,-]+ L [\d.,-]+$/)
  })

  it('gives the box of the tree and its arrows', () => {
    expect(figureBounds(layout, connectors, { measureText: approximateMeasureText })).toEqual(figureExtent(layout, connectors, opts, {}, new Map(), {}))
    expect(figureBounds(layout, [], opts)).toEqual({ minX: 0, minY: 0, maxX: layout.width, maxY: layout.height })
  })
})

describe('houseShape', () => {
  it('stands level over points the apex is off the middle of, passing over every one', () => {
    const apex = { x: 10, y: 0 }
    const pts = [{ x: 0, y: 10 }, { x: 40, y: 30 }, { x: 40, y: 50 }, { x: 0, y: 50 }]
    const h = houseShape(apex, pts)
    expect(h).toEqual([apex, { x: 40, y: 10 }, { x: 40, y: 50 }, { x: 0, y: 50 }, { x: 0, y: 10 }])
  })
})

describe('placeConnectors', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const code = [
    "[~1 [~2 which_{[\\it{q}]}`q~3 [! book]] [~4 C_{[\\it{q}]}`q~5 [! ... [ read [~6 which_{\\[\\it{q}\\]} [! book]]] ...]]]",
    '\\treesize[33%]',
    '\\linestyle[shape=square, width=2pt]{2}{6}',
    '\\linestyle[shape=square, from=arrow, type=dotted, label="=", labelpos=on]{q}',
  ].join('\n')
  const doc = parseDocument(code)
  const sy = doc.treeSize.height ?? 1
  const layout = layoutTree(doc.tree, { ...opts, scaleY: sy })
  const connectors = detectConnectors(doc.tree)
  const solid = (adj = {}) => placeConnectors(connectors, layout, {}, opts, doc.lineStyles, adj, 1, sy).find((p) => p.style.lineType === 'solid')!

  it('lifts an arrow end that another line runs through, by less than a line', () => {
    const p = solid()
    const base = connectorEnds(p.connector, layout, {}, opts, {}, 1, sy).to
    expect(p.to.x).toBe(base.x)
    expect(p.to.y).toBeLessThan(base.y)
    expect(p.to.y).toBeGreaterThanOrEqual(base.y - opts.fontSize)
  })

  it('leaves an end the user has dragged where it was put', () => {
    const id = solid().connector.id
    const base = connectorEnds(solid().connector, layout, {}, opts, {}, 1, sy).to
    const adj = { [arrowEndKey(id, 'to')]: { dx: 0, dy: 0.001 } }
    expect(solid(adj).to.y).toBeCloseTo(base.y + 0.001 * sy, 6)
  })

  it('moves a square bus that crosses the shaft within an arrowhead length of the head', () => {
    const p = solid()
    const dotted = placeConnectors(connectors, layout, {}, opts, doc.lineStyles, {}, 1, sy).find((c) => c.style.lineType === 'dotted')!
    if (dotted.route.shape !== 'square') throw new Error('square expected')
    const head = arrowheadSize(p.style.widthPx)
    const headBase = p.to.y + 0.8 * head
    expect(dotted.route.bend.y - headBase).toBeGreaterThanOrEqual(head)
    expect(dotted.bendShift?.y).toBeGreaterThan(0)
  })

  it('leaves a bus the user has bent alone', () => {
    const dotted = placeConnectors(connectors, layout, {}, opts, doc.lineStyles, {}, 1, sy).find((c) => c.style.lineType === 'dotted')!
    const bent = placeConnectors(connectors, layout, {}, opts, doc.lineStyles, { [dotted.connector.id]: { dx: 0, dy: 0 } }, 1, sy).find((c) => c.style.lineType === 'dotted')!
    expect(bent.bendShift).toBeUndefined()
  })
})

describe('a phrase under a roof', () => {
  const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
  const tree = parseDocument('[CP C [! ... [ read [NP which book]] ...]]').tree
  const layout = layoutTree(tree, opts)
  const roof = [...layout.nodesByPath.values()].find((n) => n.node.roof)!
  const phrase = roof.children[1]

  it('keeps clear of the roof by the same gap however short the rows are', () => {
    for (const sy of [1, 0.33]) {
      const base = roofGeometry(roof, {}, opts, 1, sy).left.y
      expect(resolvePos(phrase, {}, 1, sy).y - base).toBeCloseTo(0.6 * opts.fontSize, 6)
    }
  })

  it('leaves its branches room', () => {
    const y = resolvePos(phrase, {}, 1, 0.05).y
    expect(resolvePos(phrase.children[0], {}, 1, 0.05).y).toBeGreaterThan(y)
  })

  it('has the words beside it clear of its branches, at whatever height they cross', () => {
    for (const sy of [1, 0.33]) {
      const l = layoutTree(tree, { ...opts, scaleY: sy })
      const r = [...l.nodesByPath.values()].find((n) => n.node.roof)!
      const [left, p, right] = r.children
      const at = (a: { x: number; y: number }, b: { x: number; y: number }, y: number) => a.x + ((b.x - a.x) * (Math.min(Math.max(y, a.y), b.y) - a.y)) / (b.y - a.y)
      const top = resolvePos(p, {}, 1, sy)
      const bottom = (n: typeof left) => resolvePos(n, {}, 1, sy).y + 1.25 * opts.fontSize
      const word = () => opts.measureText('...', opts.fontSize) / 2
      expect(left.x + word()).toBeLessThanOrEqual(at(top, resolvePos(p.children[0], {}, 1, sy), bottom(left)))
      expect(right.x - word()).toBeGreaterThanOrEqual(at(top, resolvePos(p.children[1], {}, 1, sy), bottom(right)))
    }
  })

  it('lets the words beside it come closer than its branches spread', () => {
    const [left] = roof.children
    expect(left.x + left.width / 2).toBeGreaterThan(phrase.children[0].x)
  })
})
