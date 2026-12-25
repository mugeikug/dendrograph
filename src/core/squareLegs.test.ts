import { describe, expect, it } from 'vitest'
import { parseDocument } from './parser'
import { defaultLayoutOptions, labelSides, layoutTree } from './layout'
import { approximateMeasureText } from './textWidth'
import { namedPart } from '../render/geometry'

// Rows drawn at 75% (\treesize), as in the reported tree: the level stretch then runs at
// the height of the words under John.
const opts = { ...defaultLayoutOptions, measureText: approximateMeasureText, scaleY: 0.75 }
const AGREE = "[ I_{[φ]}`1 [vP John_{[φ]}`1 [v' wondered-v [VP V [CP C IP]]]]]\n\\linestyle[square, circle, circle]{1}"

describe('square connectors in the layout', () => {
  it('keeps the upright stretch under John clear of the words below, spreading the branches above', () => {
    const { tree, lineStyles } = parseDocument(AGREE)
    const legX = (withStyles: boolean) => {
      const layout = layoutTree(tree, withStyles ? { ...opts, lineStyles } : opts)
      const john = namedPart('0-1-0', '1', layout, {}, opts, 1, 0.75)!
      const wondered = layout.nodesByPath.get('0-1-1-0')!
      return { leg: john.x, wordLeft: wondered.x - labelSides(wondered.node.label, opts).left }
    }
    const before = legX(false)
    expect(before.leg).toBeGreaterThan(before.wordLeft) // through "wondered-v"
    const after = legX(true)
    expect(after.leg).toBeLessThan(after.wordLeft)
  })

  it('changes nothing for curved lines', () => {
    const { tree, lineStyles } = parseDocument("[ I~1 [vP John~1 [v' wondered-v VP]]]")
    const a = layoutTree(tree, opts)
    const b = layoutTree(tree, { ...opts, lineStyles })
    expect([...b.nodesByPath.values()].map((n) => n.x)).toEqual([...a.nodesByPath.values()].map((n) => n.x))
  })
})
