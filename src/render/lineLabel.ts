import { labelSides, measureLabelHeight, type LayoutOptions } from '../core/layout'
import type { LabelSegment } from '../core/treeModel'
import type { Point } from './geometry'
import type { PathCommand } from './pathGeometry'

export type LabelPosition = 'above' | 'below' | 'on'

/** A label placed on a line: the box its text takes, and the baseline to draw it on. */
export interface PlacedLabel {
  segments: LabelSegment[]
  /** Center of the text. */
  center: Point
  box: { x: number; y: number; w: number; h: number }
  /** Baseline of the text (its x is `center.x`). */
  baselineY: number
}

/** How far a label keeps off its line. */
export const LABEL_GAP = 3

/** The point at `t` (0..1) along one command starting at `p0`. */
function pointAt(p0: Point, c: PathCommand, t: number): Point {
  const u = 1 - t
  switch (c.op) {
    case 'M':
      return c.to
    case 'L':
      return { x: u * p0.x + t * c.to.x, y: u * p0.y + t * c.to.y }
    case 'Q':
      return { x: u * u * p0.x + 2 * u * t * c.c.x + t * t * c.to.x, y: u * u * p0.y + 2 * u * t * c.c.y + t * t * c.to.y }
    case 'C':
      return {
        x: u * u * u * p0.x + 3 * u * u * t * c.c1.x + 3 * u * t * t * c.c2.x + t * t * t * c.to.x,
        y: u * u * u * p0.y + 3 * u * u * t * c.c1.y + 3 * u * t * t * c.c2.y + t * t * t * c.to.y,
      }
  }
}

const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

/** The part of a command (starting at `p0`) between `t0` and `t1`, as a command of the
 *  same kind (de Casteljau). */
function subCommand(p0: Point, c: PathCommand, t0: number, t1: number): PathCommand {
  // Split at t1, keep the first half; then split that at t0 / t1, keep the second.
  const head = (q0: Point, cmd: PathCommand, t: number): PathCommand => {
    if (cmd.op === 'L' || cmd.op === 'M') return { op: cmd.op, to: lerp(q0, cmd.to, t) }
    if (cmd.op === 'Q') {
      const a = lerp(q0, cmd.c, t)
      const b = lerp(cmd.c, cmd.to, t)
      return { op: 'Q', c: a, to: lerp(a, b, t) }
    }
    const a = lerp(q0, cmd.c1, t)
    const b = lerp(cmd.c1, cmd.c2, t)
    const d = lerp(cmd.c2, cmd.to, t)
    const ab = lerp(a, b, t)
    const bd = lerp(b, d, t)
    return { op: 'C', c1: a, c2: ab, to: lerp(ab, bd, t) }
  }
  const tail = (cmd: PathCommand, t: number): PathCommand => {
    if (cmd.op === 'L' || cmd.op === 'M') return { op: cmd.op, to: cmd.to }
    if (cmd.op === 'Q') return { op: 'Q', c: lerp(cmd.c, cmd.to, t), to: cmd.to }
    const b = lerp(cmd.c1, cmd.c2, t)
    const d = lerp(cmd.c2, cmd.to, t)
    return { op: 'C', c1: lerp(b, d, t), c2: d, to: cmd.to }
  }
  const first = head(p0, c, t1)
  return t0 <= 0 ? first : tail(first, t0 / t1)
}

/** Every run's commands as points every few px, with the distance along the runs. */
function sampleRuns(runs: PathCommand[][]): { p: Point; s: number; tangent: Point }[] {
  const samples: { p: Point; s: number; tangent: Point }[] = []
  let s = 0
  for (const run of runs) {
    let prev = run[0].to
    for (const c of run.slice(1)) {
      const steps = c.op === 'L' ? Math.max(1, Math.ceil(Math.hypot(c.to.x - prev.x, c.to.y - prev.y) / 4)) : 24
      let last = prev
      for (let i = 1; i <= steps; i++) {
        const p = pointAt(prev, c, i / steps)
        const d = Math.hypot(p.x - last.x, p.y - last.y)
        s += d
        samples.push({ p, s, tangent: { x: (p.x - last.x) / (d || 1), y: (p.y - last.y) / (d || 1) } })
        last = p
      }
      prev = c.to
    }
  }
  return samples
}

/** Places `segments` at the middle of the line's longest run (`at`, when given: a square
 *  connector's label goes on the middle of its level stretch), above or below it, or on
 *  it. */
