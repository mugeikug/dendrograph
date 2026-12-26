import type { LabelSegment, TreeNode } from '../core/treeModel'

function escapeForestText(text: string): string {
  // LaTeX-special characters, plus forest's own tree-structure delimiters "[" and "]".
  // Each character is replaced once: the "{}" of a command put in for one is not
  // escaped again (a backslash came out as "\textbackslash\{\}").
  const commands: Record<string, string> = {
    '\\': '\\textbackslash{}',
    '^': '\\^{}',
    '~': '\\~{}',
    // A "|" in text is an em dash in LaTeX's old font encoding.
    '|': '\\textbar{}',
    '[': '{[}',
    ']': '{]}',
  }
  return text.replace(/[\\{}%#&_$^~|[\]]/g, (ch) => commands[ch] ?? `\\${ch}`)
}

function segmentsToLatex(segments: LabelSegment[] | undefined): string {
  if (!segments) return ''
  const styled = (seg: LabelSegment, text: string) =>
    seg.style === 'italic' ? `\\textit{${text}}` : seg.style === 'bold' ? `\\textbf{${text}}` : text
  let out = ''
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]
    if (seg.lap !== undefined) {
      // As written: `\rlap{…}` / `\llap{…}` around the parts in it.
      let end = i
      while (end < segments.length && segments[end].lap === seg.lap) end++
      const inner = segments.slice(i, end).map(({ lap: _, ...rest }) => rest)
      out += `\\${seg.lap === 'right' ? 'r' : 'l'}lap{${segmentsToLatex(inner)}}`
      i = end - 1
      continue
    }
    if (seg.space) {
      // `{}` ends a command name before the text after it (`\quad{}NP`).
      out += /[A-Za-z]$/.test(seg.space.tex) ? `${seg.space.tex}{}` : seg.space.tex
      continue
    }
    // A math segment's `text` is already raw TeX math source (from Dendrograph's own
    // `$...$`/`$$...$$` notation) -- passed through completely unescaped, re-wrapped
    // in the same delimiters, so the user's own LaTeX compiler typesets it for real.
    if (seg.script === 'math') out += seg.display ? `$$${seg.text}$$` : `$${seg.text}$`
    else if (seg.script === 'sub' || seg.script === 'sup') {
      // A sub/superscript styled in parts is one script, its parts side by side in it.
      let text = ''
      for (; i < segments.length && segments[i].script === seg.script; i++) text += styled(segments[i], escapeForestText(segments[i].text))
      i--
      out += `$${seg.script === 'sub' ? '_' : '^'}{\\text{${text}}}$`
    } else if (seg.script === 'italic') out += `\\textit{${escapeForestText(seg.text)}}`
    else if (seg.script === 'bold') out += `\\textbf{${escapeForestText(seg.text)}}`
    else out += escapeForestText(seg.text)
  }
  return out
}

/** forest options for the branch leading down to a node's `index`-th child, where the
 *  notation says something about it (forest keeps an edge's look on the child). */
function edgeOptions(parent: TreeNode, index: number): string {
  const style = parent.branchStyles?.[index]
  if (!style) return ''
  if (style.lineType === 'none') return ', no edge'
  const parts = [
    // TikZ knows dashed, dotted and double by these names.
    style.lineType && style.lineType !== 'solid' ? style.lineType : '',
    style.widthPt !== undefined ? `line width=${style.widthPt}pt` : '',
  ].filter(Boolean)
  return parts.length > 0 ? `, edge={${parts.join(', ')}}` : ''
}

function nodeToForest(node: TreeNode, indent: string, options = ''): string {
  // Labels are wrapped in {} so a literal "[" or "]" in the text (e.g. from a leaf
  // read verbatim) can't be mistaken for forest's own tree-structure brackets.
  const label = `{${segmentsToLatex(node.label)}}${options}`
  if (node.isTriangle) {
    const yieldText = `{${segmentsToLatex(node.triangleYield)}}`
    // `roof` (linguistics library) turns the edge *above* the node it is given to into a
    // triangle, so it belongs on the yield, not on the phrase (checked by compiling).
    // A roof is a path of its own that `no edge` also removes.
    return `${indent}[${label}\n${indent}  [${yieldText}, roof${edgeOptions(node, 0)}]\n${indent}]`
  }
  if (node.children.length === 0) {
    return `${indent}[${label}]`
  }
  if (node.roof) {
    // A triangle from this node over its children, which hang without edges.
    const outline = edgeOptions(node, 0)
    const roof = outline === ', no edge' ? '' : `, tikz={\\draw${outline.startsWith(', edge={') ? `[${outline.slice(8, -1)}]` : ''} (.south) -- (!1.north west) -- (!l.north east) -- cycle;}`
    const children = node.children.map((c) => nodeToForest(c, `${indent}  `, ', no edge')).join('\n')
    return `${indent}[${label}${roof}\n${children}\n${indent}]`
  }
  // A child written `=name` is left out: forest has no branch to a node under another
  // mother (user's choice, 2026-12-26).
  const kept = node.children.flatMap((c, i) => (c.shared ? [] : [nodeToForest(c, `${indent}  `, edgeOptions(node, i))]))
  if (kept.length === 0) return `${indent}[${label}]`
  return `${indent}[${label}\n${kept.join('\n')}\n${indent}]`
}

export interface ForestExportOptions {
  /** Wrap the tree in a standalone \begin{forest}...\end{forest} block (default)
   *  vs. just the bracket body, for pasting into an existing forest environment. */
  standalone?: boolean
}

/** Converts the tree's structure and labels (not manual on-screen positions -- forest
 *  has its own layout engine with a different model) into forest/TikZ LaTeX code. */
export function treeToForestCode(tree: TreeNode, options: ForestExportOptions = {}): string {
  // Several trees (`TreeNode.rows`) are a forest each: side by side with a \quad between
  // them, a row under another after a blank line. Lines between them are left out, as
  // all lines are.
  if (tree.rows) {
    const rows = tree.rows
    const one = tree.children.map((c) => treeToForestCode(c, options))
    if (options.standalone === false) return one.join('\n')
    return one.map((code, i) => (i === 0 ? code : `${rows[i] === rows[i - 1] ? '\\quad\n' : '\n\n\\bigskip\n\n'}${code}`)).join('')
  }
  const body = nodeToForest(tree, '  ')
  if (options.standalone === false) return body
  return `\\begin{forest}\n  for tree={\n    parent anchor=south,\n    child anchor=north,\n    align=center,\n    edge={-},\n  }\n${body}\n\\end{forest}`
}
