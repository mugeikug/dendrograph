import { describe, expect, it } from 'vitest'
import { parseDocument, ParseError } from './parser'
import { detectConnectors } from './movement'
import { linkKey, resolveLineStyle } from './lineStyle'
import { parseColor } from './color'

describe('\\path', () => {
  it('reads named values and fills in the defaults', () => {
    const { tree } = parseDocument('[CP~a [C\' C [TP~b T]]]\n\\path[to=arrow, width=2pt, type=dashed, color=gray]{b}{a}')
    expect(tree.paths).toEqual([
      { fromPath: '0', toPath: '0-0-1', offsetPt: 4, side: 'above', headFrom: 'none', headTo: 'arrow', lineType: 'dashed', color: '808080', widthPt: 2 },
    ])
  })

  it('reads values without names in order: to, from, width, type, color, offset, side', () => {
    const { tree } = parseDocument('[A~a [B~b b]]\n\\path[arrow,, circle, 2pt, wavy, red, 3pt, below]{b}{a}')
    expect(tree.paths?.[0]).toMatchObject({ headTo: 'arrow', headFrom: 'circle', widthPt: 2, lineType: 'wavy', color: 'ff0000', offsetPt: 3, side: 'below' })
    // So a single marker goes to the end, and a single length is the width, as for \linestyle.
    expect(parseDocument('[A~a [B~b b]]\n\\path[arrow, 2pt]{b}{a}').tree.paths?.[0]).toMatchObject({ headTo: 'arrow', headFrom: 'none', widthPt: 2, offsetPt: 4 })
    // An arrowhead at the end by default, none at the start, as for \\linestyle.
    expect(parseDocument('[A~a [B~b b]]\n\\path{b}{a}').tree.paths?.[0]).toMatchObject({ headTo: 'arrow', headFrom: 'none' })
    expect(parseDocument('[A~a [B~b b]]\n\\path[none]{b}{a}').tree.paths?.[0]).toMatchObject({ headTo: 'none', headFrom: 'none' })
  })

  it('may go up as well as down, and needs no [...]', () => {
    const { tree } = parseDocument('[A~a [B~b b]]\n\\path{a}{b}')
    expect(tree.paths?.[0]).toMatchObject({ fromPath: '0-0', toPath: '0' })
  })

  it('refuses nodes neither of which is below the other', () => {
    expect(() => parseDocument('[A [B~b b] [C~c c]]\n\\path{c}{b}')).toThrow(/一方がもう一方の下/)
  })

  it('refuses a name on two nodes, and an unknown one', () => {
    expect(() => parseDocument('[A~a [B~a b]]\n\\path{a}{a}')).toThrow(/2か所にある/)
    expect(() => parseDocument('[A~a [B b]]\n\\path{z}{a}')).toThrow(/"z" という名前/)
  })

  it('names a bad value, an unknown setting, and a missing name', () => {
    expect(() => parseDocument('[A~a [B~b b]]\n\\path[type=zigzag]{b}{a}')).toThrow(ParseError)
    expect(() => parseDocument('[A~a [B~b b]]\n\\path[thickness=2pt]{b}{a}')).toThrow(/"thickness" という項目はありません/)
    expect(() => parseDocument('[A~a [B~b b]]\n\\path{a}')).toThrow(/{名前}{名前}/)
  })
})

describe('\\linestyle with named values and two names', () => {
  it('still reads the five values in their old order', () => {
    const { lineStyles } = parseDocument('[A [B~1 b] [C t~1]]\n\\linestyle[square, arrow, none, 2pt, dotted]{1}')
    expect(lineStyles.get('1')).toEqual({ shape: 'square', headTo: 'arrow', headFrom: 'none', widthPt: 2, lineType: 'dotted' })
  })

  it('keeps the defaults for what is not given', () => {
    const { lineStyles } = parseDocument('[A [B~1 b] [C t~1]]\n\\linestyle[color=blue, from=circle]{1}')
    expect(resolveLineStyle('1', lineStyles, 1)).toMatchObject({ shape: 'curve', headTo: 'arrow', headFrom: 'circle', lineType: 'solid', color: '0000ff' })
  })

  it('draws a line from one named node to another', () => {
    const { tree, lineStyles } = parseDocument('[A [B~x b] [C~y c]]\n\\linestyle[square, from=arrow, type=dotted]{y}{x}')
    expect(tree.links).toEqual([{ fromPath: '0-0', toPath: '0-1', key: linkKey('x', 'y') }])
    expect(detectConnectors(tree)).toEqual([{ id: '0-0=>0-1', fromPath: '0-0', toPath: '0-1', tag: linkKey('x', 'y') }])
    expect(resolveLineStyle(linkKey('x', 'y'), lineStyles, 1)).toMatchObject({ shape: 'square', headTo: 'arrow', headFrom: 'arrow', lineType: 'dotted' })
  })

  it('needs no [...] for a line with the default look', () => {
    expect(detectConnectors(parseDocument('[A [B~x b] [C~y c]]\n\\linestyle{y}{x}').tree)).toHaveLength(1)
  })

  it('leaves a name used once, with no \\linestyle{b}{a}, as a mere anchor', () => {
    expect(detectConnectors(parseDocument('[A [B~x b] [C~y c]]').tree)).toEqual([])
  })
})

describe('parseColor', () => {
  it('reads names, hex, rgb() and tints', () => {
    expect(parseColor('Gray')).toBe('808080')
    expect(parseColor('#36c')).toBe('3366cc')
    expect(parseColor('#3366CC')).toBe('3366cc')
    expect(parseColor('rgb(255, 0, 10)')).toBe('ff000a')
    expect(parseColor('black!50')).toBe('808080')
    expect(parseColor('nocolor')).toBeUndefined()
    expect(parseColor('red!150')).toBeUndefined()
  })
})

