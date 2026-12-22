import { describe, expect, it } from 'vitest'
import { parseDocument } from './parser'
import { defaultLayoutOptions, layoutTree } from './layout'
import { roofGeometry } from '../render/geometry'
import { domainDrawings } from '../render/domainGeometry'
import { branchLines } from './branchStyle'
import { treeToForestCode } from '../export/forest'
import type { TreeNode } from './treeModel'

const texts = (n: TreeNode) => n.label.map((s) => s.text).join('')

describe('a triangle over phrases (roof)', () => {
  it('reads phrases in a triangle as children, with the words between them as one terminal', () => {
    const { tree } = parseDocument("[TP [DP she] [T'! will not [VP read it] tomorrow]]")
    const roof = tree.children[1]
    expect(roof).toMatchObject({ roof: true, isTriangle: false })
    expect(roof.triangleYield).toBeUndefined()
    expect(roof.children.map(texts)).toEqual(['will not', 'VP', 'tomorrow'])
    expect(roof.children[1].children.map(texts)).toEqual(['read', 'it'])
  })

  it('nests, and keeps a yield without phrases as it was', () => {
    const { tree } = parseDocument('[! … [ read [~6 which [! book]]] …]')
    expect(tree.roof).toBe(true)
    const which = tree.children[1].children[1]
    expect(which.arrowTag).toBe('6')
    expect(which.children[1]).toMatchObject({ isTriangle: true, triangleYield: [{ text: 'book', script: 'normal' }] })
    const plain = parseDocument('[NP! the {old man}]').tree
    expect(plain).toMatchObject({ isTriangle: true, triangleYield: [{ text: 'the old man', script: 'normal' }] })
    expect(plain.roof).toBeUndefined()
  })

  it('leaves brackets in braces, math and escapes as text', () => {
    for (const src of ['[DP! which_{[q]} book]', '[DP! $[q]$ book]', '[DP! which\\[q\\] book]']) {
      const { tree } = parseDocument(src)
      expect(tree.isTriangle).toBe(true)
      expect(tree.roof).toBeUndefined()
    }
    expect(parseDocument('[DP! which\\[q\\] book]').tree.triangleYield?.map((s) => s.text).join('')).toBe('which[q] book')
  })

  it('gives a word named with "~" a terminal of its own', () => {
    const { tree } = parseDocument('[! a b~x c [D d]]')
    expect(tree.children.map((c) => [texts(c), c.arrowTag])).toEqual([['a', undefined], ['b', 'x'], ['c', undefined], ['D', undefined]])
  })

  it('draws no branches to its children, and lowers an unlabeled phrase under it', () => {
    const { tree } = parseDocument('[S [T! a [ b c] d] e]')
    const layout = layoutTree(tree)
    const lines = branchLines(layout.root, 1).map((l) => `${l.from.node.path}>${l.to.node.path}`).sort()
    expect(lines).toEqual(['0-0-1>0-0-1-0', '0-0-1>0-0-1-1', '0>0-0', '0>0-1'])
    const row = layout.nodesByPath.get('0-0-0')!
    const phrase = layout.nodesByPath.get('0-0-1')!
    expect(phrase.y).toBeGreaterThan(row.y)
    expect(phrase.y + phrase.rowBelow).toBe(row.y + row.rowBelow)
  })

  it('takes \\branchstyle as a triangle does, on its outline', () => {
    const { tree } = parseDocument('[S [T! a [B b c]]@t e]\n\\branchstyle[dashed]{t}')
    expect(tree.children[0].branchStyles).toEqual([{ lineType: 'dashed' }])
  })

  it('exports to forest as a drawn triangle over children without edges', () => {
    const out = treeToForestCode(parseDocument('[S [T! a [B b]] e]').tree)
    expect(out).toContain('tikz={\\draw (.south) -- (!1.north west) -- (!l.north east) -- cycle;}')
    expect(out).toContain('[{a}, no edge]')
  })
})

