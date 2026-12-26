import { applyBranchStyles, type BranchLineType, type BranchStyleDirective, type BranchStyleSpec } from './branchStyle'
import type { LabelSegment, LabelSpace, TreeNode } from './treeModel'
import { linkKey, type ConnectorShape, type DomainSpec, type EndMarker, type LineLabel, type LineSide, type LineStyleSpec, type LineType, type PathLineType, type PathSpec } from './lineStyle'
import { parseColor } from './color'
import { percentSlot, pointsSlot, readArgs, unquote, wordSlot, type ArgSlot } from './directiveArgs'
import { namedPlaces } from './movement'

import { ParseError } from './parseError'
import type { FontStyle } from './fontStyle'

export { ParseError }

const BRACKET_OR_WS = /[\s[\]]/

/** Inline styling for the plain-text portions of a label: `_{...}` / `^{...}` (or `_x`
 *  / `^x` for a single token) for sub/superscript, and `\it{...}` / `\bf{...}` for
 *  italic/bold -- all rendered as plain SVG/OOXML text (no MathJax involved), unlike
 *  `$...$` math segments, which are extracted separately, upstream, in
 *  `parseLabelSegments`, and never reach this function. `\it{}`/`\bf{}` always require
 *  the braces (no bare `\it x` shorthand, to keep the command's extent unambiguous).
 *  Inside a sub/superscript they style part of it (`_{[\it{q}]}`); braces are counted,
 *  so a group ends at its own "}". A name written `name right after a group's "}"
 *  (`which_{[q]}`q1`) marks the whole group, so that a line can start or end at it. A
 *  plain "{...}" group only counts as one when a name follows it: elsewhere braces
 *  inside a word stay as they are written. */
function parseInlineText(raw: string): LabelSegment[] {
  const segments: LabelSegment[] = []
  let plain = ''
  const flush = () => {
    if (plain.length > 0) segments.push({ text: plain, script: 'normal' })
    plain = ''
  }
  /** Adds a group's segments, the name (if any) on the first, spanning them all. */
  const pushGroup = (parts: LabelSegment[], anchor: string | undefined) => {
    flush()
    const kept = parts.filter((p) => p.text.length > 0)
    if (kept.length === 0) {
      if (anchor !== undefined) segments.push({ text: '', script: parts[0]?.script ?? 'normal', anchor })
      return
    }
    if (anchor !== undefined) {
      kept[0] = { ...kept[0], anchor }
      if (kept.length > 1) kept[0].anchorSpan = kept.length
    }
    segments.push(...kept)
  }
  let i = 0
  while (i < raw.length) {
    const ch = raw[i]
    // Two underscores or more are a gap, written as they are (user's choice, 2026-12-25).
    if (ch === '_' && raw[i + 1] === '_') {
      const run = /^_+/.exec(raw.slice(i))![0]
      plain += run
      i += run.length
      continue
    }
    if (ch === '_' || ch === '^') {
      const script = ch === '_' ? 'sub' : 'sup'
      if (raw[i + 1] === '{') {
        const close = matchingBrace(raw, i + 1)
        if (close >= 0) {
          const { anchor, end } = readAnchor(raw, close + 1)
          pushGroup(styledParts(raw.slice(i + 2, close), script), anchor)
          i = end
          continue
        }
      } else {
        const token = /^[^\s\x60]+/.exec(raw.slice(i + 1))
        if (token) {
          pushGroup([{ text: token[0], script }], undefined)
          i += 1 + token[0].length
          continue
        }
      }
    }
    if (ch === '\\' && /^\\(it|bf)\{/.test(raw.slice(i, i + 4))) {
      const close = matchingBrace(raw, i + 3)
      if (close >= 0) {
        const { anchor, end } = readAnchor(raw, close + 1)
        pushGroup([{ text: raw.slice(i + 4, close), script: raw[i + 1] === 'i' ? 'italic' : 'bold' }], anchor)
        i = end
        continue
      }
    }
    // `\textbar` is a "|", as in LaTeX (where `\replacebraces` makes "|" group).
    if (ch === '\\' && /^\\textbar(?![A-Za-z])/.test(raw.slice(i, i + 9))) {
      plain += '|'
      i += '\\textbar'.length
      continue
    }
    if (ch === '\\') {
      const space = readSpace(raw, i)
      if (space) {
        flush()
        segments.push({ text: '', script: 'normal', space: space.space })
        i = space.end
        continue
      }
    }
    if (ch === '{') {
      const close = matchingBrace(raw, i)
      const { anchor, end } = close >= 0 ? readAnchor(raw, close + 1) : { anchor: undefined, end: 0 }
      if (anchor !== undefined) {
        pushGroup(parseInlineText(raw.slice(i + 1, close)), anchor)
        i = end
        continue
      }
    }
    // Spaces in a row count as one, as on screen and in TeX.
    if (/\s/.test(ch)) {
      if (!plain.endsWith(' ')) plain += ' '
      i++
      continue
    }
    plain += ch
    i++
  }
  flush()
  return segments.map((seg) => (/[\uE000-\uE00D]/.test(seg.text) ? { ...seg, text: unescapeMarks(seg.text) } : seg))
}

/** TeX's spacing commands, in em: the symbol ones, then the named ones. `\ ` is the
 *  font's own space, as in TeX. */
const SPACE_SYMBOLS: Record<string, number> = { ',': 3 / 18, ':': 4 / 18, '>': 4 / 18, ';': 5 / 18, '!': -3 / 18 }
const SPACE_WORDS: Record<string, number> = { quad: 1, qquad: 2, enspace: 0.5, enskip: 0.5, thinspace: 1 / 6, negthinspace: -1 / 6 }
/** `\hspace{…}` units other than em, in pt. */
const SPACE_UNITS_PT: Record<string, number> = { pt: 1, mm: 72 / 25.4, cm: 72 / 2.54, in: 72 }

/** A spacing command at `at` (a "\"), if one is written there. A named one takes the
 *  spaces after it, as in TeX (`\quad NP`). */
function readSpace(raw: string, at: number): { space: LabelSpace; end: number } | undefined {
  const next = raw[at + 1]
  if (next === ' ') return { space: { word: true, tex: '\\ ' }, end: at + 2 }
  if (next !== undefined && SPACE_SYMBOLS[next] !== undefined) return { space: { em: SPACE_SYMBOLS[next], tex: `\\${next}` }, end: at + 2 }
  const word = /^\\([A-Za-z]+)\s*/.exec(raw.slice(at, at + 40))
  if (!word) return undefined
  if (SPACE_WORDS[word[1]] !== undefined) return { space: { em: SPACE_WORDS[word[1]], tex: `\\${word[1]}` }, end: at + word[0].length }
  const h = /^\\hspace\*?\s*\{\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*(em|pt|mm|cm|in)\s*\}/.exec(raw.slice(at, at + 60))
  if (!h) return undefined
  const value = Number(h[1])
  const space: LabelSpace = h[2] === 'em' ? { em: value, tex: `\\hspace{${h[1]}em}` } : { pt: value * SPACE_UNITS_PT[h[2]], tex: `\\hspace{${h[1]}${h[2]}}` }
  return { space, end: at + h[0].length }
}

/** Takes the spaces off both ends of a label, but not one written `\ `. */
function trimLabel(raw: string): string {
  const s = raw.replace(/^\s+/, '')
  let end = s.length
  while (end > 0 && /\s/.test(s[end - 1])) {
    let backslashes = 0
    for (let k = end - 2; k >= 0 && s[k] === '\\'; k--) backslashes++
    if (backslashes % 2 === 1) break
    end--
  }
  return s.slice(0, end)
}

/** The "}" closing the "{" at `open`, skipping escaped characters; -1 if none. */
function closingBrace(raw: string, open: number): number {
  let depth = 0
  for (let i = open; i < raw.length; i++) {
    if (raw[i] === '\\') i++
    else if (raw[i] === '{') depth++
    else if (raw[i] === '}' && --depth === 0) return i
  }
  return -1
}

/** The index of the "}" closing the "{" at `open`, counting nested braces; -1 if none. */
function matchingBrace(raw: string, open: number): number {
  let depth = 0
  for (let i = open; i < raw.length; i++) {
    if (raw[i] === '{') depth++
    else if (raw[i] === '}' && --depth === 0) return i
  }
  return -1
}

/** A sub/superscript's text, cut where `\it{...}` / `\bf{...}` style part of it. */
function styledParts(text: string, script: 'sub' | 'sup'): LabelSegment[] {
  const parts: LabelSegment[] = []
  let last = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '\\' || !/^\\(it|bf)\{/.test(text.slice(i, i + 4))) continue
    const close = matchingBrace(text, i + 3)
    if (close < 0) break
    if (i > last) parts.push({ text: text.slice(last, i), script })
    parts.push({ text: text.slice(i + 4, close), script, style: text[i + 1] === 'i' ? 'italic' : 'bold' })
    last = close + 1
    i = close
  }
  if (last < text.length || parts.length === 0) parts.push({ text: text.slice(last), script })
  return parts
}

