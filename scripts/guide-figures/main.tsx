// Draws each notation-guide example with the app's own renderer, in a real browser (so
// text is measured with real fonts), and leaves the SVGs in #out as JSON for
// scripts/guide-figures.mjs to collect.
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { defaultLayoutOptions, layoutTree } from '../../src/core/layout'
import { detectConnectors } from '../../src/core/movement'
import { parseDocument, parseSentence } from '../../src/core/parser'
import { renderMathToSvg } from '../../src/core/mathRender'
import { canvasMeasureText } from '../../src/core/textWidth'
import { TreeCanvas } from '../../src/render/TreeCanvas'
import { applyFontStyle } from '../../src/core/fontStyle'
import { embeddedFontRules, loadBundledFont } from '../../src/render/fonts'

const noop = () => {}
// `handles: true` keeps the drag handles, to see a figure as the editor shows it.
const examples: { name: string; code: string; handles?: boolean; sentence?: boolean }[] = await (await fetch('examples.json')).json()
const out: Record<string, string> = {}
for (const { name, code, handles, sentence } of examples) {
  const { tree, lineStyles, treeSize, branchWidthPt, fontStyle } = (sentence ? parseSentence : parseDocument)(code)
  const options = applyFontStyle({ ...defaultLayoutOptions, measureText: canvasMeasureText, measureMath: renderMathToSvg, branchWidthPt: branchWidthPt ?? 1, scaleY: treeSize.height ?? 1, scaleX: treeSize.width ?? 1 }, fontStyle)
  // Measured in the bundled font only once it is in.
  if (options.font?.bundled) await loadBundledFont(options.font.bundled)
  const layout = layoutTree(tree, { ...options, lineStyles })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  flushSync(() =>
    root.render(
      <TreeCanvas
        layout={layout}
        options={options}
        adjustments={{}}
        onAdjustNode={noop}
        onResetNode={noop}
        connectors={detectConnectors(tree)}
        lineStyles={lineStyles}
        arrowAdjustments={{}}
        onAdjustArrow={noop}
        onResetArrow={noop}
        scaleX={treeSize.width ?? 1}
        scaleY={treeSize.height ?? 1}
        padding={8}
      />,
    ),
  )
  const live = host.querySelector('svg')!
  const svg = live.cloneNode(true) as SVGSVGElement
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  svg.removeAttribute('style')
  svg.removeAttribute('data-dg-font')
  // The guide shows each figure as an <img>, which can use no font the page has: the
  // bundled font goes into the SVG, as when the app saves it.
  const rules = await embeddedFontRules(live)
  if (rules) {
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
    style.textContent = rules
    svg.prepend(style)
  }
  if (!handles) svg.querySelectorAll('.dg-handle').forEach((el) => el.remove())
  // As when the pointer is over every line.
  else svg.querySelectorAll('.dg-handle [opacity="0"]').forEach((el) => el.setAttribute('opacity', '1'))
  // The notation it was drawn from, so a test can tell when a figure is out of date.
  const desc = document.createElementNS('http://www.w3.org/2000/svg', 'desc')
  desc.textContent = code
  svg.prepend(desc)
  out[name] = new XMLSerializer().serializeToString(svg)
  root.unmount()
  host.remove()
}
document.getElementById('out')!.textContent = JSON.stringify(out).replace(/</g, '\\u003c')
