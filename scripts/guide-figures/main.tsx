// Draws each notation-guide example with the app's own renderer, in a real browser (so
// text is measured with real fonts), and leaves the SVGs in #out as JSON for
// scripts/guide-figures.mjs to collect.
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { defaultLayoutOptions, layoutTree } from '../../src/core/layout'
import { detectConnectors } from '../../src/core/movement'
import { parseDocument } from '../../src/core/parser'
import { renderMathToSvg } from '../../src/core/mathRender'
import { canvasMeasureText } from '../../src/core/textWidth'
import { TreeCanvas } from '../../src/render/TreeCanvas'

const noop = () => {}
const examples: { name: string; code: string }[] = await (await fetch('examples.json')).json()
const out: Record<string, string> = {}
for (const { name, code } of examples) {
  const { tree, lineStyles, treeSize, branchWidthPt } = parseDocument(code)
  const options = { ...defaultLayoutOptions, measureText: canvasMeasureText, measureMath: renderMathToSvg, branchWidthPt: branchWidthPt ?? 1 }
  const layout = layoutTree(tree, options)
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
  const svg = host.querySelector('svg')!.cloneNode(true) as SVGSVGElement
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  svg.removeAttribute('style')
  svg.querySelectorAll('.dg-handle').forEach((el) => el.remove())
  // The notation it was drawn from, so a test can tell when a figure is out of date.
  const desc = document.createElementNS('http://www.w3.org/2000/svg', 'desc')
  desc.textContent = code
  svg.prepend(desc)
  out[name] = new XMLSerializer().serializeToString(svg)
  root.unmount()
  host.remove()
}
document.getElementById('out')!.textContent = JSON.stringify(out).replace(/</g, '\\u003c')
