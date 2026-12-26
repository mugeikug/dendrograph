/** Public entry point of `dendrograph-core.js`, the standalone build other web tools load
 *  (see docs/core.md). Everything exported here is a published interface: changing the
 *  shape of it, or of the objects it returns, needs a new version number. Nothing
 *  reachable from here may import MathJax, React or Office code. */
export const version = '0.10.0'

export { parseTree, parseDocument, parseSentence, ParseError } from './core/parser'
export { layoutTree, defaultLayoutOptions, placeSegments, labelSides, hasPlacedParts, spaceWidth } from './core/layout'
export { detectConnectors } from './core/movement'
export { branchLines, branchStyleOf } from './core/branchStyle'
export { resolveLineStyle, dashArray } from './core/lineStyle'
export { arrowDrawings, figureBounds, pathLines, domainShapes, roofTriangle, dropShift, sharedBranchLines } from './render/geometry'
export { doubleLinePath, rectOutline, ellipseOutline } from './render/doubleLine'
export { arrowheadSize, smallMarkerHalf } from './render/pathGeometry'
export { applyFontStyle, labelFont, bundledFont, BUNDLED_FONTS, DEFAULT_FONT_SIZE_PT } from './core/fontStyle'
export { DEFAULT_FONT_FAMILY } from './core/textWidth'

export type { ParsedDocument, TreeSize } from './core/parser'
export type { BranchStyleSpec, BranchLineType, BranchLine, SharedBranch } from './core/branchStyle'
export type { LineStyleSpec, ResolvedLineStyle, LineType, PathLineType, EndMarker, LineLabel, LineSide, ConnectorShape, PathSpec, DomainSpec } from './core/lineStyle'
export type { TreeNode, LabelSegment, LabelSpace, ScriptStyle } from './core/treeModel'
export type { LayoutOptions, LayoutNode, LayoutResult, MeasureMath } from './core/layout'
export type { MeasureText } from './core/textWidth'
export type { FontStyle, LabelFont, BundledFont, BundledFace } from './core/fontStyle'
export type { Connector } from './core/movement'
export type { ArrowDrawing, PathLine, SharedBranchLine, Extent, Point } from './render/geometry'
export type { DomainDrawing } from './render/domainGeometry'
export type { PlacedLabel } from './render/lineLabel'
