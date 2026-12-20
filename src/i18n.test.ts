import { afterEach, describe, expect, it } from 'vitest'
import { ParseError, parseTree } from './core/parser'
import { LibraryParseError, parseLibrary } from './core/library'
import { setLang, tr } from './i18n'

const JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/

afterEach(() => setLang('ja'))

describe('display language', () => {
  it('starts in Japanese here and switches', () => {
    expect(tr('あ', 'a')).toBe('あ')
    setLang('en')
    expect(tr('あ', 'a')).toBe('a')
  })

  it.each(['', 'x', '[S', '[NP! a', '[{S a]', '[S a] b', '[S a]\\linestyle[x, none, none, 1pt, solid]{1}', '[S a]\\linestyle[curve, none, none, 1pt, x]{1}'])(
    'words the notation error for %j in both languages',
    (input) => {
      let error: unknown
      try {
        parseTree(input)
      } catch (e) {
        error = e
      }
      expect(error).toBeInstanceOf(ParseError)
      expect((error as ParseError).message).toMatch(JAPANESE)
      expect((error as ParseError).messageEn).not.toMatch(JAPANESE)
    },
  )

  it('words list-file errors in the current language', () => {
    setLang('en')
    for (const text of ['x', '{}', '{"entries":[{}]}']) {
      expect(() => parseLibrary(text)).toThrow(LibraryParseError)
      expect(() => parseLibrary(text)).not.toThrow(JAPANESE)
    }
  })
})
