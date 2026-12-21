import { describe, expect, it } from 'vitest'
import { layoutTree, defaultLayoutOptions } from './layout'
import { branchStyleOf } from './branchStyle'
import { ParseError, parseDocument, parseTree } from './parser'
import { buildTreeShapes, layoutToOoxml } from '../export/ooxml'
import { connectorObstacles } from '../render/geometry'

const TREE = '[CP [NP! which book]@3 [VP buy t]@2]@1'
/** [CP-left, CP-right, NP outline, VP-left, VP-right], as "width line". */
function looks(directives: string, tree = TREE): string[] {
  const cp = parseTree(`${tree}\n${directives}`)
  const [np, vp] = cp.children
  return [[cp, 0], [cp, 1], [np, 0], [vp, 0], [vp, 1]].map(([n, i]) => {
    const s = branchStyleOf(n as typeof cp, i as number, 1)
    return `${s.widthPt} ${s.lineType}`
  })
}

describe('\\branchstyle', () => {
  it.each([
    ['', ['1 solid', '1 solid', '1 solid', '1 solid', '1 solid']],
    ['\\branchstyle[2pt, dashed]', ['2 dashed', '2 dashed', '2 dashed', '2 dashed', '2 dashed']],
    ['\\branchstyle[2pt, dashed]{1}', ['2 dashed', '2 dashed', '1 solid', '1 solid', '1 solid']],
    ['\\branchstyle[2pt, dashed][]{1}', ['2 dashed', '1 solid', '1 solid', '1 solid', '1 solid']],
    ['\\branchstyle[][1.5pt, dotted]{1}', ['1 solid', '1.5 dotted', '1 solid', '1 solid', '1 solid']],
    ['\\branchstyle[2pt][dotted]', ['2 solid', '1 dotted', '2 solid', '2 solid', '1 dotted']],
    ['\\branchstyle[none]{3}', ['1 solid', '1 solid', '1 none', '1 solid', '1 solid']],
    // Tagged over whole-tree whatever the order, part by part.
    ['\\branchstyle[dashed]{1}\\branchstyle[2pt, dotted]', ['2 dashed', '2 dashed', '2 dotted', '2 dotted', '2 dotted']],
    ['\\branchstyle [ dashed , 2pt ] [ ] { 1 }', ['2 dashed', '1 solid', '1 solid', '1 solid', '1 solid']],
  ])('%s', (directives, expected) => {
    expect(looks(directives)).toEqual(expected)
  })

  it('reports an untagged single width as the width of the whole tree', () => {
    expect(parseDocument(`${TREE}\\branchstyle[2pt]`).branchWidthPt).toBe(2)
    expect(parseDocument(`${TREE}\\branchstyle[2pt][]`).branchWidthPt).toBeUndefined()
    expect(parseDocument(`${TREE}\\branchstyle[2pt]{1}`).branchWidthPt).toBeUndefined()
  })

  it.each(['\\branchstyle[2]', '\\branchstyle[0pt]', '\\branchstyle[2pt, 3pt]', '\\branchstyle[wavy]', '\\branchstyle', '\\treesize[80]', '\\treesize[0%]', '\\treesize[1%,2%,3%]'])(
    'rejects %s at its own position',
    (directive) => {
      let error: unknown
      try {
        parseTree(`[S a] ${directive}`)
      } catch (e) {
        error = e
      }
      expect(error).toBeInstanceOf(ParseError)
      expect((error as ParseError).position).toBe(6)
    },
  )
})

describe(']@name', () => {
  it('names a bracket only directly after "]"', () => {
    expect(parseTree('[S a]@1').branchTag).toBe('1')
    expect(parseTree('[S a]@{top node}').branchTag).toBe('top node')
    expect(parseTree('[S [NP a] @1]').children[1].label[0].text).toBe('@1')
    expect(parseTree('[S a@b]').children[0].label[0].text).toBe('a@b')
    expect(parseTree('[S a]')).not.toHaveProperty('branchTag')
  })

  it('needs a name', () => {
    expect(() => parseTree('[S [NP a]@ b]')).toThrow(ParseError)
  })
})

describe('\\treesize', () => {
  it.each([
    ['\\treesize[75%, 90%]', { height: 0.75, width: 0.9 }],
    ['\\treesize[75%]', { height: 0.75 }],
    ['\\treesize[, 90%]', { width: 0.9 }],
  ])('%s', (directive, expected) => {
    expect(parseDocument(`[S a b]${directive}`).treeSize).toEqual(expected)
  })
})

describe('a branch running through an unlabelled node', () => {
  const source = (cp = '[][dashed]') => `[CP {which book} [ {} [VP buy t]]@1]@2 \\branchstyle[none][dashed]{1} \\branchstyle${cp}{2}`
  const layout = layoutTree(parseTree(source()))
  const wordLines = (l = layout, adjustments = {}) =>
    buildTreeShapes(l, defaultLayoutOptions, adjustments).shapes.filter((s) => s.kind === 'line')

  it('is one line in Word, the "none" branch being left out', () => {
    expect(wordLines().map((s) => s.lineType)).toEqual(['solid', 'dashed', 'solid', 'solid'])
    expect(layoutToOoxml(layout, defaultLayoutOptions, {})).toMatch(/<\/a:solidFill><a:custDash><a:ds d="\d+" sp="\d+"\/><\/a:custDash><\/a:ln>/)
  })

  it('keeps the angle of its sister branch', () => {
    const at = (path: string) => layout.nodesByPath.get(path)!
    const top = at('0').y + defaultLayoutOptions.fontSize + defaultLayoutOptions.labelGap
    const left = (at('0').x - at('0-0').x) / (at('0-0').y - top)
    const right = (at('0-1-1').x - at('0').x) / (at('0-1-1').y - top)
    expect(right).toBeCloseTo(left)
  })

  it('keeps the moved subtree inside the canvas and clear of its neighbours', () => {
    const { nodesByPath, width } = layoutTree(parseTree(`[X ${source().split(' \\')[0]} [YP [Z a] b]] \\branchstyle[none][]{1}`))
    const edge = (path: string, side: number) => nodesByPath.get(path)!.x + (side * nodesByPath.get(path)!.width) / 2
    // VP and Z's child share a row.
    expect(edge('0-0-1-1', 1) + defaultLayoutOptions.siblingGap).toBeLessThanOrEqual(edge('0-1-0-0', -1) + 0.01)
    expect(edge('0-1-1', 1)).toBeLessThanOrEqual(width)
    expect(edge('0-0-1-1-1', 1)).toBeLessThanOrEqual(width)
  })

  it('is two lines where the style changes or the user has dragged the node', () => {
    expect(wordLines(layoutTree(parseTree(source('[]'))))).toHaveLength(5)
    expect(wordLines(layout, { '0-1': { dx: 5, dy: 0 } })).toHaveLength(5)
  })

  it('goes through several such nodes', () => {
    const l = layoutTree(parseTree('[A b [ {} [ {} [C d e]]@1]@1]\\branchstyle[none][]{1}'))
    expect(wordLines(l)).toHaveLength(4)
  })

  it('does not make arrows dodge the undrawn branch', () => {
    expect(connectorObstacles(layout, {}, defaultLayoutOptions).segments).toHaveLength(4)
  })

  it('leaves unlabelled nodes with two drawn branches alone', () => {
    const plain = layoutTree(parseTree('[CP {which book} [ a [VP buy t]]]'))
    expect(wordLines(plain)).toHaveLength(6)
  })
})
