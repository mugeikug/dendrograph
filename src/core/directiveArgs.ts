import { ParseError } from './parseError'

/** One setting a directive takes, such as the width of a line. */
export interface ArgSlot {
  /** The name it is given by, as in `width=2pt`. */
  key: string
  /** How it is described in error messages. */
  ja: string
  en: string
  /** The value read from `text`, or undefined if `text` is not one. */
  read: (text: string) => unknown
  /** What it accepts, for error messages: `none / arrow`, `2pt など`. */
  accepts: string
  acceptsEn: string
  /** Only taken when named (`label="..."`): it would take any value written alone. */
  namedOnly?: boolean
}

/** Splits a directive's `[...]` contents at the commas between its values: not at those
 *  inside "..." or (...), as in `label="a, b"` or `rgb(0, 0, 0)`. */
export function splitArgs(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let quoted = false
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '\\') {
      i++
      continue
    }
    if (ch === '"') quoted = !quoted
    else if (!quoted && ch === '(') depth++
    else if (!quoted && ch === ')') depth--
    else if (!quoted && depth === 0 && ch === ',') {
      parts.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(text.slice(start).trim())
  return parts
}

/** The text of a value, without the "..." around it (with `\"` read as `"`). */
export function unquote(text: string): string {
  const t = text.trim()
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) return t.slice(1, -1).replace(/\\(["\\])/g, '$1')
  return t
}

/** Reads a directive's values into its slots. A value written `key=value` goes to that
 *  slot. One written alone goes to the first slot still empty that accepts it, in the
 *  order of `slots`: so the values can be written in that order, as before, and any
 *  value only one slot accepts (a line type, a color) can be written anywhere. Empty
 *  values (`4pt,,`) are skipped. */
export function readArgs(
  text: string,
  slots: ArgSlot[],
  command: string,
  position: number,
): Map<string, unknown> {
  const values = new Map<string, unknown>()
  const fail = (ja: string, en: string): never => {
    throw new ParseError(`\\${command} の${ja}`, `In \\${command}, ${en}`, position)
  }
  for (const part of splitArgs(text)) {
    if (part === '') continue
    const named = /^([A-Za-z]+)\s*=\s*([\s\S]*)$/.exec(part)
    if (named) {
      const key = named[1].toLowerCase()
      const slot = slots.find((s) => s.key === key)
      if (!slot) fail(`"${named[1]}" という項目はありません(使えるもの: ${slots.map((s) => s.key).join(', ')})`, `there is no setting "${named[1]}" (use one of ${slots.map((s) => s.key).join(', ')})`)
      const value = slot!.read(named[2])
      if (value === undefined) fail(`${slot!.ja}(${key}=)には ${slot!.accepts} を書いてください: "${named[2].trim()}"`, `the ${slot!.en} (${key}=) takes ${slot!.acceptsEn}: "${named[2].trim()}"`)
      if (values.has(key)) fail(`${slot!.ja}(${key}=)が2回書かれています`, `the ${slot!.en} (${key}=) is given twice`)
      values.set(key, value)
      continue
    }
    const slot = slots.find((s) => !s.namedOnly && !values.has(s.key) && s.read(part) !== undefined)
    if (!slot) {
      const anywhere = slots.find((s) => !s.namedOnly && s.read(part) !== undefined)
      if (anywhere) fail(`"${part}" を入れる所がありません(${anywhere.ja}は書かれています。2つ目なら ${slots.filter((s) => s.read(part) !== undefined).map((s) => `${s.key}=`).join(' / ')} のように名前を付けてください)`, `there is no place left for "${part}" (name it, as in ${slots.filter((s) => !s.namedOnly && s.read(part) !== undefined).map((s) => `${s.key}=`).join(' / ')})`)
      const plain = slots.filter((s) => !s.namedOnly)
      fail(`"${part}" は読めません(${plain.map((s) => `${s.ja}: ${s.accepts}`).join('、')}。${slots.filter((s) => s.namedOnly).map((s) => `${s.ja}は ${s.key}= を付けて書きます`).join('、')})`, `"${part}" is not a value it takes (${plain.map((s) => `${s.en}: ${s.acceptsEn}`).join('; ')})`)
    }
    values.set(slot!.key, slot!.read(part))
  }
  return values
}

/** A slot taking one of a few words. */
export function wordSlot<T extends string>(key: string, ja: string, en: string, words: readonly T[]): ArgSlot {
  return {
    key,
    ja,
    en,
    read: (text) => {
      const t = text.trim().toLowerCase()
      return (words as readonly string[]).includes(t) ? (t as T) : undefined
    },
    accepts: words.join(' / '),
    acceptsEn: `one of ${words.join(' / ')}`,
  }
}

/** A slot taking a share above 0 written as a percentage, such as `150%`, read as a
 *  fraction (1.5); only when named. */
export function percentSlot(key: string, ja: string, en: string): ArgSlot {
  return {
    key,
    ja,
    en,
    read: (text) => {
      const m = /^(\d+(?:\.\d+)?|\.\d+)\s*%$/.exec(text.trim())
      if (!m) return undefined
      const v = Number(m[1]) / 100
      return v > 0 ? v : undefined
    },
    accepts: '150% のような0より大きい割合',
    acceptsEn: 'a percentage above 0, such as 150%',
    namedOnly: true,
  }
}

/** A slot taking a length in pt, such as `2pt` (0 allowed when `allowZero`). */
export function pointsSlot(key: string, ja: string, en: string, allowZero = false): ArgSlot {
  return {
    key,
    ja,
    en,
    read: (text) => {
      const m = /^(\d+(?:\.\d+)?|\.\d+)\s*pt$/i.exec(text.trim())
      if (!m) return undefined
      const v = Number(m[1])
      return v > 0 || (allowZero && v === 0) ? v : undefined
    },
    accepts: '2pt のような pt 単位の値',
    acceptsEn: 'a length in pt, such as 2pt',
  }
}
