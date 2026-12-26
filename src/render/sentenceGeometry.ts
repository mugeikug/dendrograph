import type { LayoutOptions, LayoutResult } from '../core/layout'
import { resolveLineStyle, type LineStyleSpec } from '../core/lineStyle'
import type { Connector } from '../core/movement'
import { arrowEndKey, arrowMidKey, namedPart, type Adjustments, type ArrowAdjustments, type ConnectorRoute, type PlacedConnector, type Point } from './geometry'
import { LABEL_GAP, lineLabelHeight } from './lineLabel'
import type { PathCommand } from './pathGeometry'

/** The lines of a sentence (`parseSentence`), under its words or over them (`side=`),
 *  between the parts named alike (user's choice, 2026-12-25):
 *  - `curve`: an arc through the middle of either part (halfway across it, and halfway
 *    up the band its letters take), drawn from where it crosses the line just below the
 *    letters (above them: just over their tops) to where it crosses it again. A short
 *    one is a circular arc of 90°; where that would sink deeper than `ARC_MAX_LINES`
 *    lines below the letters, it is an elliptical one, as deep as that, that still
 *    leaves either end at 45°, as the circle does: longer lines only flatten at the
 *    bottom. That fixes the ellipse (see `arcCommands`).
 *  - `square` / `rounded`: down from either part and across, `SQUARE_DEPTH` below the
 *    letters, the corners rounded for `rounded`.
 *  A line that spans another on the same side goes `STACK_GAP` deeper than it. Dragging
 *  the middle handle up or down makes a line shallower or deeper. */
export function placeSentenceConnectors(
  connectors: Connector[],
  layout: LayoutResult,
  adjustments: Adjustments,
  opts: LayoutOptions,
  lineStyles: Map<string, LineStyleSpec>,
  arrowAdjustments: ArrowAdjustments,
  scaleX = 1,
  scaleY = 1,
): PlacedConnector[] {
  const f = opts.fontSize
  const ends = connectors.map((connector) => {
    const style = resolveLineStyle(connector.tag, lineStyles, opts.branchWidthPt, opts.fontSize)
    const sign = style.side === 'above' ? -1 : 1
    const end = (which: 'from' | 'to') => {
      const path = which === 'from' ? connector.fromPath : connector.toPath
      const anchor = which === 'from' ? connector.fromAnchor : connector.toAnchor
      const occurrence = (which === 'from' ? connector.fromOccurrence : connector.toOccurrence) ?? 0
      const part = anchor !== undefined ? namedPart(path, anchor, layout, adjustments, opts, scaleX, scaleY, occurrence) : undefined
      const n = layout.nodesByPath.get(path)
      const fallback = n ? { x: n.x * scaleX, baseline: n.y * scaleY + f, sub: false, sup: false } : { x: 0, baseline: f, sub: false, sup: false }
      const p = part ?? fallback
      const adj = arrowAdjustments[arrowEndKey(connector.id, which)]
      const x = p.x + (adj?.dx ?? 0) * scaleX
      const baseline = p.baseline + (adj?.dy ?? 0) * scaleY
      // How far from the middle of the letters' band the line comes out of the words.
      const out = sign > 0 ? BELOW_LETTERS * f + (p.sub ? SUB_DROP * f : 0) + MIDDLE * f : ABOVE_LETTERS * f + (p.sup ? SUP_RISE * f : 0) - MIDDLE * f
      return { x, middle: baseline - MIDDLE * f, out }
    }
    return { connector, style, sign, from: end('from'), to: end('to') }
  })

  // How deep each line goes below the middle of the letters (above, for `above`), and
  // for an arc how far below it the chord between its ends lies: on it, unless the two
  // parts are so close that a 90° arc through it would hardly come out of the words;
  // then where it comes out of them, so that the arc shows whole and still turns no
  // more than 90° (user's choice, 2026-12-25). A label between the line and the words
  // (or on the line) makes room for itself there.
  const shapes = ends.map(({ style, sign, from, to }) => {
    const out = Math.max(from.out, to.out)
    const label = style.label
    const h = label ? lineLabelHeight(label.segments, opts) : 0
    const room = !label ? 0 : label.position === 'on' ? h / 2 + LABEL_GAP : label.position !== (sign > 0 ? 'below' : 'above') ? h + 2 * LABEL_GAP : 0
    const least = out + Math.max(MIN_ARC_SHOW * f, room)
    if (style.shape !== 'curve') return { depth: Math.max(out + SQUARE_DEPTH * f, least), chord: 0, least }
    const quarter = QUARTER_CIRCLE * (Math.abs(to.x - from.x) / 2)
    const depth = Math.min(quarter, out + ARC_MAX_LINES * LINE * f)
    if (depth >= least) return { depth, chord: 0, least }
    if (room === 0) return { depth: out + quarter, chord: out, least: out + 1 }
    return { depth: least, chord: 0, least }
  })
  const depths = shapes.map((s) => s.depth)
  // A line spanning another on its side goes deeper than it, shortest first.
  const order = ends.map((_, i) => i).sort((a, b) => Math.abs(ends[a].to.x - ends[a].from.x) - Math.abs(ends[b].to.x - ends[b].from.x))
  const span = (i: number) => [Math.min(ends[i].from.x, ends[i].to.x), Math.max(ends[i].from.x, ends[i].to.x)]
  const placedSoFar: number[] = []
  for (const i of order) {
    const [l, r] = span(i)
    for (const j of placedSoFar) {
      const [lj, rj] = span(j)
      // (Only on the same line of a sentence split by `\newline`.)
      const sameLine = ends[j].connector.fromPath === ends[i].connector.fromPath
      if (sameLine && ends[j].sign === ends[i].sign && Math.min(r, rj) - Math.max(l, lj) > 0) depths[i] = Math.max(depths[i], depths[j] + STACK_GAP * f)
    }
    placedSoFar.push(i)
  }

  return ends.map(({ connector, style, sign, from, to }, i) => {
    const square = style.shape !== 'curve'
    const handleKey = square ? connector.id : arrowMidKey(connector.id)
    const drag = arrowAdjustments[handleKey]?.dy ?? 0
    const middle = (from.middle + to.middle) / 2
    const out = Math.max(from.out, to.out)
    const { chord, least } = shapes[i]
    const depth = Math.max(least, depths[i] + sign * drag * scaleY)
    if (square) {
      const start = { x: from.x, y: from.middle + sign * from.out }
      const end = { x: to.x, y: to.middle + sign * to.out }
      const bend = { x: (from.x + to.x) / 2, y: middle + sign * depth }
      const route: ConnectorRoute = { shape: 'square', bend, handle: bend, handleKey, ...(style.shape === 'rounded' && { rounded: ROUNDED * f }) }
      return { connector, from: start, to: end, style, route }
    }
    const arc = (chord === 0 && steepArc(from.x, to.x, middle, depth, out, sign, f)) || arcCommands(from.x, to.x, middle + sign * chord, depth - chord, out - chord, sign)
    const route: ConnectorRoute = { shape: 'arc', commands: arc.commands, handle: arc.bottom, handleKey }
    return { connector, from: arc.from, to: arc.to, style, route }
  })
}

