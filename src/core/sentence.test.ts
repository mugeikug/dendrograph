import { describe, expect, it } from 'vitest'
import { parseDocument, parseSentence } from './parser'
import { defaultLayoutOptions, layoutTree } from './layout'
import { approximateMeasureText } from './textWidth'
import { detectConnectors } from './movement'
import { namedPart, placeConnectors, routeCommands, type Point } from '../render/geometry'
import { arcCommands } from '../render/sentenceGeometry'
import { commandSamples } from '../render/pathGeometry'
import { buildTreeShapes, layoutToOoxml } from '../export/ooxml'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }
const text = (src: string) => parseSentence(src).tree.label.map((s) => s.text).join('')

describe('parseSentence', () => {
  it('reads brackets and tildes as letters, and a run of underscores as a gap', () => {
    expect(text('What did you say [that John bought __] ~ ?')).toBe('What did you say [that John bought __] ~ ?')
    expect(parseSentence('t_{i} and __').tree.label.map((s) => s.script)).toEqual(['normal', 'sub', 'normal'])
  })

  it('takes a backslash before any symbol as that symbol', () => {
    expect(text('a\\_b \\^c \\{d\\} \\[e\\] \\~ \\# \\% \\& \\\\ \\$')).toBe('a_b ^c {d} [e] ~ # % & \\ $')
    // Spacing commands stay spaces, as in TeX.
    expect(parseSentence('a\\,b').tree.label.some((s) => s.space)).toBe(true)
  })

  it('escapes the same way in a tree', () => {
    expect(parseDocument('[S a\\_b]').tree.children[0].label.map((s) => s.text).join('')).toBe('a_b')
  })

  it('reads \\linestyle and \\fontstyle after the words, and nothing else', () => {
    const doc = parseSentence('{Can}`1 birds fly {__}`1 ?\n\\linestyle[square, above]{1}\n\\fontstyle[14pt]')
    expect(doc.lineStyles.get('1')).toEqual({ shape: 'square', side: 'above' })
    expect(doc.fontStyle.sizePt).toBe(14)
    expect(() => parseSentence('a b\n\\treesize[50%]')).toThrow(/文では使えません/)
    expect(() => parseSentence('a b\n\\path{x}{y}')).toThrow(/文では使えません/)
    expect(() => parseSentence('\\linestyle{1}')).toThrow(/文がありません/)
  })

  it('joins two parts named alike, from the later to the earlier', () => {
    const doc = parseSentence('{Can}`1 birds that fly {__}`1 swim?')
    const [c] = detectConnectors(doc.tree)
    expect(c.fromOccurrence).toBe(1)
    expect(c.toOccurrence).toBeUndefined()
    const layout = layoutTree(doc.tree, opts)
    const can = namedPart('0', '1', layout, {}, opts, 1, 1, 0)!
    const gap = namedPart('0', '1', layout, {}, opts, 1, 1, 1)!
    expect(gap.x).toBeGreaterThan(can.x)
  })
})