export function placeLabel(runs: PathCommand[][], segments: LabelSegment[], position: LabelPosition, opts: LayoutOptions, at?: Point): PlacedLabel | undefined {
  if (segments.length === 0) return undefined
  // The middle of the longest run: a line cut at node labels gets its label on its
  // longest stretch, clear of them.
  const longest = runs
    .map((run) => sampleRuns([run]))
    .reduce((best, smp) => ((smp.at(-1)?.s ?? 0) > (best.at(-1)?.s ?? 0) ? smp : best), [] as ReturnType<typeof sampleRuns>)
  const samples = at ? sampleRuns(runs) : longest
  if (samples.length === 0) return undefined
  const total = samples[samples.length - 1].s
  let mid = samples.find((q) => q.s >= total / 2) ?? samples[samples.length - 1]
  if (at) mid = samples.reduce((best, q) => (Math.hypot(q.p.x - at.x, q.p.y - at.y) < Math.hypot(best.p.x - at.x, best.p.y - at.y) ? q : best))
  const sides = labelSides(segments, opts)
  const w = sides.left + sides.right
  const h = lineLabelHeight(segments, opts)
  let center = at ?? mid.p
  if (position !== 'on') {
    // Square to the line, on the upper (or lower) side; for an upright line, left (right).
    let n = { x: mid.tangent.y, y: -mid.tangent.x }
    const up = Math.abs(n.y) > 1e-6 ? n.y < 0 : n.x < 0
    if (up !== (position === 'above')) n = { x: -n.x, y: -n.y }
    const reach = Math.abs(n.x) * (w / 2) + Math.abs(n.y) * (h / 2) + LABEL_GAP
    center = { x: center.x + n.x * reach, y: center.y + n.y * reach }
  }
  return {
    segments,
    center,
    box: { x: center.x - w / 2, y: center.y - h / 2, w, h },
    baselineY: center.y + opts.fontSize * 0.35,
  }
}

/** How tall a line's label is, and how far it keeps off its line. */
export function lineLabelHeight(segments: LabelSegment[], opts: LayoutOptions): number {
  return Math.max(opts.fontSize * 1.1, measureLabelHeight({ path: '', label: segments, children: [], isTriangle: false }, opts))
}

/** The runs with the stretch inside `box` (grown by `LABEL_GAP`) cut out: what `on` does. */
export function cutRuns(runs: PathCommand[][], box: { x: number; y: number; w: number; h: number }): PathCommand[][] {
  const x1 = box.x - LABEL_GAP
  const y1 = box.y - LABEL_GAP
  const x2 = box.x + box.w + LABEL_GAP
  const y2 = box.y + box.h + LABEL_GAP
  const inside = (p: Point) => p.x > x1 && p.x < x2 && p.y > y1 && p.y < y2
  const out: PathCommand[][] = []
  for (const run of runs) {
    let current: PathCommand[] | null = null
    let prev = run[0].to
    if (!inside(prev)) current = [{ op: 'M', to: prev }]
    for (const c of run.slice(1)) {
      // Where the command goes in or out of the box, found by stepping and halving.
      const steps = 48
      const cuts: number[] = [0]
      let was = inside(prev)
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        if (inside(pointAt(prev, c, t)) !== was) {
          let lo = (i - 1) / steps
          let hi = t
          for (let k = 0; k < 20; k++) {
            const m = (lo + hi) / 2
            if (inside(pointAt(prev, c, m)) === was) lo = m
            else hi = m
          }
          cuts.push((lo + hi) / 2)
          was = !was
        }
      }
      cuts.push(1)
      let state = inside(prev)
      for (let k = 0; k + 1 < cuts.length; k++) {
        if (!state) {
          const piece = subCommand(prev, c, cuts[k], cuts[k + 1])
          if (!current) current = [{ op: 'M', to: pointAt(prev, c, cuts[k]) }]
          current.push(piece)
        } else if (current) {
          out.push(current)
          current = null
        }
        state = !state
      }
      prev = c.to
    }
    if (current && current.length > 1) out.push(current)
  }
  return out
}

/** The points a placed label reaches, for the figure's extent. */
export function labelExtentPoints(label: PlacedLabel): Point[] {
  return [
    { x: label.box.x, y: label.box.y },
    { x: label.box.x + label.box.w, y: label.box.y + label.box.h },
  ]
}


/** A line's runs as drawn with its label: the label placed, and for `on` the stretch
 *  under it cut out. */
export function labelLine(
  runs: PathCommand[][],
  label: { segments: LabelSegment[]; position: LabelPosition } | undefined,
  opts: LayoutOptions,
  at?: Point,
): { runs: PathCommand[][]; label?: PlacedLabel } {
  if (!label) return { runs }
  const placed = placeLabel(runs, label.segments, label.position, opts, at)
  if (!placed) return { runs }
  return { runs: label.position === 'on' ? cutRuns(runs, placed.box) : runs, label: placed }
}
