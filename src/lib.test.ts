import { describe, expect, it } from 'vitest'
import * as core from './lib'

const sources = import.meta.glob<string>('./**/*.ts', { query: '?raw', import: 'default', eager: true })

/** Every module reachable from `file` (a key of `sources`) through static
 *  imports/re-exports; packages appear under their bare name. */
function reachable(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen
  seen.add(file)
  for (const m of sources[file].matchAll(/(?:from|import)\s+'([^']+)'/g)) {
    if (!m[1].startsWith('.')) seen.add(m[1])
    else reachable(`.${new URL(`${m[1]}.ts`, new URL(file, 'file:///')).pathname}`, seen)
  }
  return seen
}

describe('standalone core (src/lib.ts)', () => {
  it('exposes exactly the published functions', () => {
    expect(Object.keys(core).sort()).toEqual(
      ['ParseError', 'arrowDrawings', 'branchLines', 'branchStyleOf', 'dashArray', 'figureBounds', 'parseDocument', 'parseSentence', 'resolveLineStyle', 'defaultLayoutOptions', 'detectConnectors', 'domainShapes', 'dropShift', 'applyFontStyle', 'labelFont', 'bundledFont', 'BUNDLED_FONTS', 'DEFAULT_FONT_SIZE_PT', 'DEFAULT_FONT_FAMILY', 'layoutTree', 'parseTree', 'pathLines', 'roofTriangle', 'placeSegments', 'labelSides', 'hasPlacedParts', 'spaceWidth', 'version', 'doubleLinePath', 'rectOutline', 'ellipseOutline', 'arrowheadSize', 'smallMarkerHalf', 'sharedBranchLines'].sort(),
    )
  })

  it('depends on no package, MathJax included', () => {
    const files = [...reachable('./lib.ts')]
    expect(files).toContain('./core/layout.ts')
    expect(files.filter((f) => !f.endsWith('.ts'))).toEqual([])
    expect(files.some((f) => f.endsWith('mathRender.ts'))).toBe(false)
  })

  it('reports where a notation error is', () => {
    const error = (() => {
      try {
        core.parseTree('[S [NP a] b')
      } catch (e) {
        return e
      }
    })()
    expect(error).toBeInstanceOf(core.ParseError)
    expect((error as core.ParseError).position).toBe(11)
  })

  it('lays out a label with math as one line of its source text', () => {
    const { root } = core.layoutTree(core.parseTree('[S $x^2$ b]'), { measureText: (t) => t.length * 10 })
    expect(root.children[0].width).toBe(3 * 10 + 12)
    expect(root.children[0].y).toBe(core.defaultLayoutOptions.rowHeight)
  })
})