/** The name written right after a group (see `ANCHOR`), if any, and where reading goes on. */
function readAnchor(raw: string, at: number): { anchor: string | undefined; end: number } {
  const m = new RegExp(`^${ANCHOR.slice(3, -2)}`).exec(raw.slice(at))
  return m ? { anchor: anchorName(m[1]), end: at + m[0].length } : { anchor: undefined, end: at }
}

/** Escaped characters that would otherwise mean something to the label reader ("\`" a
 *  name, "\{" "\}" a group, "\_" "\^" a sub/superscript) or the tree reader ("\[" "\]"
 *  a subtree, "\~" a name), each held as a private-use character while a label is read,
 *  then put back: a "\" before any of these symbols makes it a plain character (user's
 *  choice, 2026-12-25). "\\" is a backslash, and goes first, so that "\\_" is a
 *  backslash and a subscript. "\," "\;" "\!" and the like stay spaces, as in TeX. */
const ESCAPES: [RegExp, string, string][] = [
  [/\\\\/g, '\uE00A', '\\'],
  [/\\`/g, '\uE000', '`'],
  [/\\\[/g, '\uE001', '['],
  [/\\\]/g, '\uE002', ']'],
  [/\\\{/g, '\uE003', '{'],
  [/\\\}/g, '\uE004', '}'],
  [/\\_/g, '\uE005', '_'],
  [/\\\^/g, '\uE006', '^'],
  [/\\~/g, '\uE007', '~'],
  [/\\@/g, '\uE008', '@'],
  [/\\#/g, '\uE009', '#'],
  [/\\%/g, '\uE00B', '%'],
  [/\\&/g, '\uE00C', '&'],
  // A word that starts with "=" otherwise names a node written elsewhere (`TreeNode.shared`).
  [/\\=/g, '\uE00D', '='],
]

function escapeMarks(text: string): string {
  return ESCAPES.reduce((t, [re, mark]) => t.replace(re, mark), text)
}

function unescapeMarks(text: string): string {
  return ESCAPES.reduce((t, [, mark, ch]) => t.split(mark).join(ch), text)
}

/** A name after a group: "`name" or "`{name with spaces}", as an optional regex part
 *  capturing the name. (The plain-group form above drops the final "?", as the name is
 *  what makes it a group.) */
const ANCHOR = String.raw`(?:\x60(\{[^{}]*\}|[^\s\x60~@$\[\]{}\\_^,]+))?`

function anchorName(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined
  return (raw.startsWith('{') ? raw.slice(1, -1) : raw).trim()
}

/** Splits `raw` into plain-text chunks and `$...$` (inline) / `$$...$$` (display) math
 *  chunks, scanning left to right and escape-aware (`\$` is a literal "$", never a
 *  delimiter -- unescaped to "$" in the plain-text result). Each plain-text chunk is
 *  then run through the existing `_{}/^{}` scanner; each math chunk becomes a single
 *  `script: 'math'` segment holding the raw (unmodified) TeX source between the
 *  delimiters. An unterminated `$`/`$$` is treated as literal plain text rather than
 *  erroring, so a stray dollar sign doesn't break parsing. */
function parseLabelSegments(written: string, whole = true): LabelSegment[] {
  // Spaces at a label's ends are not drawn (a group `{ NP }` reads "NP"); `\ ` is.
  const raw = whole ? trimLabel(written) : written
  const segments: LabelSegment[] = []
  let plainStart = 0
  let i = 0

  const flushPlain = (end: number) => {
    if (end <= plainStart) return
    const chunk = raw.slice(plainStart, end).replace(/\\\$/g, '$')
    segments.push(...parseInlineText(escapeMarks(chunk)))
  }

  while (i < raw.length) {
    const ch = raw[i]
    if (ch === '\\') {
      // `\rlap{…}` / `\llap{…}`: what is inside, math and all, sticks out to that side.
      const lap = /^\\([rl])lap\s*\{/.exec(raw.slice(i, i + 12))
      const close = lap ? closingBrace(raw, i + lap[0].length - 1) : -1
      if (lap && close >= 0) {
        flushPlain(i)
        const side = lap[1] === 'r' ? 'right' : 'left'
        segments.push(...parseLabelSegments(raw.slice(i + lap[0].length, close), false).map((seg) => ({ ...seg, lap: seg.lap ?? side })))
        i = close + 1
        plainStart = i
        continue
      }
      i += 2
      continue
    }
    if (ch === '$') {
      const display = raw[i + 1] === '$'
      const delim = display ? '$$' : '$'
      const contentStart = i + delim.length
      let j = contentStart
      let closeAt = -1
      while (j < raw.length) {
        if (raw[j] === '\\') {
          j += 2
          continue
        }
        if (raw.startsWith(delim, j)) {
          closeAt = j
          break
        }
        j++
      }
      if (closeAt === -1) {
        // Unterminated -- treat the "$" as literal and keep scanning from just past it.
        i++
        continue
      }
      flushPlain(i)
      i = closeAt + delim.length
      // A name right after the formula marks it: `$x$`m`.
      const named = new RegExp(`^${ANCHOR.slice(3, -2)}`).exec(raw.slice(i))
      const anchor = named ? anchorName(named[1]) : undefined
      segments.push({ text: raw.slice(contentStart, closeAt), script: 'math', display, ...(anchor !== undefined && { anchor }) })
      if (named) i += named[0].length
      plainStart = i
      continue
    }
    i++
  }
  flushPlain(raw.length)
  return segments
}

interface ParserState {
  input: string
  pos: number
  /** The children written `=name`, and where, to be joined to their nodes at the end. */
  shared?: { node: TreeNode; pos: number }[]
}

/** A child written `=name` or `={name}` (see `TreeNode.shared`); a lone "=" is a word. */
function sharedName(word: string): string | undefined {
  if (word.length < 2 || word[0] !== '=') return undefined
  return unwrapOuterBraces(word.slice(1))
}

/** Joins each `=name` child to the node named `~name`. It may not stand for its own
 *  mother or one above her. */
function resolveShared(tree: TreeNode, s: ParserState) {
  if (!s.shared?.length) return
  const named = new Map<string, TreeNode>()
  const visit = (n: TreeNode) => {
    if (n.arrowTag !== undefined && !n.shared && !named.has(n.arrowTag)) named.set(n.arrowTag, n)
    n.children.forEach(visit)
  }
  visit(tree)
  // A name on `=name` (`=x~w`) is only for a \path to end at, so it may stand nowhere else.
  const places = namedPlaces(tree)
  for (const { node, pos } of s.shared) {
    const tag = node.arrowTag
    if (tag !== undefined && places.filter((p) => p.name === tag).length > 1) {
      throw new ParseError(
        `"=${node.shared!.name}~${tag}" の "${tag}" は \\path の端にしか使えないので、ほかの所には付けられません`,
        `The name "${tag}" on "=${node.shared!.name}~${tag}" is only for a \\path to end at, so it cannot be used anywhere else`,
        pos,
      )
    }
  }
  for (const { node, pos } of s.shared) {
    const name = node.shared!.name
    const target = named.get(name)
    if (!target) throw new ParseError(`"~${name}" の付いた節点がありません`, `No node is named "~${name}"`, pos)
    const mother = node.path.slice(0, node.path.lastIndexOf('-'))
    if (mother === target.path || mother.startsWith(`${target.path}-`)) {
      throw new ParseError(`"=${name}" は、自分を含む節点を指せません`, `"=${name}" cannot stand for a node it is part of`, pos)
    }
    node.shared = { name, path: target.path, label: target.label }
  }
}

function skipWs(s: ParserState) {
  while (s.pos < s.input.length && /\s/.test(s.input[s.pos])) s.pos++
}

/** Reads one label/word token. A "{...}" group -- wherever it appears in the token,
 *  brace-depth aware -- is read atomically, so internal spaces don't end the token
 *  early (e.g. `t~{agentive subject}` stays one token). A "$...$"/"$$...$$" math span is
 *  likewise read atomically and *without* regard to its own internal whitespace/braces/
 *  brackets (real TeX routinely has spaces and "[", "]" at top level, e.g.
 *  `\begin{bmatrix} \text{CASE} & \text{nom} \\ ... \end{bmatrix}`), so the token isn't
 *  cut short partway through a formula. Returns the raw text with braces/delimiters
 *  intact; unwrapping and math-segment extraction happen later. */
function readToken(s: ParserState): string {
  const start = s.pos
  while (s.pos < s.input.length) {
    const ch = s.input[s.pos]
    if (ch === '\\') {
      // An escaped character (e.g. "\$", "\~") is never a delimiter -- consume it and
      // whatever it escapes as one atomic unit, before any of the checks below apply.
      s.pos += 2
      continue
    }
    if (ch === '{') {
      const braceStart = s.pos
      s.pos++
      let depth = 1
      while (s.pos < s.input.length && depth > 0) {
        if (s.input[s.pos] === '\\') {
          s.pos += 2
          continue
        }
        if (s.input[s.pos] === '{') depth++
        else if (s.input[s.pos] === '}') depth--
        s.pos++
      }
      if (depth > 0) {
        throw new ParseError('"{" に対応する "}" がありません', '"{" has no matching "}"', braceStart)
      }
      continue
    }
    if (ch === '$') {
      const dollarStart = s.pos
      const delim = s.input[s.pos + 1] === '$' ? '$$' : '$'
      s.pos += delim.length
      let closed = false
      while (s.pos < s.input.length) {
        if (s.input[s.pos] === '\\') {
          s.pos += 2
          continue
        }
        if (s.input.startsWith(delim, s.pos)) {
          s.pos += delim.length
          closed = true
          break
        }
        s.pos++
      }
      if (!closed) {
        // Unterminated -- back off to just past this one "$" and keep reading normally
        // (matching `parseLabelSegments`'s fallback: a stray "$" is literal text, not
        // an error), so the token still ends correctly at the next whitespace/bracket.
        s.pos = dollarStart + 1
      }
      continue
    }
    if (BRACKET_OR_WS.test(ch)) break
    s.pos++
  }
  return s.input.slice(start, s.pos)
}

/** Unwraps `raw` if it is exactly one balanced "{...}" group (not e.g. "{a}{b}",
 *  where the first group closes before the string ends). */
function unwrapOuterBraces(raw: string): string {
  if (raw.length < 2 || raw[0] !== '{' || raw[raw.length - 1] !== '}') return raw
  let depth = 0
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\\') i++
    else if (raw[i] === '{') depth++
    else if (raw[i] === '}') {
      depth--
      if (depth === 0) return i === raw.length - 1 ? raw.slice(1, -1) : raw
    }
  }
  return raw
}

/** Finds the first top-level (brace-depth 0), unescaped "~" in `raw` and splits it
 *  into the label text before it and the arrow-tag content after (unwrapping the
 *  tag's own "{...}" if present, e.g. `t~{agentive subject}`). `\~` is a literal
 *  "~", not a marker -- skipped while scanning, then unescaped in the result. */
function extractArrowTag(raw: string): { rest: string; arrowTag?: string } {
  let depth = 0
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '\\') {
      i++ // the escaped character is never treated as a marker
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') depth--
    else if (ch === '~' && depth === 0) {
      const rest = raw.slice(0, i).replace(/\\~/g, '~')
      const arrowTag = unwrapOuterBraces(raw.slice(i + 1))
      return { rest, arrowTag }
    }
  }
  return { rest: raw.replace(/\\~/g, '~') }
}

/** A triangle's yield with each word's outer "{...}" unwrapped, as for a phrase's
 *  child words: `[NP△ {are little}]` reads "are little". Words are split at spaces
 *  outside braces and outside "$...$"/"$$...$$" math. */
function unwrapYieldWords(raw: string): string {
  const words: string[] = []
  let start = 0
  let depth = 0
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '\\') {
      i++
      continue
    }
    if (ch === '$') {
      const delim = raw[i + 1] === '$' ? '$$' : '$'
      const end = raw.indexOf(delim, i + delim.length)
      if (end >= 0) i = end + delim.length - 1
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') depth--
    else if (ch === ' ' && depth === 0) {
      words.push(raw.slice(start, i))
      start = i + 1
    }
  }
  words.push(raw.slice(start))
  return words.map(unwrapOuterBraces).join(' ')
}

