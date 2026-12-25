import { describe, expect, it } from 'vitest'
import { parseDocument, parseSentence } from './core/parser'

const guides = import.meta.glob<string>('../public/notation-guide*.html', { query: '?raw', import: 'default', eager: true })
const figures = import.meta.glob<string>('../public/guide-figures/*.svg', { query: '?raw', import: 'default', eager: true })

/** The notation examples, minus those a wide gap puts side by side in one box; those of
 *  the section `sentence` are sentences. */
const examples = (html: string) =>
  [...html.matchAll(/<section class="entry" id="([^"]+)">([\s\S]*?)<\/section>/g)].flatMap((s) =>
    [...s[2].matchAll(/<div class="code">([\s\S]*?)<\/div>/g)].flatMap((m) => m[1].split(/ {4,}/).map((code) => ({ code, sentence: s[1] === 'sentence' }))),
  )

describe('notation guides', () => {
  it('show the same examples in both languages, and every one can be read', () => {
    const [a, b, ...rest] = Object.values(guides).map(examples)
    expect(rest).toEqual([])
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(10)
    expect(a.some((e) => e.sentence)).toBe(true)
    for (const { code, sentence } of a) expect(() => (sentence ? parseSentence : parseDocument)(code)).not.toThrow()
  })

  it('show each example\'s figure, drawn from that very notation (rerun `npm run guide:figures` if not)', () => {
    const decode = (t: string) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    for (const html of Object.values(guides)) {
      const blocks = [...html.matchAll(/<div class="code">([\s\S]*?)<\/div>\s*<div class="figure">([\s\S]*?)<\/div>/g)]
      expect(blocks.length).toBe([...html.matchAll(/<div class="code">/g)].length)
      // One figure box per example, never two (as when old figures were left in place).
      expect([...html.matchAll(/<div class="figure">/g)].length).toBe(blocks.length)
      for (const [, code, figure] of blocks) {
        const srcs = [...figure.matchAll(/<img src="(guide-figures\/[^"]+\.svg)"/g)].map((m) => m[1])
        const parts = code.split(/ {4,}/)
        expect(srcs.length).toBe(parts.length)
        srcs.forEach((src, i) => {
          const svg = figures[`../public/${src}`]
          expect(svg, src).toBeDefined()
          expect(decode(/<desc>([\s\S]*?)<\/desc>/.exec(svg)![1]), src).toBe(decode(parts[i]))
        })
      }
    }
  })
})