describe('escaped brackets and braces', () => {
  it('reads \\[ \\] \\{ \\} as the characters themselves', () => {
    const { tree } = parseDocument('[CP which\\[q\\] C\\{x\\}]')
    expect(tree.children.map(texts)).toEqual(['which[q]', 'C{x}'])
  })

  it('keeps them as text in a group, and leaves math alone', () => {
    const { tree } = parseDocument('[CP which_{\\[q\\]} $\\{x\\}$]')
    expect(tree.children[0].label).toEqual([
      { text: 'which', script: 'normal' },
      { text: '[q]', script: 'sub' },
    ])
    expect(tree.children[1].label).toEqual([{ text: '\\{x\\}', script: 'math', display: false }])
  })
})

describe('italic and bold inside a sub/superscript', () => {
  it('styles part of a script, and a name after it covers the whole script', () => {
    const { tree } = parseDocument('[CP which_{[\\it{q}]}`a~1 C]')
    const which = tree.children[0]
    expect(which.arrowTag).toBe('1')
    expect(which.label).toEqual([
      { text: 'which', script: 'normal' },
      { text: '[', script: 'sub', anchor: 'a', anchorSpan: 3 },
      { text: 'q', script: 'sub', style: 'italic' },
      { text: ']', script: 'sub' },
    ])
  })

  it('reads a whole styled script, a superscript, and nested braces', () => {
    expect(parseDocument('[X a^{\\bf{F}}]').tree.children[0].label).toEqual([
      { text: 'a', script: 'normal' },
      { text: 'F', script: 'sup', style: 'bold' },
    ])
    expect(parseDocument('[X C_{\\it{u}φ}`p]').tree.children[0].label).toEqual([
      { text: 'C', script: 'normal' },
      { text: 'u', script: 'sub', style: 'italic', anchor: 'p', anchorSpan: 2 },
      { text: 'φ', script: 'sub' },
    ])
  })

  it('exports a script styled in parts as one script to forest', () => {
    const out = treeToForestCode(parseDocument('[CP which_{[\\it{q}]} C]').tree)
    expect(out).toContain('which$_{\\text{{[}\\textit{q}{]}}}$')
  })
})

describe('room for roofs and domains', () => {
  const nodes = (l: ReturnType<typeof layoutTree>) => [...l.nodesByPath.values()]
  const byText = (l: ReturnType<typeof layoutTree>, t: string) => nodes(l).find((n) => texts(n.node) === t)!

  it('keeps a sister clear of the side of a roof beside it', () => {
    const l = layoutTree(parseDocument('[CP C [! aaaaaaaa [XP bbbbbbbb] cccccccc]]').tree)
    const c = byText(l, 'C')
    const roof = l.nodesByPath.get(c.node.path.replace(/0$/, '1'))!
    const { apex, left } = roofGeometry(roof, {}, defaultLayoutOptions)
    // Where the roof's left side is at the bottom of C's letters.
    const y = c.y + defaultLayoutOptions.fontSize * 1.25
    const x = apex.x + ((left.x - apex.x) * (y - apex.y)) / (left.y - apex.y)
    expect(c.x + c.width / 2).toBeLessThanOrEqual(x)
  })

  it('keeps sisters outside a domain, padding included', () => {
    const code = '[VP read [NP~d which [N book]]]'
    const plain = layoutTree(parseDocument(code).tree)
    const doc = parseDocument(code + '\n\\domain[square, padding=6pt]{d}')
    const l = layoutTree(doc.tree)
    const gap = (x: ReturnType<typeof layoutTree>) => byText(x, 'which').x - byText(x, 'read').x
    expect(gap(l)).toBeGreaterThan(gap(plain))
    // "read" keeps clear of the box, padding included, at the height of its letters.
    const read = byText(l, 'read')
    const [box] = domainDrawings(l, defaultLayoutOptions)
    if (box.kind !== 'rect') throw new Error('a box expected')
    const word = defaultLayoutOptions.measureText('read', defaultLayoutOptions.fontSize) / 2
    expect(read.x + word).toBeLessThanOrEqual(box.box.x)
  })
})