const TRIANGLE_MARKERS = ['△', '▲']

/** Strips an arrow tag (`~tag` / `~{tag with spaces}`), then -- only where triangle
 *  markers are meaningful, i.e. not for bare leaf words -- a trailing triangle
 *  marker, then unwraps outer "{...}" braces from what's left. */
function parseLabelToken(
  raw: string,
  allowTriangle: boolean,
): { rest: string; isTriangle: boolean; arrowTag?: string } {
  const { rest: afterTag, arrowTag } = extractArrowTag(raw)
  let rest = afterTag
  let isTriangle = false
  if (allowTriangle) {
    for (const marker of TRIANGLE_MARKERS) {
      if (rest.endsWith(marker)) {
        isTriangle = true
        rest = rest.slice(0, -marker.length)
        break
      }
    }
    // A bare "!" (no label before it) marks an unlabeled triangle, just as a bare "△" does.
    if (!isTriangle && rest.endsWith('!')) {
      isTriangle = true
      rest = rest.slice(0, -1)
    }
  }
  rest = unwrapOuterBraces(rest)
  return { rest, isTriangle, arrowTag }
}

/** Reads the `@name` / `@{name with spaces}` written directly after a closing bracket,
 *  if there is one. With a space before it, "@name" is an ordinary word as always. */
function readBranchTag(s: ParserState): string | undefined {
  const m = /^@(?:\{([^{}]*)\}|([^\s[\]{}\\@]+))/.exec(s.input.slice(s.pos, s.pos + 200))
  if (!m) {
    if (s.input[s.pos] !== '@') return undefined
    throw new ParseError('"]@" の後に名前(番号など)が必要です', 'A name (such as a number) is needed after "]@"', s.pos)
  }
  s.pos += m[0].length
  return (m[1] ?? m[2]).trim()
}

/** Whether a triangle's yield, starting at `s.pos`, holds a phrase of its own: a "["
 *  outside braces, math and escapes, as in `[! … [read [which [! book]]] …]`. Leaves
 *  `s.pos` where it was. */
function yieldHasPhrase(s: ParserState): boolean {
  const probe: ParserState = { input: s.input, pos: s.pos }
  for (;;) {
    skipWs(probe)
    const ch = probe.input[probe.pos]
    if (ch === undefined || ch === ']') return false
    if (ch === '[') return true
    if (readToken(probe).length === 0) return false
  }
}

/** A triangle over a row of words and phrases (`TreeNode.roof`): the words between two
 *  phrases make one terminal, as a yield does, unless one of them is named with "~". */
