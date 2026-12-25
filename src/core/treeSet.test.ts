import { describe, expect, it } from 'vitest'
import { ParseError, parseDocument, parseSentence } from './parser'
import { defaultLayoutOptions, layoutTree } from './layout'
import { approximateMeasureText } from './textWidth'
import { branchLines } from './branchStyle'
import { detectConnectors } from './movement'
import { treeToForestCode } from '../export/forest'
import { layoutToOoxml } from '../export/ooxml'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }

describe('several trees, and \\newline', () => {
  it('keeps a single tree as it was', () => {
    const { tree } = parseDocument('[S a b]')
    expect(tree.path).toBe('0')
    expect(tree.rows).toBeUndefined()
  })

  it('gathers trees written one after another under a root that is not drawn', () => {
    const { tree } = parseDocument('[A a] [B b]\n\\newline\n[C c]')
    expect(tree.rows).toEqual([0, 0, 1])
    expect(tree.children.map((c) => c.path)).toEqual(['0-0', '0-1', '0-2'])
    expect(tree.children[0].children[0].path).toBe('0-0-0')
    const layout = layoutTree(tree, opts)
    const [a, b, c] = tree.children.map((t) => layout.nodesByPath.get(t.path)!)
    expect(a.y).toBe(b.y)
    expect(b.x).toBeGreaterThan(a.x)
    expect(c.y).toBeGreaterThan(a.y + opts.rowHeight)
    expect(branchLines(layout.root, 1).some((l) => l.from === layout.root)).toBe(false)
    expect(layout.height).toBeGreaterThan(c.y)
  })

  it('joins nodes of different trees (sideward movement)', () => {
    const { tree } = parseDocument('[VP buy [DP~1 which book]] [PP without [CP reading t~1]]')
    expect(detectConnectors(tree)).toMatchObject([{ fromPath: '0-1-1-1', toPath: '0-0-1' }])
  })

  it('refuses a \\newline with no tree after it', () => {
    expect(() => parseDocument('[A a] \\newline \\treesize[50%]')).toThrow(ParseError)
  })

  it('writes a forest for each tree, and Word draws no branch from the root', () => {
    const doc = parseDocument('[A a] [B b] \\newline [C c]')
    const code = treeToForestCode(doc.tree)
    expect(code.match(/\\begin\{forest\}/g)).toHaveLength(3)
    expect(code).toContain('\\quad')
    expect(code).toContain('\\bigskip')
    const xml = layoutToOoxml(layoutTree(doc.tree, opts), opts, {}, [], doc.lineStyles)
    expect(xml.match(/name="Edge/g)?.length).toBe(3)
  })

  it('splits a sentence into lines, and refuses a line between two of them', () => {
    const { tree } = parseSentence('{Can}`1 you {__}`1 come \\newline {What}`2 did you see {__}`2')
    expect(tree.rows).toEqual([0, 1])
    expect(tree.sentence).toBe(true)
    expect(detectConnectors(tree)).toHaveLength(2)
    const layout = layoutTree(tree, opts)
    const [l1, l2] = tree.children.map((t) => layout.nodesByPath.get(t.path)!)
    expect(l2.y).toBeGreaterThan(l1.y + opts.fontSize * 2)
    expect(() => parseSentence('{Can}`1 you come \\newline {__}`1')).toThrow(ParseError)
    expect(() => parseSentence('{a}`x b \\newline {c}`y \\linestyle{x}{y}')).toThrow(ParseError)
    expect(() => parseSentence('a b \\newline')).toThrow(ParseError)
    // `\newline` in braces is no line break.
    expect(parseSentence('a {\\newline} b').tree.rows).toBeUndefined()
  })
})