describe('names on a part of a word (`name)', () => {
  it('marks the group just before it', () => {
    const word = parseDocument('[CP which_{[q]}`q1~3]').tree.children[0]
    expect(word.label).toEqual([
      { text: 'which', script: 'normal' },
      { text: '[q]', script: 'sub', anchor: 'q1' },
    ])
    expect(word.arrowTag).toBe('3')
  })

  it('works after \\it{}, a plain {...} group and a formula, and takes {names with spaces}', () => {
    expect(parseDocument('[A \\it{v}`a]').tree.children[0].label).toEqual([{ text: 'v', script: 'italic', anchor: 'a' }])
    expect(parseDocument('[A {wh}`w{ich}]').tree.children[0].label).toEqual([
      { text: 'wh', script: 'normal', anchor: 'w' },
      { text: '{ich}', script: 'normal' },
    ])
    expect(parseDocument('[A $x$`{my name}]').tree.children[0].label).toEqual([{ text: 'x', script: 'math', display: false, anchor: 'my name' }])
  })

  it('leaves other backticks, and escaped ones, as text', () => {
    expect(parseDocument('[A it`s]').tree.children[0].label).toEqual([{ text: 'it`s', script: 'normal' }])
    expect(parseDocument('[A {a}\\`b]').tree.children[0].label).toEqual([{ text: '{a}`b', script: 'normal' }])
  })

  it('joins parts named alike as a movement chain, and parts named apart by \\linestyle{b}{a}', () => {
    const chain = detectConnectors(parseDocument('[CP C_{[q]}`q [TP T_{[q]}`q]]').tree)
    expect(chain).toEqual([{ id: '0-1-0`q->0-0`q', fromPath: '0-1-0', toPath: '0-0', tag: 'q', fromAnchor: 'q', toAnchor: 'q' }])
    const link = detectConnectors(parseDocument('[CP [DP which_{[q]}`q1] [C\' C_{[q]}`q2 TP]]\n\\linestyle[square]{q2}{q1}').tree)
    expect(link).toEqual([{ id: '0-0-0`q1=>0-1-0`q2', fromPath: '0-0-0', toPath: '0-1-0', tag: linkKey('q1', 'q2'), fromAnchor: 'q1', toAnchor: 'q2' }])
  })

  it('stands for its node in a \\path', () => {
    const { tree } = parseDocument('[CP~a [C\' C_{[q]}`q TP]]\n\\path{q}{a}')
    expect(tree.paths?.[0]).toMatchObject({ fromPath: '0', toPath: '0-0-0' })
  })
})

describe('\\domain', () => {
  it('shades in light gray when nothing is said about the look', () => {
    const { tree } = parseDocument('[CP [DP~d the man] [C\' C TP]]\n\\domain{d}')
    expect(tree.domains).toEqual([{ path: '0-0', shape: 'square', paddingPt: 3, fill: 'e6e6e6' }])
  })

  it('draws only an outline when one is asked for, and reads values in order', () => {
    const { tree } = parseDocument('[CP [DP~d the man] [C\' C TP]]\n\\domain[hull, 1pt, dashed]{d}')
    expect(tree.domains?.[0]).toEqual({ path: '0-0', shape: 'hull', paddingPt: 3, line: { widthPt: 1, lineType: 'dashed', color: '000000' } })
    const both = parseDocument('[CP [DP~d the man] [C\' C TP]]\n\\domain[ellipse, red, fill=yellow, padding=5pt]{d}').tree.domains?.[0]
    expect(both).toEqual({ path: '0-0', shape: 'ellipse', paddingPt: 5, fill: 'ffff00', line: { widthPt: 1, lineType: 'solid', color: 'ff0000' } })
  })

  it('reads a color without a name as the outline\'s', () => {
    const { tree } = parseDocument('[CP [DP~d the man] [C\' C TP]]\n\\domain[hull, red]{d}')
    expect(tree.domains?.[0]).toEqual({ path: '0-0', shape: 'hull', paddingPt: 3, line: { widthPt: 1, lineType: 'solid', color: 'ff0000' } })
  })

  it('takes one name only', () => {
    expect(() => parseDocument('[CP~a [DP~d the man]]\n\\domain{a}{d}')).toThrow(/1つ/)
  })
})

describe('line labels', () => {
  it('reads label= as a node label is read, with its place', () => {
    const { lineStyles, tree } = parseDocument('[A [B~x b] [C~y c]]\n\\linestyle[label="Agree_{1}", labelpos=on]{y}{x}')
    expect(lineStyles.get(linkKey('x', 'y'))?.label).toEqual({ segments: [{ text: 'Agree', script: 'normal' }, { text: '1', script: 'sub' }], position: 'on' })
    expect(tree.links).toHaveLength(1)
  })

  it('takes a label only by name, and its place only with it', () => {
    expect(() => parseDocument('[A~a [B~b b]]\n\\path["x"]{b}{a}')).toThrow(ParseError)
    expect(() => parseDocument('[A~a [B~b b]]\n\\path[labelpos=on]{b}{a}')).toThrow(/label= と一緒/)
    expect(parseDocument('[A~a [B~b b]]\n\\path[label="a, b"]{b}{a}').tree.paths?.[0].label?.segments).toEqual([{ text: 'a, b', script: 'normal' }])
  })
})