function parseRoof(s: ParserState, path: string, label: LabelSegment[], arrowTag: string | undefined): TreeNode {
  const children: TreeNode[] = []
  let words: string[] = []
  const leaf = (segments: LabelSegment[], tag?: string): TreeNode => ({
    path: `${path}-${children.length}`,
    label: segments,
    children: [],
    isTriangle: false,
    ...(tag !== undefined && { arrowTag: tag }),
  })
  const flush = () => {
    if (words.length > 0) children.push(leaf(parseLabelSegments(unwrapYieldWords(words.join(' ')))))
    words = []
  }
  for (;;) {
    skipWs(s)
    if (s.pos >= s.input.length) throw new ParseError('"]" が閉じられていません', 'A closing "]" is missing', s.pos)
    if (s.input[s.pos] === ']') {
      s.pos++
      break
    }
    if (s.input[s.pos] === '[') {
      flush()
      children.push(parseNode(s, `${path}-${children.length}`))
      continue
    }
    const word = readToken(s)
    const { rest, arrowTag: wordTag } = parseLabelToken(word, false)
    if (wordTag === undefined) {
      words.push(word)
      continue
    }
    flush()
    children.push(leaf(parseLabelSegments(rest), wordTag))
  }
  flush()
  const branchTag = readBranchTag(s)
  return { path, label, children, isTriangle: false, roof: true, arrowTag, ...(branchTag !== undefined && { branchTag }) }
}

function parseNode(s: ParserState, path: string): TreeNode {
  if (s.input[s.pos] !== '[') {
    throw new ParseError(`"[" が必要です`, '"[" expected', s.pos)
  }
  s.pos++

  // A label is optional. Whitespace directly after "[" is the signal that it's been
  // omitted -- "[ a_{1} dog]" has no label, with "a_{1}" and "dog" as its children,
  // whereas "[a_{1} dog]" (no leading space) treats "a_{1}" itself as the label.
  // "[[NP the] [VP runs]]" (a bracket immediately after "[") is unlabeled either way.
  const hasLeadingSpace = /\s/.test(s.input[s.pos] ?? '')
  skipWs(s)

  const rawLabel = hasLeadingSpace ? '' : readToken(s)
  const { rest: labelText, isTriangle, arrowTag } = parseLabelToken(rawLabel, true)
  const label = parseLabelSegments(labelText)
  skipWs(s)

  if (isTriangle) {
    const yieldStart = s.pos
    if (yieldHasPhrase(s)) return parseRoof(s, path, label, arrowTag)
    let depth = 1
    while (s.pos < s.input.length && depth > 0) {
      const ch = s.input[s.pos]
      if (ch === '\\') s.pos++
      else if (ch === '[') depth++
      else if (ch === ']') {
        depth--
        if (depth === 0) break
      }
      s.pos++
    }
    if (s.input[s.pos] !== ']') {
      throw new ParseError('"]" が閉じられていません', 'A closing "]" is missing', s.pos)
    }
    const yieldRaw = unwrapYieldWords(
      s.input
        .slice(yieldStart, s.pos)
        .trim()
        .replace(/\s+/g, ' '),
    )
    s.pos++ // consume ']'
    const branchTag = readBranchTag(s)
    return {
      path,
      label,
      children: [],
      isTriangle: true,
      triangleYield: yieldRaw.length > 0 ? parseLabelSegments(yieldRaw) : undefined,
      arrowTag,
      ...(branchTag !== undefined && { branchTag }),
    }
  }

  const children: TreeNode[] = []
  for (;;) {
    skipWs(s)
    if (s.pos >= s.input.length) {
      throw new ParseError('"]" が閉じられていません', 'A closing "]" is missing', s.pos)
    }
    if (s.input[s.pos] === ']') {
      s.pos++
      break
    }
    if (s.input[s.pos] === '[') {
      children.push(parseNode(s, `${path}-${children.length}`))
    } else {
      const wordStart = s.pos
      const word = readToken(s)
      if (word.length === 0) {
        throw new ParseError(`予期しない文字です: "${s.input[s.pos]}"`, `Unexpected character: "${s.input[s.pos]}"`, wordStart)
      }
      // `=x~w`: a name for a \path to end at (on the branch to x from this mother).
      const { rest: shareText, arrowTag: shareTag } = extractArrowTag(word)
      const share = sharedName(shareText)
      if (share !== undefined) {
        const node: TreeNode = {
          path: `${path}-${children.length}`,
          label: [],
          children: [],
          isTriangle: false,
          shared: { name: share, path: '', label: [] },
          ...(shareTag !== undefined && { arrowTag: shareTag }),
        }
        ;(s.shared ??= []).push({ node, pos: wordStart })
        children.push(node)
        continue
      }
      const { rest: wordText, arrowTag: wordArrowTag } = parseLabelToken(word, false)
      children.push({
        path: `${path}-${children.length}`,
        label: parseLabelSegments(wordText),
        children: [],
        isTriangle: false,
        arrowTag: wordArrowTag,
      })
    }
  }

  const branchTag = readBranchTag(s)
  return { path, label, children, isTriangle: false, arrowTag, ...(branchTag !== undefined && { branchTag }) }
}

const SHAPES: ConnectorShape[] = ['curve', 'square', 'rounded']
const END_MARKERS: EndMarker[] = ['arrow', 'wedge', 'none', 'circle', 'square', 'diamond']
const LINE_TYPES: LineType[] = ['solid', 'dashed', 'dotted', 'double']
const PATH_LINE_TYPES: PathLineType[] = [...LINE_TYPES, 'wavy']
const SIDES: PathSpec['side'][] = ['above', 'below', 'left', 'right']

// A line's label: `label="..."` (or a single word without quotes), read as a node label
// is (`_{...}`, `$...$` and so on work), and where it goes.
const labelSlots: ArgSlot[] = [
  {
    key: 'label',
    ja: 'ラベル',
    en: 'label',
    read: (text) => {
      const t = unquote(text)
      return t.length > 0 ? parseLabelSegments(t) : undefined
    },
    accepts: '"Agree" のような文字列',
    acceptsEn: 'a text such as "Agree"',
    namedOnly: true,
  },
  { ...wordSlot('labelpos', 'ラベルの位置', 'label position', ['above', 'below', 'on'] as const), namedOnly: true },
]

// How big the end markers are, as a share of their default size (user's choice,
// 2026-12-26: a share, as \treesize takes, not a length).
const sizeSlots: ArgSlot[] = [
  percentSlot('tosize', 'to側の印の大きさ', 'to-end marker size'),
  percentSlot('fromsize', 'from側の印の大きさ', 'from-end marker size'),
]

const colorSlot: ArgSlot = {
  key: 'color',
  ja: '色',
  en: 'color',
  read: parseColor,
  accepts: 'gray や #808080 などの色',
  acceptsEn: 'a color such as gray or #808080',
}

// What `\linestyle[...]` and `\path[...]` take, in the order values written without a
// name fill them (see `readArgs`): the old `\linestyle[curve, arrow, none, 1pt, dashed]`
// reads as before.
const LINESTYLE_SLOTS: ArgSlot[] = [
  wordSlot('shape', '形状', 'shape', SHAPES),
  wordSlot('to', 'to側の印', 'to-end marker', END_MARKERS),
  wordSlot('from', 'from側の印', 'from-end marker', END_MARKERS),
  pointsSlot('width', '太さ', 'width'),
  wordSlot('type', '線種', 'line type', LINE_TYPES),
  colorSlot,
  // The 7th: in a sentence, whether the line runs under the words or over them (user's
  // choice, 2026-12-25). `labelpos=` takes above/below too, but only when named.
  wordSlot('side', '線の通る側', 'side', ['above', 'below'] as const),
  ...labelSlots,
  ...sizeSlots,
]
// The look of the line first, in the order `\linestyle` takes it, then where it runs.
const PATH_SLOTS: ArgSlot[] = [
  wordSlot('to', '終点の印', 'end marker', END_MARKERS),
  wordSlot('from', '始点の印', 'start marker', END_MARKERS),
  pointsSlot('width', '太さ', 'width'),
  wordSlot('type', '線種', 'line type', PATH_LINE_TYPES),
  colorSlot,
  pointsSlot('offset', '枝からの距離', 'distance from the branches', true),
  wordSlot('side', '側', 'side', SIDES),
  ...labelSlots,
  ...sizeSlots,
]

