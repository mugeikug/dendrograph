import { describe, expect, it } from 'vitest'
import { parseDocument } from './parser'
import { defaultLayoutOptions, labelSides, layoutTree, type LayoutNode } from './layout'
import { approximateMeasureText } from './textWidth'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }

/** The words a laid-out tree writes, row by row, as drawn once `x` is multiplied by `sx`:
 *  labels on their node's row, a triangle's words on the row below it. */
function wordsByRow(root: LayoutNode, sx: number): Map<number, [number, number][]> {
  const rows = new Map<number, [number, number][]>()
  const put = (row: number, l: number, r: number) => rows.set(row, [...(rows.get(row) ?? []), [l, r]])
  const visit = (n: LayoutNode) => {
    const x = n.x * sx
    if (n.node.label.length > 0) {
      const { left, right } = labelSides(n.node.label, opts)
      put(n.depth, x - left, x + right)
    }
    if (n.node.isTriangle && n.node.triangleYield) {
      const { left, right } = labelSides(n.node.triangleYield, opts)
      put(n.depth + 1, x - left, x + right)
    }
    n.children.forEach(visit)
  }
  visit(root)
  return rows
}

function closestGap(root: LayoutNode, sx: number): number {
  let gap = Infinity
  for (const words of wordsByRow(root, sx).values()) {
    const sorted = [...words].sort((a, b) => a[0] - b[0])
    for (let i = 1; i < sorted.length; i++) gap = Math.min(gap, sorted[i][0] - sorted[i - 1][1])
  }
  return gap
}

describe('\\treesize narrowing the tree', () => {
  // The reported tree: the triangle's words met the words of the NP beside it.
  const reported = parseDocument('[NP [RC pro_{i} [VP! 赤く染まった]] [NP_{i} [NP 彼女_{N}-の 頬_{N}] と シーツ_{N/NP}]]').tree
  const sparse = parseDocument("[TP [NP he] [T' T [VP [V' V [NP it]]]]]").tree
  const roofed = parseDocument('[CP C [! ... [ read [NP which book]] ...]]').tree

  it('keeps words apart on every row, however far it narrows', () => {
    for (const tree of [reported, sparse, roofed]) {
      for (const sx of [0.9, 0.7, 0.5, 0.33]) {
        const layout = layoutTree(tree, { ...opts, scaleX: sx })
        expect(closestGap(layout.root, sx)).toBeGreaterThan(0)
      }
    }
  })

  it('still narrows the tree, by its gaps', () => {
    for (const tree of [reported, sparse]) {
      const full = layoutTree(tree, opts).width
      const half = layoutTree(tree, { ...opts, scaleX: 0.5 }).width * 0.5
      expect(half).toBeLessThan(full)
    }
  })

  it('changes nothing at 100% or wider', () => {
    for (const sx of [1, 1.5]) expect(layoutTree(reported, { ...opts, scaleX: sx })).toEqual(layoutTree(reported, opts))
  })
})
