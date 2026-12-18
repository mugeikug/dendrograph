/** Public entry point of `dendrograph-core.js`, the standalone build other web tools load
 *  (see docs/core.md). Everything exported here is a published interface: changing the
 *  shape of it, or of the objects it returns, needs a new version number. Nothing
 *  reachable from here may import MathJax, React or Office code. */
export const version = '0.1.0'

export { parseTree, ParseError } from './core/parser'
export { layoutTree, defaultLayoutOptions } from './core/layout'
export { detectConnectors } from './core/movement'

export type { TreeNode, LabelSegment, ScriptStyle } from './core/treeModel'
export type { LayoutOptions, LayoutNode, LayoutResult, MeasureMath } from './core/layout'
export type { MeasureText } from './core/textWidth'
export type { Connector } from './core/movement'