// The outline first, as for the lines (`color` is the outline's, as it is a line's
// color elsewhere), then the fill, named `fill=` when it is given a color.
const DOMAIN_SLOTS: ArgSlot[] = [
  wordSlot('shape', '形状', 'shape', ['square', 'rounded', 'hull', 'ellipse'] as const),
  pointsSlot('width', '枠線の太さ', 'outline width'),
  wordSlot('type', '枠線の線種', 'outline type', [...LINE_TYPES, 'none'] as const),
  { ...colorSlot, ja: '枠線の色', en: 'outline color' },
  pointsSlot('padding', '余白', 'padding', true),
  {
    ...colorSlot,
    key: 'fill',
    ja: '塗りの色',
    en: 'fill color',
    read: (text) => (text.trim().toLowerCase() === 'none' ? 'none' : parseColor(text)),
    accepts: 'gray や #808080 などの色、または none',
    acceptsEn: 'a color such as gray or #808080, or none',
  },
]

/** A `\linestyle` or `\path` as written: its `[...]` contents (if any) and the names in
 *  its `{...}` groups, still to be matched to nodes (see `resolveDirectives`). */
interface NamedDirective {
  command: 'linestyle' | 'path' | 'domain'
  args: string
  names: string[]
  position: number
}

const NAMED_DIRECTIVE_RE = /\\(linestyle|path|domain)(?![A-Za-z])/y

/** Reads one `\linestyle[...]{a}` / `\linestyle[...]{to}{from}` / `\path[...]{to}{from}` starting
 *  exactly at `s.pos`, if there is one, and moves `s.pos` past it. The `[...]` may be
 *  left out. */
function readNamedDirectiveAt(s: ParserState): NamedDirective | null {
  NAMED_DIRECTIVE_RE.lastIndex = s.pos
  const m = NAMED_DIRECTIVE_RE.exec(s.input)
  if (!m) return null
  const command = m[1] as NamedDirective['command']
  const position = s.pos
  s.pos = NAMED_DIRECTIVE_RE.lastIndex
  skipWs(s)
  let args = ''
  if (s.input[s.pos] === '[') {
    let quoted = false
    let i = s.pos + 1
    for (; i < s.input.length; i++) {
      const ch = s.input[i]
      if (ch === '\\') i++
      else if (ch === '"') quoted = !quoted
      else if (ch === ']' && !quoted) break
    }
    if (i >= s.input.length) {
      throw new ParseError(`\\${command} の "[" に対応する "]" がありません`, `The "[" of \\${command} has no matching "]"`, s.pos)
    }
    args = s.input.slice(s.pos + 1, i)
    s.pos = i + 1
  }
  const names: string[] = []
  for (;;) {
    const save = s.pos
    skipWs(s)
    const g = /\{([^{}]*)\}/y
    g.lastIndex = s.pos
    const n = g.exec(s.input)
    if (!n || names.length === 2) {
      s.pos = save
      break
    }
    names.push(n[1].trim())
    s.pos = g.lastIndex
  }
  if (command === 'domain') {
    if (names.length !== 1) {
      throw new ParseError('\\domain の後には、囲む節点の名前を {名前} の形で1つ書いてください', '\\domain needs the name of one node, as {name}', position)
    }
  } else if (names.length === 0 || (command === 'path' && names.length !== 2)) {
    const wanted = command === 'path' ? '{名前}{名前}' : '{名前} か {名前}{名前}'
    throw new ParseError(
      `\\${command} の後には、線を引く節点の名前を ${wanted} の形で書いてください`,
      `\\${command} needs the names of the nodes it joins, as ${command === 'path' ? '{name}{name}' : '{name} or {name}{name}'}`,
      position,
    )
  }
  return { command, args, names, position }
}

/** Matches the names in `\linestyle{to}{from}` and `\path{to}{from}` (the end markers'
 *  order) to the nodes so named, and records them on the root (`TreeNode.links`, `TreeNode.paths`). */
function resolveDirectives(tree: TreeNode, directives: NamedDirective[], lineStyles: Map<string, LineStyleSpec>, sentence = false) {
  const byName = new Map<string, { path: string; anchor?: string; slot?: boolean }[]>()
  for (const { name, node, anchor } of namedPlaces(tree)) {
    byName.set(name, [...(byName.get(name) ?? []), { path: node.path, anchor, ...(node.shared && { slot: true }) }])
  }
  const single = (d: NamedDirective, name: string): { path: string; anchor?: string; slot?: boolean } => {
    const places = byName.get(name) ?? []
    if (places[0]?.slot && d.command !== 'path') {
      throw new ParseError(
        `"=…~${name}" の名前は \\path の端にしか使えません(\\${d.command} では指せません)`,
        `A name on "=…~${name}" is only for a \\path to end at (\\${d.command} cannot use it)`,
        d.position,
      )
    }
    if (places.length === 0) {
      throw new ParseError(`\\${d.command} の "${name}" という名前(~${name} か \`${name})がどこにもありません`, `\\${d.command}: the name "${name}" (~${name} or \`${name}) is nowhere in the tree`, d.position)
    }
    if (places.length > 1) {
      throw new ParseError(
        `"${name}" は${places.length}か所にあるので、\\${d.command} の{ }では指せません。指したい所には、ほかで使っていない名前を付けてください`,
        `"${name}" is in ${places.length} places, so \\${d.command} cannot tell which one it means. Give the place a name used nowhere else`,
        d.position,
      )
    }
    return places[0]
  }
  for (const d of directives) {
    const slots = d.command === 'path' ? PATH_SLOTS : d.command === 'domain' ? DOMAIN_SLOTS : LINESTYLE_SLOTS
    const values = readArgs(d.args, slots, d.command, d.position)
    if (d.command === 'domain') {
      // An outline is drawn when its width, type or color is given; a fill, when given or when
      // nothing at all is said about the look (then a light gray, as a shading).
      const type = values.get('type') as LineType | 'none' | undefined
      const hasLine = (values.has('width') || values.has('color') || type !== undefined) && type !== 'none'
      const fill = values.get('fill') as string | undefined
      const domain: DomainSpec = {
        path: single(d, d.names[0]).path,
        shape: (values.get('shape') as DomainSpec['shape'] | undefined) ?? 'square',
        paddingPt: (values.get('padding') as number | undefined) ?? DEFAULT_DOMAIN_PADDING_PT,
      }
      if (fill !== undefined ? fill !== 'none' : !hasLine) domain.fill = fill ?? DEFAULT_DOMAIN_FILL
      if (hasLine) {
        domain.line = {
          widthPt: (values.get('width') as number | undefined) ?? 1,
          lineType: (type as LineType | undefined) ?? 'solid',
          color: (values.get('color') as string | undefined) ?? '000000',
        }
      }
      tree.domains = [...(tree.domains ?? []), domain]
      continue
    }
    if (d.command === 'linestyle') {
      const spec: LineStyleSpec = {}
      if (values.has('shape')) spec.shape = values.get('shape') as ConnectorShape
      if (values.has('to')) spec.headTo = values.get('to') as EndMarker
      if (values.has('from')) spec.headFrom = values.get('from') as EndMarker
      if (values.has('width')) spec.widthPt = values.get('width') as number
      if (values.has('type')) spec.lineType = values.get('type') as LineType
      if (values.has('color')) spec.color = values.get('color') as string
      if (values.has('side')) spec.side = values.get('side') as LineSide
      if (values.has('tosize')) spec.sizeTo = values.get('tosize') as number
      if (values.has('fromsize')) spec.sizeFrom = values.get('fromsize') as number
      // In a sentence a label goes, unless told otherwise, on the side of the line away
      // from the words.
      const label = readLineLabel(values, d, sentence ? (spec.side ?? 'below') : 'above')
      if (label) spec.label = label
      if (d.names.length === 1) {
        lineStyles.set(d.names[0], spec)
        continue
      }
      // `{to}{from}`, in the order the end markers are given (`to=` before `from=`).
      const [toName, fromName] = d.names
      const from = single(d, fromName)
      const to = single(d, toName)
      if (from.path === to.path && from.anchor === to.anchor) {
        throw new ParseError('\\linestyle の2つの名前が同じ所を指しています', 'The two names in \\linestyle are the same place', d.position)
      }
      const key = linkKey(fromName, toName)
      lineStyles.set(key, spec)
      const link = {
        fromPath: from.path,
        toPath: to.path,
        key,
        ...(from.anchor !== undefined && { fromAnchor: from.anchor }),
        ...(to.anchor !== undefined && { toAnchor: to.anchor }),
      }
      tree.links = [...(tree.links ?? []).filter((l) => l.key !== key), link]
      continue
    }
    // A \path runs along the branches, so a part of a node's text stands for the node.
    // `{to}{from}`, as for \linestyle.
    const fromPath = single(d, d.names[1]).path
    const toPath = single(d, d.names[0]).path
    const dominates = (a: string, b: string) => b.startsWith(`${a}-`)
    if (!dominates(fromPath, toPath) && !dominates(toPath, fromPath)) {
      throw new ParseError(
        `\\path の2つの節点は、一方がもう一方の下(枝をたどって行ける所)にある必要があります: {${d.names[0]}}{${d.names[1]}}`,
        `The two nodes of \\path must be one below the other, joined by branches: {${d.names[0]}}{${d.names[1]}}`,
        d.position,
      )
    }
    const path: PathSpec = {
      fromPath,
      toPath,
      offsetPt: (values.get('offset') as number | undefined) ?? DEFAULT_PATH_OFFSET_PT,
      side: (values.get('side') as PathSpec['side'] | undefined) ?? 'above',
      headFrom: (values.get('from') as EndMarker | undefined) ?? 'none',
      // An arrowhead at the end unless told otherwise, as for \linestyle (user's choice, 2026-12-22).
      headTo: (values.get('to') as EndMarker | undefined) ?? 'arrow',
      lineType: (values.get('type') as PathLineType | undefined) ?? 'solid',
      color: (values.get('color') as string | undefined) ?? '000000',
    }
    if (values.has('width')) path.widthPt = values.get('width') as number
    if (values.has('tosize')) path.sizeTo = values.get('tosize') as number
    if (values.has('fromsize')) path.sizeFrom = values.get('fromsize') as number
    const label = readLineLabel(values, d)
    if (label) path.label = label
    tree.paths = [...(tree.paths ?? []), path]
  }
}

