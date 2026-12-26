import type { BranchStyleSpec } from './branchStyle'
import type { DomainSpec, PathSpec } from './lineStyle'

export type ScriptStyle = 'normal' | 'sub' | 'sup' | 'math' | 'italic' | 'bold'

export interface LabelSegment {
  /** For `script: 'math'`, this is raw (unescaped) TeX math source, not display text. */
  text: string
  script: ScriptStyle
  /** Only meaningful for `script: 'math'`: `$$...$$` (display, centered/larger) vs
   *  `$...$` (inline). */
  display?: boolean
  /** Only on a sub/superscript: part of it written `\it{...}` or `\bf{...}`. */
  style?: 'italic' | 'bold'
  /** The name written after it (`which_{[q]}\`q1`), so a line can start or end here. */
  anchor?: string
  /** How many segments, from this one on, the name covers, when more than one: a group
   *  styled in parts, as in `_{[\it{q}]}\`q1`. */
  anchorSpan?: number
  /** A space written as a TeX command (`\ `, `\,`, `\quad`, `\hspace{3pt}`…): a segment
   *  with no text, only this width. */
  space?: LabelSpace
  /** Written inside `\rlap{…}` (`'right'`) or `\llap{…}` (`'left'`): drawn sticking out to
   *  that side of where it is written, taking no width, as in TeX. */
  lap?: 'left' | 'right'
}

/** A space's width: in em (of the label's font size), in pt, or the font's own space
 *  (`word`, for `\ `). `tex` is the command as written, for the forest export. */
export interface LabelSpace {
  em?: number
  pt?: number
  word?: boolean
  tex: string
}

export interface TreeNode {
  /** Stable, structural id (child-index path from the root), used as a React key
   *  and as the key for persisting manual position adjustments across re-parses. */
  path: string
  label: LabelSegment[]
  children: TreeNode[]
  isTriangle: boolean
  /** Only set when isTriangle is true: the text drawn under the triangle. */
  triangleYield?: LabelSegment[]
  /** A triangle over a row of words and phrases, written with phrases in its yield
   *  (`[! … [read [which [! book]]] …]`): an ordinary phrase whose children hang
   *  under one triangle instead of on branches. isTriangle stays false. */
  roof?: boolean
  /** Movement-arrow marker (`~tag`). Two nodes sharing the same tag get connected
   *  by an auto-generated arrow -- see core/movement.ts. */
  arrowTag?: string
  /** Name given to this bracket by `]@name`, for `\branchstyle` to refer to. */
  branchTag?: string
  /** What `\branchstyle` says about the lines drawn down from this node: one entry per
   *  child, or a single one for a triangle's outline. Absent when it says nothing. Read
   *  it with `branchStyleOf`. */
  branchStyles?: BranchStyleSpec[]
  /** Only on the root: the lines written `\linestyle[...]{b}{a}`, from the node named
   *  `~a` to the one named `~b` (the names in the end markers' order, to then from). Their style is under `key` in the styles map. */
  links?: { fromPath: string; toPath: string; key: string; fromAnchor?: string; toAnchor?: string }[]
  /** Only on the root: the lines written `\path[...]{to}{from}`. */
  paths?: PathSpec[]
  /** Only on the root: the shapes written `\domain[...]{a}`. */
  domains?: DomainSpec[]
  /** Only on the root of a sentence (`parseSentence`): no tree, only this node's label,
   *  a line of words with lines drawn under or over them between its named parts. */
  sentence?: boolean
  /** A child written `=name` (multidominance, user's request 2026-12-26): it stands for
   *  the node named `~name`, which hangs under another mother. Nothing is drawn here;
   *  this child's mother has a branch to that node instead, straight, or round the
   *  outside when that node is under one of her other children. It is laid out as if
   *  that node's label were here, so that the mother sits where she would over it.
   *  `path` and `label` are the named node's, filled in once the whole tree is read. */
  shared?: { name: string; path: string; label: LabelSegment[] }
  /** Only on the root of several trees written one after another (or of a sentence of
   *  several lines, split by `\newline`; user's request 2026-12-26): this root is not a
   *  node of its own -- no label, no branches -- and its children are the trees (lines),
   *  each with the row it goes in, counted from 0 (`\newline` starts the next row). The
   *  trees of a row stand side by side. Lines may join nodes of different trees
   *  (sideward movement), but not of different lines of a sentence. */
  rows?: number[]
  /** Only on the root: `\gap[rows, trees]`, the room between the rows of trees (or the
   *  lines of a sentence) and between the trees of a row, each as a share of its default
   *  (1 = 100%; user's request, 2026-12-26). */
  gap?: { rows?: number; trees?: number }
}

/** Whether a node is the root of several trees, which is not drawn (`TreeNode.rows`). */
export function isTreeSet(node: TreeNode): boolean {
  return node.rows !== undefined
}

/** Whether a node is a child written `=name` (see `TreeNode.shared`). */
export function isSharedSlot(node: TreeNode): boolean {
  return node.shared !== undefined
}

export function isTerminal(node: TreeNode): boolean {
  return node.isTriangle || node.children.length === 0
}

export function plainText(segments: LabelSegment[] | undefined): string {
  if (!segments) return ''
  return segments.map((s) => s.text).join('')
}