/** A long arc, past where the circular one would sink deeper than `ARC_MAX_LINES`:
 *  one that comes out of the words more steeply the longer it is (user's request,
 *  2026-12-25). Where it starts to apply, it is that circular arc, cut where it comes out
 *  of the words; its slope there, and how far in from the middle of the part it is, are
 *  the starting values. Longer, the angle grows slowly at first and then faster (with the
 *  square of the length past the start), up to `MAX_END_ANGLE` at `RAMP_END` times the
 *  starting length; the arc comes out as much nearer the middle of either part as it is
 *  steeper. Undefined for a shorter arc, or one dragged too deep for so steep a start. */
function steepArc(xFrom: number, xTo: number, middle: number, depth: number, out: number, sign: number, f: number): ReturnType<typeof arcCommands> | undefined {
  const a = Math.abs(xTo - xFrom) / 2
  const cap = out + ARC_MAX_LINES * LINE * f
  const a0 = cap / QUARTER_CIRCLE
  if (a <= a0) return undefined
  const R0 = (a0 * a0 + cap * cap) / (2 * cap)
  const t0 = Math.asin(Math.min(1, (out + R0 - cap) / R0))
  const phi0 = Math.PI / 2 - t0
  const inset0 = a0 - R0 * Math.cos(t0)
  const g = Math.min(1, (a - a0) / ((RAMP_END - 1) * a0)) ** 2
  const phi = phi0 + Math.max(0, (MAX_END_ANGLE * Math.PI) / 180 - phi0) * g
  const inset = (inset0 * Math.tan(phi0)) / Math.tan(phi)
  return steepArcCommands(xFrom, xTo, middle + sign * out, a - inset, depth - out, Math.tan(phi), sign)
}

/** The steepest a long arc comes out of the words, in degrees, and how many times the
 *  length where it starts to steepen it gets there. */
const MAX_END_ANGLE = 75
const RAMP_END = 4

/** The middle of the letters' band, above the baseline, in font sizes. */
const MIDDLE = 0.3
/** Where a line comes out of the words: this far below the baseline (clear of the
 *  descenders), or above it (over the tops of the letters), in font sizes; further for a
 *  part with a sub- or superscript in it. */
const BELOW_LETTERS = 0.22
const SUB_DROP = 0.28
const ABOVE_LETTERS = 0.85
const SUP_RISE = 0.3
/** A text line, in font sizes, and the deepest an arc goes below where it comes out of
 *  the words, in lines (user's choice, 2026-12-25: one to one and a half). */
const LINE = 1.2
const ARC_MAX_LINES = 1.25
/** The angle an arc leaves its ends at, from the level, in degrees, and its slope; and
 *  how deep the circular arc that does so goes, over half its chord. */