/** The label a `\linestyle` or `\path` gives its line, if any. */
function readLineLabel(values: Map<string, unknown>, d: NamedDirective, fallback: LineLabel['position'] = 'above'): LineLabel | undefined {
  const segments = values.get('label') as LabelSegment[] | undefined
  const position = (values.get('labelpos') as LineLabel['position'] | undefined) ?? fallback
  if (!segments) {
    if (values.has('labelpos')) throw new ParseError(`\\${d.command} の labelpos= は label= と一緒に書いてください`, `In \\${d.command}, labelpos= needs a label=`, d.position)
    return undefined
  }
  return { segments, position }
}

/** A `\domain`'s defaults: room around the constituent, and the shade used when no
 *  look is given at all. */
const DEFAULT_DOMAIN_PADDING_PT = 3
const DEFAULT_DOMAIN_FILL = 'e6e6e6'

/** How far a `\path` runs from the branches when no `offset=` is given. */
const DEFAULT_PATH_OFFSET_PT = 4

// The other directives, also written after the tree:
//   \treesize[height, width]            e.g. \treesize[80%, 60%]  \treesize[80%]  \treesize[, 60%]
//   \branchstyle[width, line][...]{tag} e.g. \branchstyle[2pt, dashed][]{1}  \branchstyle[2pt]
const TREESIZE_RE = /\\treesize\s*\[([^[\]]*)\]/y
const BRANCHSTYLE_RE = /\\branchstyle((?:\s*\[[^[\]]*\])+)(?:\s*\{([^{}]*)\})?/y
const PERCENT_RE = /^(\d+(?:\.\d+)?|\.\d+)\s*%$/
const POINTS_RE = /^(\d+(?:\.\d+)?|\.\d+)\s*pt$/
const BRANCH_LINE_TYPES: BranchLineType[] = [...LINE_TYPES, 'none']

/** Height/width of the whole tree as factors (1 = 100%); a part left out is not given. */
export interface TreeSize {
  height?: number
  width?: number
}

function readTreeSizeAt(s: ParserState): TreeSize | null {
  TREESIZE_RE.lastIndex = s.pos
  const m = TREESIZE_RE.exec(s.input)
  if (!m) return null
  const parts = m[1].split(',').map((part) => part.trim())
  const factors = parts.map((part) => {
    if (part === '') return undefined
    const value = Number(PERCENT_RE.exec(part)?.[1]) / 100
    if (value > 0) return value
    throw new ParseError(
      `\\treesize には 80% のように0より大きい割合を書いてください: "${part}"`,
      `\\treesize takes percentages above 0, such as 80%: "${part}"`,
      s.pos,
    )
  })
  if (factors.length > 2) {
    throw new ParseError(
      '\\treesize に書けるのは [縦, 横] の2つまでです',
      '\\treesize takes at most two values: [height, width]',
      s.pos,
    )
  }
  s.pos = TREESIZE_RE.lastIndex
  const size: TreeSize = {}
  if (factors[0] !== undefined) size.height = factors[0]
  if (factors[1] !== undefined) size.width = factors[1]
  return size
}

// \gap[rows, trees]  e.g. \gap[50%, 0%]  \gap[150%]  \gap[, 0%]: as \treesize takes its
// values, [height, width], but 0% is allowed (trees touching).
const GAP_RE = /\\gap\s*\[([^[\]]*)\]/y

function readGapAt(s: ParserState): NonNullable<TreeNode['gap']> | null {
  GAP_RE.lastIndex = s.pos
  const m = GAP_RE.exec(s.input)
  if (!m) return null
  const parts = m[1].split(',').map((part) => part.trim())
  if (parts.length > 2) throw new ParseError('\\gap に書けるのは [縦, 横] の2つまでです', '\\gap takes at most two values: [rows, trees]', s.pos)
  const shares = parts.map((part) => {
    if (part === '') return undefined
    const m = PERCENT_RE.exec(part)
    if (m) return Number(m[1]) / 100
    throw new ParseError(`\\gap には 50% のように0以上の割合を書いてください: "${part}"`, `\\gap takes percentages of 0 or more, such as 50%: "${part}"`, s.pos)
  })
  s.pos = GAP_RE.lastIndex
  const gap: NonNullable<TreeNode['gap']> = {}
  if (shares[0] !== undefined) gap.rows = shares[0]
  if (shares[1] !== undefined) gap.trees = shares[1]
  return gap
}

function parseBranchSpec(source: string, position: number): BranchStyleSpec {
  const spec: BranchStyleSpec = {}
  for (const part of source.split(',').map((p) => p.trim())) {
    if (part === '') continue
    const widthPt = Number(POINTS_RE.exec(part)?.[1])
    if (widthPt > 0 && spec.widthPt === undefined) spec.widthPt = widthPt
    else if ((BRANCH_LINE_TYPES as string[]).includes(part) && spec.lineType === undefined) spec.lineType = part as BranchLineType
    else {
      throw new ParseError(
        `\\branchstyle の [ ] には、太さ(2pt など)と線種(${BRANCH_LINE_TYPES.join(' / ')})を1つずつ書けます: "${part}"`,
        `Each [ ] in \\branchstyle takes one width (such as 2pt) and one line type (${BRANCH_LINE_TYPES.join(' / ')}): "${part}"`,
        position,
      )
    }
  }
  return spec
}