describe('a line in a sentence', () => {
  const doc = (src: string) => {
    const d = parseSentence(src)
    const layout = layoutTree(d.tree, opts)
    return { layout, placed: placeConnectors(detectConnectors(d.tree), layout, {}, opts, d.lineStyles, {}) }
  }
  const f = opts.fontSize

  it('runs under the words from the gap to the moved word, and over them with side=above', () => {
    const below = doc('{Can}`1 birds that fly {__}`1 swim?').placed[0]
    const baseline = below.from.y - 0.22 * f
    expect(below.from.x).toBeGreaterThan(below.to.x)
    expect(Math.max(...commandSamples(routeCommands(below.from, below.to, below.route)).map((p) => p.y))).toBeGreaterThan(baseline + f)
    const above = doc('{Can}`1 birds that fly {__}`1 swim?\n\\linestyle[side=above]{1}').placed[0]
    expect(Math.min(...commandSamples(routeCommands(above.from, above.to, above.route)).map((p) => p.y))).toBeLessThan(baseline - 1.5 * f)
  })

  it('goes deeper under a line it spans', () => {
    const { placed } = doc('{a}`x {b}`y c {d}`y {e}`x')
    const deepest = (i: number) => Math.max(...commandSamples(routeCommands(placed[i].from, placed[i].to, placed[i].route)).map((p) => p.y))
    const outer = placed.findIndex((p) => p.connector.tag === 'x')
    const inner = placed.findIndex((p) => p.connector.tag === 'y')
    expect(deepest(outer)).toBeGreaterThan(deepest(inner) + 0.4 * f)
  })

  it('joins words side by side with an arc of no more than 90°, from under their letters', () => {
    const [p] = doc('{a}`x {b}`x c').placed
    const pts = commandSamples(routeCommands(p.from, p.to, p.route), 200)
    // Level ends of a 90° arc slope at 45°: no steeper.
    const slope = (a: Point, b: Point) => Math.abs((b.y - a.y) / (b.x - a.x))
    expect(slope(pts[0], pts[1])).toBeLessThan(1.1)
    expect(slope(pts[pts.length - 2], pts[pts.length - 1])).toBeLessThan(1.1)
    expect(p.from.y).toBeCloseTo(p.to.y, 6)
  })

  it('comes out of the words more steeply the longer it is, up to 75°', () => {
    const angle = (n: number) => {
      const [p] = doc('{a}`x ' + Array.from({ length: n }, () => 'word').join(' ') + ' {b}`x').placed
      const pts = commandSamples(routeCommands(p.from, p.to, p.route), 2000)
      const depth = Math.max(...pts.map((q) => q.y)) - p.from.y
      return { deg: (Math.atan2(pts[1].y - pts[0].y, Math.abs(pts[1].x - pts[0].x)) * 180) / Math.PI, depth }
    }
    const [short, mid, long, longer] = [4, 12, 20, 40].map(angle)
    expect(mid.deg).toBeGreaterThan(short.deg + 10)
    expect(long.deg).toBeGreaterThan(mid.deg)
    expect(long.deg).toBeGreaterThan(70)
    expect(longer.deg).toBeLessThanOrEqual(75.5)
    // As deep as the cap allows, however long.
    expect(longer.depth).toBeCloseTo(short.depth, 1)
  })

  it('puts a label on the side away from the words, and makes room for one put between', () => {
    expect(parseSentence('{a}`1 b {c}`1\n\\linestyle[label=A]{1}').lineStyles.get('1')?.label?.position).toBe('below')
    expect(parseSentence('{a}`1 b {c}`1\n\\linestyle[side=above, label=A]{1}').lineStyles.get('1')?.label?.position).toBe('above')
    const bottom = (src: string) => {
      const [p] = doc(src).placed
      return Math.max(...commandSamples(routeCommands(p.from, p.to, p.route)).map((q) => q.y))
    }
    // Near words: an arc too shallow for the label until it makes room.
    const plain = bottom('{a}`1 b {c}`1')
    const inside = bottom('{a}`1 b {c}`1\n\\linestyle[label=A, labelpos=above]{1}')
    const words = doc('{a}`1 b {c}`1').placed[0].from.y
    expect(plain - words).toBeLessThan(1.1 * f)
    expect(inside - words).toBeGreaterThanOrEqual(1.1 * f + 6 - 1e-6)
  })

  it('is drawn as path shapes in Word', () => {
    const d = parseSentence('{Can}`1 birds that fly {__}`1 swim?')
    const layout = layoutTree(d.tree, opts)
    const shapes = buildTreeShapes(layout, opts, {}, detectConnectors(d.tree), d.lineStyles, {}).shapes
    expect(shapes.filter((s) => s.kind === 'path')).toHaveLength(1)
    expect(shapes.filter((s) => s.kind === 'text')).toHaveLength(1)
    expect(layoutToOoxml(layout, opts, {}, detectConnectors(d.tree), d.lineStyles, {})).toContain('<a:cubicBezTo>')
  })
})

describe('arcCommands', () => {
  const slopeAt = (pts: Point[], end: 'start' | 'end') => {
    const [a, b] = end === 'start' ? [pts[0], pts[1]] : [pts[pts.length - 2], pts[pts.length - 1]]
    return Math.abs((b.y - a.y) / (b.x - a.x))
  }

  it('is a 90° circular arc when short, through both ends', () => {
    const arc = arcCommands(0, 100, 0, (Math.SQRT2 - 1) * 50, 0, 1)
    expect(arc.bottom.y).toBeCloseTo((Math.SQRT2 - 1) * 50, 6)
    expect(arc.from.x).toBeCloseTo(0, 6)
    expect(arc.to.x).toBeCloseTo(100, 6)
    expect(slopeAt(commandSamples(arc.commands, 400), 'start')).toBeCloseTo(1, 1)
  })

  it('flattens into an ellipse when long, still leaving its ends at 45°', () => {
    const arc = arcCommands(0, 1000, 0, 30, 0, 1)
    expect(arc.bottom.y).toBeCloseTo(30, 6)
    const pts = commandSamples(arc.commands, 400)
    expect(slopeAt(pts, 'start')).toBeCloseTo(1, 1)
    expect(slopeAt(pts, 'end')).toBeCloseTo(1, 1)
  })

  it('is cut where it crosses the line out of the words', () => {
    const arc = arcCommands(0, 100, 0, 20, 5, 1)
    expect(arc.from.y).toBeCloseTo(5, 6)
    expect(arc.to.y).toBeCloseTo(5, 6)
    expect(arc.from.x).toBeGreaterThan(0)
  })
})

describe('rounded', () => {
  it('rounds a tree connector’s corners', () => {
    const d = parseDocument('[S [NP~1 he] [VP left t~1]]\n\\linestyle[rounded]{1}')
    const layout = layoutTree(d.tree, opts)
    const [p] = placeConnectors(detectConnectors(d.tree), layout, {}, opts, d.lineStyles, {})
    expect(p.route.shape).toBe('square')
    expect(routeCommands(p.from, p.to, p.route).filter((c) => c.op === 'C')).toHaveLength(2)
  })

  it('rounds a \\domain box, in Word too', () => {
    const d = parseDocument('[S [NP~a he] [VP left]]\n\\domain[rounded]{a}')
    const layout = layoutTree(d.tree, opts)
    expect(layoutToOoxml(layout, opts, {}, [], d.lineStyles, {})).toMatch(/prst="roundRect"><a:avLst><a:gd name="adj" fmla="val \d+"\/>/)
  })
})