const END_ANGLE = 45
const END_SLOPE = Math.tan((END_ANGLE * Math.PI) / 180)
const QUARTER_CIRCLE = (Math.sqrt(1 + END_SLOPE * END_SLOPE) - 1) / END_SLOPE
/** The least a line goes below where it comes out of the words, in font sizes: two
 *  parts closer than that takes for a 90° arc through the middle of their letters are
 *  joined by one from where it comes out instead. */
const MIN_ARC_SHOW = 0.3
/** How far below the words a square line runs, how much deeper one spanning another
 *  goes, and how far its corners are rounded (`rounded`), in font sizes. */
const SQUARE_DEPTH = 0.6
const STACK_GAP = 0.45
const ROUNDED = 0.3

/** The arc from `xFrom` to `xTo` through the points `middle` (y) at either end, `depth`
 *  past them at the deepest (downward for `sign` 1, upward for -1), cut where it crosses
 *  `out` past them. Up to `QUARTER_CIRCLE` times half the chord deep, it is the
 *  ellipse (axes upright and level) that leaves both ends at `END_ANGLE`, as the
 *  circular arc that deep does: with half-chord a, depth d, and the centre h short of
 *  the ends, the slope there is B²a / (A²h) = s and the ends lie on it, so
 *  h = d² / (s·a − 2d), B = h + d, A² = B²a / (s·h). Deeper than that (dragged, or
 *  spanning others), it is the circular arc through both ends that deep. */
export function arcCommands(xFrom: number, xTo: number, middle: number, depth: number, out: number, sign: number): { commands: PathCommand[]; from: Point; to: Point; bottom: Point } {
  const a = Math.max(1, Math.abs(xTo - xFrom) / 2)
  const xm = (xFrom + xTo) / 2
  let h: number
  let A: number
  let B: number
  if (depth <= QUARTER_CIRCLE * a) {
    h = (depth * depth) / (END_SLOPE * a - 2 * depth)
    B = h + depth
    A = Math.sqrt((B * B * a) / (END_SLOPE * h))
  } else {
    const R = (a * a + depth * depth) / (2 * depth)
    h = R - depth
    A = B = R
  }
  return ellipseArc(xFrom, xTo, xm, middle, A, B, h, out, sign)
}

/** The arc that crosses the line `yCut` `u` either side of the middle of `xFrom` and
 *  `xTo` at the slope `t` (to the level), and goes `v` past it at the deepest: the
 *  ellipse (axes upright and level) through those points with that slope there. With the
 *  centre B − v short of the line, the slope there is v(2B − v) / (u(B − v)) = t, so
 *  B = v(tu − v) / (tu − 2v) and A = uB / √(2Bv − v²). Undefined if no such ellipse turns
 *  back there (tu ≤ 2v: too deep for so steep a start). */
export function steepArcCommands(xFrom: number, xTo: number, yCut: number, u: number, v: number, t: number, sign: number): ReturnType<typeof arcCommands> | undefined {
  if (!(u > 0 && v > 0) || t * u <= 2.02 * v) return undefined
  const B = (v * (t * u - v)) / (t * u - 2 * v)
  const A = (u * B) / Math.sqrt(2 * B * v - v * v)
  return ellipseArc(xFrom, xTo, (xFrom + xTo) / 2, yCut, A, B, B - v, 0, sign)
}

/** The ellipse with semi-axes `A` (level) and `B` (upright), centred at `xm` and `h`
 *  short of `middle` (above it for `sign` 1), from `xFrom`'s side to `xTo`'s, cut where
 *  it crosses `out` past `middle`, as cubic pieces of up to 90° each. */
function ellipseArc(xFrom: number, xTo: number, xm: number, middle: number, A: number, B: number, h: number, out: number, sign: number): { commands: PathCommand[]; from: Point; to: Point; bottom: Point } {
  // t runs round the ellipse: 0 on the right, π/2 at the deepest point.
  const P = (t: number): Point => ({ x: xm + A * Math.cos(t), y: middle + sign * (-h + B * Math.sin(t)) })
  const dP = (t: number): Point => ({ x: -A * Math.sin(t), y: sign * B * Math.cos(t) })
  const right = Math.asin(Math.min(1, Math.max(-1, (out + h) / B)))
  const left = Math.PI - right
  const [t0, t1] = xFrom <= xTo ? [left, right] : [right, left]
  const pieces = Math.max(1, Math.ceil(Math.abs(t1 - t0) / (Math.PI / 2)))
  const commands: PathCommand[] = [{ op: 'M', to: P(t0) }]
  for (let i = 0; i < pieces; i++) {
    const ta = t0 + ((t1 - t0) * i) / pieces
    const tb = t0 + ((t1 - t0) * (i + 1)) / pieces
    const k = (4 / 3) * Math.tan((tb - ta) / 4)
    const pa = P(ta)
    const pb = P(tb)
    const da = dP(ta)
    const db = dP(tb)
    commands.push({ op: 'C', c1: { x: pa.x + k * da.x, y: pa.y + k * da.y }, c2: { x: pb.x - k * db.x, y: pb.y - k * db.y }, to: pb })
  }
  return { commands, from: P(t0), to: P(t1), bottom: P(Math.PI / 2) }
}