function readBranchStyleAt(s: ParserState): BranchStyleDirective | null {
  BRANCHSTYLE_RE.lastIndex = s.pos
  const m = BRANCHSTYLE_RE.exec(s.input)
  if (!m) return null
  const specs = [...m[1].matchAll(/\[([^[\]]*)\]/g)].map((g) => parseBranchSpec(g[1], s.pos))
  s.pos = BRANCHSTYLE_RE.lastIndex
  return m[2] === undefined ? { specs } : { specs, tag: m[2].trim() }
}

// \fontstyle[face, cjkface, size, color]  e.g. \fontstyle["STIX Two Text", 10pt]  \fontstyle[sans, gray]
// A font's name is written in "..."; `serif` and `sans` stand for the defaults.
const FONTSTYLE_RE = /\\fontstyle(?![A-Za-z])\s*\[/y

function faceSlot(key: string, ja: string, en: string): ArgSlot {
  return {
    key,
    ja,
    en,
    read: (text) => {
      const t = text.trim()
      if (/^(serif|sans)$/i.test(t)) return t.toLowerCase()
      if (t.length < 2 || !t.startsWith('"') || !t.endsWith('"')) return undefined
      const name = unquote(t).trim()
      return name.length > 0 ? name : undefined
    },
    accepts: '"STIX Two Text" のように " " で囲んだフォント名、または serif / sans',
    acceptsEn: 'a font name in quotes, such as "STIX Two Text", or serif / sans',
  }
}

// The Latin face first, then the Japanese one: two names written alone fill them in
// that order.
const FONTSTYLE_SLOTS: ArgSlot[] = [
  faceSlot('face', 'フォント', 'font'),
  faceSlot('cjkface', '和文フォント', 'CJK font'),
  pointsSlot('size', '文字の大きさ', 'size'),
  { ...colorSlot, ja: '文字の色', en: 'text color' },
]

function readFontStyleAt(s: ParserState): FontStyle | null {
  FONTSTYLE_RE.lastIndex = s.pos
  if (!FONTSTYLE_RE.exec(s.input)) return null
  const position = s.pos
  let quoted = false
  let i = FONTSTYLE_RE.lastIndex
  for (; i < s.input.length; i++) {
    const ch = s.input[i]
    if (ch === '\\') i++
    else if (ch === '"') quoted = !quoted
    else if (ch === ']' && !quoted) break
  }
  if (i >= s.input.length) {
    throw new ParseError('\\fontstyle の "[" に対応する "]" がありません', 'The "[" of \\fontstyle has no matching "]"', position)
  }
  const values = readArgs(s.input.slice(FONTSTYLE_RE.lastIndex, i), FONTSTYLE_SLOTS, 'fontstyle', position)
  s.pos = i + 1
  const style: FontStyle = {}
  if (values.has('face')) style.face = values.get('face') as string
  if (values.has('cjkface')) style.cjkFace = values.get('cjkface') as string
  if (values.has('size')) style.sizePt = values.get('size') as number
  if (values.has('color')) style.color = values.get('color') as string
  return style
}

/** Everything one notation text says. */
export interface ParsedDocument {
  tree: TreeNode
  lineStyles: Map<string, LineStyleSpec>
  treeSize: TreeSize
  /** The labels' typeface, size and color, from `\fontstyle` (see `applyFontStyle`). */
  fontStyle: FontStyle
  /** Width given to all branches at once by an untagged, single-spec `\branchstyle`.
   *  Movement arrows follow it too, as they follow the app's branch-width field. */
  branchWidthPt?: number
}

/** `\newline`: what follows goes on the next row (trees) or line (a sentence). */
const NEWLINE_RE = /\\newline(?![A-Za-z])/y

function readNewlineAt(s: ParserState): boolean {
  NEWLINE_RE.lastIndex = s.pos
  if (!NEWLINE_RE.test(s.input)) return false
  s.pos = NEWLINE_RE.lastIndex
  return true
}

/** One tree, or several written one after another, side by side, `\newline` starting
 *  the next row (user's request, 2026-12-26). Several are gathered under a root that
 *  is not drawn (`TreeNode.rows`); their paths start "0-0", "0-1", and so on. */
function parseTrees(s: ParserState): TreeNode {
  const trees = [parseNode(s, '0')]
  const rows = [0]
  let broken = false
  for (;;) {
    skipWs(s)
    const at = s.pos
    if (readNewlineAt(s)) {
      broken = true
      skipWs(s)
      if (s.input[s.pos] !== '[') throw new ParseError('\\newline の後には木を書いてください', 'A tree must follow \\newline', at)
      continue
    }
    if (s.input[s.pos] !== '[') break
    trees.push(parseNode(s, `0-${trees.length}`))
    rows.push(rows[rows.length - 1] + (broken ? 1 : 0))
    broken = false
  }
  if (trees.length === 1) return trees[0]
  // The first was read as the root, "0": it is the first of the set, "0-0".
  const repath = (n: TreeNode) => {
    n.path = `0-0${n.path.slice(1)}`
    n.children.forEach(repath)
  }
  repath(trees[0])
  return { path: '0', label: [], children: trees, isTriangle: false, rows }
}

/** The directive commands, which end the tree or the sentence written before them. */
const DIRECTIVE_START_RE = /\\(linestyle|fontstyle|path|domain|branchstyle|treesize|gap|replacebraces)(?![A-Za-z])/g
const REPLACE_BRACES_RE = /\\replacebraces(?![A-Za-z])/g

/** Where "$...$" / "$$...$$" math is in `text`, as [start, end) spans ("\$" is no
 *  delimiter). An unclosed one runs to the end. */
function mathSpans(text: string): [number, number][] {
  const spans: [number, number][] = []
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') {
      i++
      continue
    }
    if (text[i] !== '$') continue
    const delim = text[i + 1] === '$' ? '$$' : '$'
    let j = i + delim.length
    while (j < text.length && !(text.startsWith(delim, j) && text[j - 1] !== '\\')) j++
    spans.push([i, Math.min(text.length, j + delim.length)])
    i = j + delim.length - 1
  }
  return spans
}

/** `\replacebraces`, written among the directives: in the tree or the sentence before
 *  them, "|" groups as "{" "}" do, and "{" "}" are characters, for writing sets such as
 *  {α, {β, γ}} without "\" (user's choice, 2026-12-26). The directives keep their "{}".
 *  A "|" opens a group after "_", "^", "`" and the commands that take one (`\it`, `\bf`,
 *  `\hspace`, `\rlap`, `\llap`), and where no group is open; any other closes the group
 *  open. `\textbar` is a "|" itself. Math is left as it is. Every character stays where
 *  it was, so that an error points at what was written: "{" "}" become the marks an
 *  escaped "\{" "\}" is read as. */
function replaceBraces(input: string): string {
  const found = [...input.matchAll(REPLACE_BRACES_RE)].map((m) => m.index)
  const math = mathSpans(input)
  const inMath = (i: number) => math.some(([a, b]) => i >= a && i < b)
  const uses = found.filter((i) => !inMath(i))
  if (uses.length === 0) return input
  const end = [...input.matchAll(DIRECTIVE_START_RE)].map((m) => m.index).find((i) => !inMath(i)) ?? input.length
  let out = ''
  let depth = 0
  let lastOpen = 0
  for (let i = 0; i < end; i++) {
    const ch = input[i]
    if (inMath(i)) {
      out += ch
      continue
    }
    if (ch === '\\') {
      out += input.slice(i, i + 2)
      i++
      continue
    }
    if (ch === '{') out += '\uE003'
    else if (ch === '}') out += '\uE004'
    else if (ch === '|') {
      const opens = depth === 0 || /(?:(?<!\\)[_^\x60]|\\(?:it|bf|rlap|llap|hspace\*?))\s*$/.test(out)
      if (opens) {
        if (depth === 0) lastOpen = i
        depth++
      } else depth--
      out += opens ? '{' : '}'
    } else out += ch
  }
  if (depth > 0) throw new ParseError('"|" で開いた括弧が閉じられていません', 'A group opened with "|" is not closed', lastOpen)
  // The directive itself has been read.
  let rest = input.slice(end)
  for (const i of uses) rest = rest.slice(0, i - end) + ' '.repeat('\\replacebraces'.length) + rest.slice(i - end + '\\replacebraces'.length)
  return out + rest
}

