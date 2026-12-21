import { describe, expect, it } from 'vitest'
import { parseDocument } from '../core/parser'
import { defaultLayoutOptions, layoutTree } from '../core/layout'
import { ptToPx } from '../core/lineStyle'
import { branchStartY, resolvePos, type Point } from './geometry'
import { commandsPathData, markerReach, pathDrawings, runCommands } from './pathGeometry'

const opts = defaultLayoutOptions

function draw(code: string) {
  const { tree } = parseDocument(code)
  const layout = layoutTree(tree, opts)
  return { layout, drawings: pathDrawings(layout, opts) }
}

/** Distance from `p` to the line through `a` and `b`, with its sign telling the side. */
function signedDistance(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x
  const vy = b.y - a.y
  return ((p.x - a.x) * vy - (p.y - a.y) * vx) / Math.hypot(vx, vy)
}

describe('pathDrawings', () => {
  it('runs alongside the branch, offset away from it on the upper side', () => {
    const { layout, drawings } = draw('[~a [~b b] c]\n\\path[to=none]{b}{a}')
    const top = layout.nodesByPath.get('0')!
    const child = layout.nodesByPath.get('0-0')!
    const a = { x: resolvePos(top, {}).x, y: branchStartY(top, top.y, opts) }
    const b = resolvePos(child, {})
    const [run] = drawings[0].runs
    expect(drawings[0].runs).toHaveLength(1)
    for (const p of run) expect(Math.abs(signedDistance(p, a, b))).toBeCloseTo(ptToPx(4), 5)
    // Above the branch: the line is higher than the branch at the same x.
    const atX = a.y + ((run[0].x - a.x) * (b.y - a.y)) / (b.x - a.x)
    expect(run[0].y).toBeLessThan(atX)
    // It starts at the top node's level and ends at the lower node's top.
    expect(run[0].y).toBeCloseTo(a.y, 5)
    expect(run[run.length - 1].y).toBeCloseTo(b.y, 5)
  })

  it('stops at a label and starts again below it', () => {
    const { layout, drawings } = draw('[A~a [B [C~c c]]]\n\\path[to=none]{c}{a}')
    const B = layout.nodesByPath.get('0-0')!
    expect(drawings[0].runs).toHaveLength(2)
    expect(drawings[0].runs[0].at(-1)!.y).toBeCloseTo(B.y, 5)
    expect(drawings[0].runs[1][0].y).toBeCloseTo(branchStartY(B, B.y, opts), 5)
  })

  it('turns a corner at a node with no label', () => {
    const { drawings } = draw('[~a [~m [~c c] d e] f]\n\\path[to=none]{c}{a}')
    expect(drawings[0].runs).toHaveLength(1)
    expect(drawings[0].runs[0]).toHaveLength(3)
    // Straight on, the line has no corner at all.
    expect(draw('[~a [~m [~c c] d] e]\n\\path[to=none]{c}{a}').drawings[0].runs[0]).toHaveLength(3)
  })

  it('joins two pieces meeting at a node with no label', () => {
    const { drawings } = draw('[~a [~m [~c c] d e] f]\n\\path[to=none]{m}{a}\n\\path[to=none, type=dashed]{c}{m}')
    expect(drawings[0].runs[0].at(-1)).toEqual(drawings[1].runs[0][0])
    // The same corner as one path through m would turn.
    expect(drawings[1].runs[0][0]).toEqual(draw('[~a [~m [~c c] d e] f]\n\\path[to=none]{c}{a}').drawings[0].runs[0][1])
    // ...and two starting at the same node, as a search going both ways from the root.
    const both = draw('[~r [~x x] [~y y]]\n\\path[to=none]{x}{r}\n\\path[to=none]{y}{r}')
    expect(both.drawings[0].runs[0][0]).toEqual(both.drawings[1].runs[0][0])
    // The corner is above the root, where the two lines on the upper side meet.
    expect(both.drawings[0].runs[0][0].y).toBeLessThan(both.layout.root.y)
  })

  it('is drawn from its start to its end, going up as well as down', () => {
    const down = draw('[A~a [B~b b]]\n\\path[to=none]{b}{a}').drawings[0].runs[0]
    const up = draw('[A~a [B~b b]]\n\\path[to=none]{a}{b}').drawings[0].runs[0]
    expect(up).toEqual([...down].reverse())
  })

  it('stops short of the label by as much as the marker reaches', () => {
    const plain = draw('[A~a [B~b b]]\n\\path[to=none]{b}{a}').drawings[0]
    const arrow = draw('[A~a [B~b b]]\n\\path[to=arrow]{b}{a}').drawings[0]
    const end = plain.runs[0].at(-1)!
    const short = arrow.runs[0].at(-1)!
    expect(Math.hypot(end.x - short.x, end.y - short.y)).toBeCloseTo(markerReach('arrow', arrow.widthPx), 5)
  })
})

describe('runCommands', () => {
  it('draws a straight run as lines and a wavy one as curves that end straight', () => {
    const run = [{ x: 0, y: 0 }, { x: 60, y: 0 }]
    expect(commandsPathData(runCommands(run, false, 1))).toBe('M 0,0 L 60,0')
    const wavy = runCommands(run, true, 1)
    expect(wavy.filter((c) => c.op === 'Q').length).toBeGreaterThan(4)
    expect(wavy.at(-1)).toEqual({ op: 'L', to: { x: 60, y: 0 } })
  })
})
