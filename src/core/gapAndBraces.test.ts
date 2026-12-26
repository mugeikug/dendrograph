import { describe, expect, it } from 'vitest'
import { ParseError, parseDocument, parseSentence } from './parser'
import { defaultLayoutOptions, layoutTree } from './layout'
import { approximateMeasureText } from './textWidth'
import { plainText } from './treeModel'
import { treeToForestCode } from '../export/forest'

const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText }

const xOf = (src: string, ...paths: string[]) => {
  const layout = layoutTree(parseDocument(src).tree, opts)
  return paths.map((p) => layout.nodesByPath.get(p)!.x)
}

describe('\\gap', () => {
  it('reads [rows, trees] as shares of the defaults, 0% included', () => {
    expect(parseDocument('[A a][B b]\n\\gap[50%, 0%]').tree.gap).toEqual({ rows: 0.5, trees: 0 })
    expect(parseDocument('[A a][B b]\\gap[, 200%]').tree.gap).toEqual({ trees: 2 })
    expect(() => parseDocument('[A a][B b]\\gap[1pt]')).toThrow(ParseError)
    expect(() => parseDocument('[A a][B b]\\gap[1%, 2%, 3%]')).toThrow(ParseError)
  })

  it('moves the trees of a row together or apart, and the rows', () => {
    const [a, b] = xOf('[A a][B b]', '0-0', '0-1')
    const [a0, b0] = xOf('[A a][B b]\\gap[, 0%]', '0-0', '0-1')
    const [a2, b2] = xOf('[A a][B b]\\gap[, 200%]', '0-0', '0-1')
    expect(b0 - a0).toBeCloseTo(b - a - 3 * opts.fontSize, 6)
    expect(b2 - a2).toBeCloseTo(b - a + 3 * opts.fontSize, 6)
    const y = (src: string) => layoutTree(parseDocument(src).tree, opts).nodesByPath.get('0-1')!.y
    expect(y('[A a]\\newline[B b]\\gap[0%]')).toBeCloseTo(y('[A a]\\newline[B b]') - 2 * opts.fontSize, 6)
  })

  it('spaces a sentence\'s lines', () => {
    const y = (src: string) => layoutTree(parseSentence(src).tree, opts).nodesByPath.get('0-1')!.y
    expect(y('a b \\newline c d \\gap[200%]')).toBeGreaterThan(y('a b \\newline c d'))
  })
})

describe('a =name child beside the node it names', () => {
  it('goes on that node, in the next tree, so that the two branches mirror each other', () => {
    const [alpha, gamma, delta] = xOf('[α β γ~1][δ =1 ε]', '0-0', '0-0-1', '0-1')
    expect(gamma - alpha).toBeCloseTo(delta - gamma, 6)
  })

  it('goes on that node in one tree too', () => {
    const [alpha, gamma, delta] = xOf('[X [α β γ~1][δ =1 ε]]', '0-0', '0-0-1', '0-1')
    expect(gamma - alpha).toBeCloseTo(delta - gamma, 6)
  })

  it('does not when something stands between them', () => {
    const [gamma, slot] = xOf('[α β γ~1][δ ζ =1 ε]', '0-0-1', '0-1-1')
    expect(slot - gamma).toBeGreaterThan(opts.fontSize)
  })
})

describe('\\replacebraces', () => {
  it('makes "{" "}" characters and "|" group, in a sentence', () => {
    const plain = parseSentence('\\{α_{[F]}`1, \\{β, \\{γ_{[F]}`1, δ\\}\\}\\}')
    const swapped = parseSentence('{α_|[F]|`1, {β, {γ_|[F]|`1, δ}}}\n\\replacebraces')
    expect(swapped.tree.label).toEqual(plain.tree.label)
    expect(swapped.tree.links ?? []).toEqual(plain.tree.links ?? [])
  })

  it('reads "|" after a command taking a group as opening one, nested', () => {
    const plain = parseDocument('[NP_{\\it{F}} {a b}`x c]')
    const swapped = parseDocument('[NP_|\\it|F|| |a b|`x c]\\replacebraces')
    expect(JSON.stringify(swapped.tree)).toBe(JSON.stringify(plain.tree))
  })

  it('keeps the directives\' braces, and math, as they are', () => {
    const doc = parseDocument('[S {a}~1 [VP $\\{x\\}$ b~1]]\n\\replacebraces\n\\linestyle[to=wedge]{1}')
    expect(doc.lineStyles.get('1')?.headTo).toBe('wedge')
    expect(plainText(doc.tree.children[0].label)).toBe('{a}')
    expect(doc.tree.children[1].children[0].label[0]).toMatchObject({ script: 'math', text: '\\{x\\}' })
  })

  it('writes "|" as \\textbar, also in TeX', () => {
    const doc = parseDocument('[S a\\textbar b]\\replacebraces')
    expect(plainText(doc.tree.children[0].label)).toBe('a|')
    expect(treeToForestCode(doc.tree)).toContain('a\\textbar{}')
  })

  it('writes a backslash and the other special characters for LaTeX once each', () => {
    const code = treeToForestCode(parseDocument('[S a\\\\b c\\{d\\}e\\_f]').tree)
    expect(code).toContain('a\\textbackslash{}b')
    expect(code).toContain('c\\{d\\}e\\_f')
  })

  it('says where a group opened with "|" is left open', () => {
    expect(() => parseDocument('[S a_|F b]\\replacebraces')).toThrow(ParseError)
    try {
      parseDocument('[S a_|F b]\\replacebraces')
    } catch (e) {
      expect((e as ParseError).position).toBe(5)
    }
  })

  it('changes nothing without it', () => {
    expect(plainText(parseDocument('[S a|b]').tree.children[0].label)).toBe('a|b')
  })
})