/** Reads a tree and the directives after it. For repeated directives, later ones win. */
export function parseDocument(written: string): ParsedDocument {
  const input = replaceBraces(written)
  const s: ParserState = { input, pos: 0 }
  skipWs(s)
  if (s.pos >= s.input.length) {
    throw new ParseError('入力が空です', 'The input is empty', s.pos)
  }
  const tree = parseTrees(s)
  resolveShared(tree, s)
  const lineStyles = new Map<string, LineStyleSpec>()
  const branchStyles: BranchStyleDirective[] = []
  const treeSize: TreeSize = {}
  const fontStyle: FontStyle = {}
  const named: NamedDirective[] = []
  for (;;) {
    skipWs(s)
    const directive = readNamedDirectiveAt(s)
    if (directive) {
      named.push(directive)
      continue
    }
    const size = readTreeSizeAt(s)
    if (size) {
      Object.assign(treeSize, size)
      continue
    }
    const gap = readGapAt(s)
    if (gap) {
      tree.gap = { ...tree.gap, ...gap }
      continue
    }
    const font = readFontStyleAt(s)
    if (font) {
      Object.assign(fontStyle, font)
      continue
    }
    const branch = readBranchStyleAt(s)
    if (!branch) break
    branchStyles.push(branch)
  }
  if (s.pos < s.input.length) {
    const extra = s.input.slice(s.pos, s.pos + 20)
    throw new ParseError(`余分な文字があります: "${extra}"`, `Unexpected text after the tree: "${extra}"`, s.pos)
  }
  applyBranchStyles(tree, branchStyles)
  resolveDirectives(tree, named, lineStyles)
  const uniform = branchStyles.filter((d) => d.tag === undefined && d.specs.length === 1 && d.specs[0].widthPt !== undefined)
  return { tree, lineStyles, treeSize, fontStyle, branchWidthPt: uniform.at(-1)?.specs[0].widthPt }
}

/** The commands that end a sentence's words: what follows them is the directives. */
const SENTENCE_DIRECTIVE_RE = /\\(linestyle|fontstyle|path|domain|branchstyle|treesize|gap|replacebraces)(?![A-Za-z])/y

/** Where a sentence's words end: at the first directive command outside braces and
 *  outside "$...$" math; the whole input if there is none. */
function sentenceEnd(input: string): number {
  let depth = 0
  let math = false
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch === '\\') {
      SENTENCE_DIRECTIVE_RE.lastIndex = i
      if (depth === 0 && !math && SENTENCE_DIRECTIVE_RE.test(input)) return i
      i++
    } else if (ch === '$') math = !math
    else if (!math && ch === '{') depth++
    else if (!math && ch === '}') depth--
  }
  return input.length
}

/** Reads a sentence with lines drawn between its words, the directives after it as in
 *  `parseDocument`: `\linestyle` and `\fontstyle`. "[" and "]" are plain characters
 *  here, as is "~"; the words are read as one label is (`_{...}`, `\it{...}`, `$...$`,
 *  names written `name after a group), so two parts named alike are joined by a line,
 *  from the later one to the earlier one (user's choice, 2026-12-25). The result is a
 *  tree of one node, marked `sentence`, to lay out and draw as any other. */
export function parseSentence(written: string): ParsedDocument {
  const input = replaceBraces(written)
  const end = sentenceEnd(input)
  const words = input.slice(0, end)
  if (words.trim() === '') {
    throw new ParseError(end < input.length ? '指定の前に文がありません' : '入力が空です', end < input.length ? 'There is no sentence before the directives' : 'The input is empty', end)
  }
  const lines = sentenceLines(words)
  if (lines.length > 1 && lines.some((l) => l.text.trim() === '')) {
    throw new ParseError('\\newline の前後には文を書いてください', 'There must be words before and after \\newline', lines.find((l) => l.text.trim() === '')!.start)
  }
  const line = (text: string, path: string): TreeNode => ({ path, label: parseLabelSegments(text.replace(/\s+/g, ' ')), children: [], isTriangle: false, sentence: true })
  const tree: TreeNode =
    lines.length === 1
      ? line(words, '0')
      : { path: '0', label: [], children: lines.map((l, i) => line(l.text.trim(), `0-${i}`)), isTriangle: false, sentence: true, rows: lines.map((_, i) => i) }
  const s: ParserState = { input, pos: end }
  const lineStyles = new Map<string, LineStyleSpec>()
  const fontStyle: FontStyle = {}
  const named: NamedDirective[] = []
  for (;;) {
    skipWs(s)
    const at = s.pos
    const directive = readNamedDirectiveAt(s)
    if (directive) {
      if (directive.command !== 'linestyle') {
        throw new ParseError(`\\${directive.command} は文では使えません`, `\\${directive.command} cannot be used in a sentence`, at)
      }
      named.push(directive)
      continue
    }
    const font = readFontStyleAt(s)
    if (font) {
      Object.assign(fontStyle, font)
      continue
    }
    // The room between a sentence's lines (its trees' share has nothing to act on).
    const gap = readGapAt(s)
    if (gap) {
      tree.gap = { ...tree.gap, ...gap }
      continue
    }
    SENTENCE_DIRECTIVE_RE.lastIndex = s.pos
    const other = SENTENCE_DIRECTIVE_RE.exec(input)
    if (other) throw new ParseError(`\\${other[1]} は文では使えません`, `\\${other[1]} cannot be used in a sentence`, s.pos)
    break
  }
  if (s.pos < s.input.length) {
    const extra = s.input.slice(s.pos, s.pos + 20)
    throw new ParseError(`余分な文字があります: "${extra}"`, `Unexpected text after the directives: "${extra}"`, s.pos)
  }
  resolveDirectives(tree, named, lineStyles, true)
  if (tree.rows) {
    // A line joins parts of one line only (user's choice, 2026-12-26).
    const lineOf = (path: string) => path.split('-')[1]
    const seen = new Map<string, string>()
    for (const { name, node } of namedPlaces(tree)) {
      const other = seen.get(name)
      if (other !== undefined && other !== lineOf(node.path)) {
        throw new ParseError(`"${name}" が別々の行にあります。線は同じ行の中でしか引けません`, `"${name}" is on two different lines: a line can only join parts of the same line`, 0)
      }
      seen.set(name, lineOf(node.path))
    }
    for (const link of tree.links ?? []) {
      if (lineOf(link.fromPath) !== lineOf(link.toPath)) {
        throw new ParseError('\\linestyle の2つの名前が別々の行にあります。線は同じ行の中でしか引けません', 'The two names in \\linestyle are on different lines: a line can only join parts of the same line', end)
      }
    }
  }
  return { tree, lineStyles, treeSize: {}, fontStyle }
}

/** A sentence's words split into lines at `\newline` (outside braces and math), with
 *  where each starts. */
function sentenceLines(words: string): { text: string; start: number }[] {
  const lines: { text: string; start: number }[] = []
  let depth = 0
  let math = false
  let start = 0
  for (let i = 0; i < words.length; i++) {
    const ch = words[i]
    if (ch === '\\') {
      NEWLINE_RE.lastIndex = i
      if (depth === 0 && !math && NEWLINE_RE.test(words)) {
        lines.push({ text: words.slice(start, i), start })
        start = NEWLINE_RE.lastIndex
        i = start - 1
      } else i++
    } else if (ch === '$') math = !math
    else if (!math && ch === '{') depth++
    else if (!math && ch === '}') depth--
  }
  lines.push({ text: words.slice(start), start })
  return lines
}

export function parseTree(input: string): TreeNode {
  return parseDocument(input).tree
}

/** The `\linestyle[...]{tag}` directives in `input`, as a tag -> spec map. */
export function parseLineStyles(input: string): Map<string, LineStyleSpec> {
  return parseDocument(input).lineStyles
}
