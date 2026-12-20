import { describe, expect, it } from 'vitest'
import { parseDocument } from './core/parser'

const guides = import.meta.glob<string>('../public/notation-guide*.html', { query: '?raw', import: 'default', eager: true })

/** The notation examples, minus those a wide gap puts side by side in one box. */
const examples = (html: string) => [...html.matchAll(/<div class="code">([\s\S]*?)<\/div>/g)].flatMap((m) => m[1].split(/ {4,}/))

describe('notation guides', () => {
  it('show the same examples in both languages, and every one can be read', () => {
    const [a, b, ...rest] = Object.values(guides).map(examples)
    expect(rest).toEqual([])
    expect(a).toEqual(b)
    expect(a.length).toBeGreaterThan(10)
    for (const example of a) expect(() => parseDocument(example)).not.toThrow()
  })
})
