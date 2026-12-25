import type { LayoutNode } from './layout'
import type { LineType } from './lineStyle'
import type { TreeNode } from './treeModel'

/** A branch can also be left undrawn, which an arrow/connector cannot. */
export type BranchLineType = LineType | 'none'

/** What the notation says about one branch; a missing part falls back to the default. */
export interface BranchStyleSpec {
  widthPt?: number
  lineType?: BranchLineType
}

/** One `\branchstyle[...]...{tag}` directive; no tag means the whole tree. */
export interface BranchStyleDirective {
  specs: BranchStyleSpec[]
  tag?: string
}

/** Writes the directives' effect onto the nodes they apply to (`TreeNode.branchStyles`).
 *  Whole-tree directives come first and tagged ones are laid over them, part by part;
 *  among equals the later one wins. A single spec covers all of a node's branches, two
 *  or more go to its branches from left to right. A triangle's outline counts as that
 *  node's first branch, as does the triangle over a roof's children. */
export function applyBranchStyles(tree: TreeNode, directives: BranchStyleDirective[]): void {
  const ordered = [...directives.filter((d) => d.tag === undefined), ...directives.filter((d) => d.tag !== undefined)]
  const visit = (node: TreeNode) => {
    const count = node.isTriangle || node.roof ? 1 : node.children.length
    const styles: BranchStyleSpec[] = Array.from({ length: count }, () => ({}))
    for (const { specs, tag } of ordered) {
      if (tag !== undefined && tag !== node.branchTag) continue
      styles.forEach((style, i) => Object.assign(style, specs.length === 1 ? specs[0] : specs[i]))
    }
    if (styles.some((s) => s.widthPt !== undefined || s.lineType !== undefined)) node.branchStyles = styles
    node.children.forEach(visit)
  }
  if (ordered.length > 0) visit(tree)
}

/** The look of a node's `index`-th branch (or, for a triangle, of its outline, index 0). */
export function branchStyleOf(node: TreeNode, index: number, defaultWidthPt: number): { widthPt: number; lineType: BranchLineType } {
  const style = node.branchStyles?.[index]
  return { widthPt: style?.widthPt ?? defaultWidthPt, lineType: style?.lineType ?? 'solid' }
}

/** A node that only lengthens a branch: it has no label, and of its two or more branches
 *  all but one are `none`. Returns the index of the drawn one, or -1 for other nodes. */
export function passThroughIndex(node: TreeNode): number {
  if (node.label.length > 0 || node.isTriangle || node.roof || node.children.length < 2) return -1
  const drawn = node.children.flatMap((_, i) => (node.branchStyles?.[i]?.lineType === 'none' ? [] : [i]))
  return drawn.length === 1 ? drawn[0] : -1
}

export interface BranchLine {
  from: LayoutNode
  to: LayoutNode
  widthPt: number
  lineType: LineType
}

/** The branches to draw, i.e. without the `none` ones. A branch running through a
 *  pass-through node (`passThroughIndex`) in one and the same style is a single line, so
 *  it is straight and its dashes run on evenly. `isBend` names nodes where a line must
 *  stop all the same -- the app's are the ones the user has dragged. Triangle outlines
 *  are not included (see `branchStyleOf`). */
export function branchLines(root: LayoutNode, defaultWidthPt: number, isBend: (path: string) => boolean = () => false): BranchLine[] {
  const lines: BranchLine[] = []
  /** Where a branch of this style arriving at `n` goes on to, if it just runs through. */
  const onward = (n: LayoutNode, widthPt: number, lineType: BranchLineType): number => {
    const index = isBend(n.node.path) ? -1 : passThroughIndex(n.node)
    if (index < 0) return -1
    const next = branchStyleOf(n.node, index, defaultWidthPt)
    return next.widthPt === widthPt && next.lineType === lineType ? index : -1
  }
  /** `covered`: the branch of `n` already drawn as part of the one arriving at it. */
  const visit = (n: LayoutNode, covered: number) => {
    // A roof's children hang under its triangle, not on branches; trees written one
    // after another have no root to hang from (`TreeNode.rows`).
    if (n.node.roof || n.node.rows) return n.children.forEach((child) => visit(child, -1))
    n.children.forEach((child, i) => {
      const { widthPt, lineType } = branchStyleOf(n.node, i, defaultWidthPt)
      // A child written `=name` has its branch drawn to the node it names (`sharedBranches`).
      if (child.node.shared) return
      const through = lineType === 'none' ? -1 : onward(child, widthPt, lineType)
      if (lineType !== 'none' && i !== covered) {
        let to = child
        for (let next = through; next >= 0; next = onward(to, widthPt, lineType)) to = to.children[next]
        lines.push({ from: n, to, widthPt, lineType })
      }
      visit(child, through)
    })
  }
  visit(root, -1)
  return lines
}

/** A mother's branch to a node that hangs under another (multidominance, `=name`). */
export interface SharedBranch {
  /** The mother. */
  from: LayoutNode
  /** The child written `=name`, where her branch would go: it says which side she reaches
   *  out on. Nothing is drawn there. */
  slot: LayoutNode
  /** The node named `~name`. */
  to: LayoutNode
  widthPt: number
  lineType: LineType
  /** Whether `to` is under another of the mother's own children: a straight branch would
   *  run through her own subtree, so it goes round the outside instead. */
  around: boolean
}

/** The branches to nodes written elsewhere (`=name`), without the `none` ones. */
export function sharedBranches(root: LayoutNode, nodesByPath: Map<string, LayoutNode>, defaultWidthPt: number): SharedBranch[] {
  const out: SharedBranch[] = []
  const visit = (n: LayoutNode) => {
    n.children.forEach((child, i) => {
      const shared = child.node.shared
      if (shared) {
        const to = nodesByPath.get(shared.path)
        const { widthPt, lineType } = branchStyleOf(n.node, i, defaultWidthPt)
        if (to && lineType !== 'none') out.push({ from: n, slot: child, to, widthPt, lineType, around: shared.path.startsWith(`${n.node.path}-`) })
      }
      visit(child)
    })
  }
  visit(root)
  return out
}
