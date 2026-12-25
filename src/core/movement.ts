import type { TreeNode } from './treeModel'

export interface Connector {
  id: string
  /** The tail of the connector (line starts here) -- see the ordering note below. */
  fromPath: string
  /** The head of the connector -- see the ordering note below. */
  toPath: string
  /** The `~tag` this connector came from, used to look up its `\linestyle` (see
   *  core/lineStyle.ts) -- multiple connectors from a chain of 3+ same-tagged nodes
   *  all share the one tag's style. */
  tag: string
  /** Set when the line starts at a part of the node's text, named `name, rather than
   *  at the node as a whole: that name. */
  fromAnchor?: string
  /** The same, for the end. */
  toAnchor?: string
  /** When the node's text names more than one part so (a sentence: `{Can}\`1 … {__}\`1`),
   *  which of them the line starts at, counted from 0 in the order written. */
  fromOccurrence?: number
  /** The same, for the end. */
  toOccurrence?: number
}

/** Every place a name is written: on a node (`~name`), or on a part of its text
 *  (`name, with `anchor` set, and `occurrence` counting the parts of the same node so
 *  named before it), in the order they come in the notation. */
export function namedPlaces(tree: TreeNode): { name: string; node: TreeNode; depth: number; anchor?: string; occurrence?: number }[] {
  const places: { name: string; node: TreeNode; depth: number; anchor?: string; occurrence?: number }[] = []
  const walk = (node: TreeNode, depth: number) => {
    if (node.arrowTag !== undefined) places.push({ name: node.arrowTag, node, depth })
    const seen = new Map<string, number>()
    for (const seg of [...node.label, ...(node.triangleYield ?? [])]) {
      if (seg.anchor === undefined) continue
      const occurrence = seen.get(seg.anchor) ?? 0
      seen.set(seg.anchor, occurrence + 1)
      places.push({ name: seg.anchor, node, depth, anchor: seg.anchor, ...(occurrence > 0 && { occurrence }) })
    }
    node.children.forEach((child) => walk(child, depth + 1))
  }
  walk(tree, 0)
  return places
}

interface TaggedNode {
  node: TreeNode
  anchor?: string
  occurrence?: number
  depth: number
  /** Pre-order traversal index, used only to break ties when tagged nodes are at the
   *  same depth. */
  order: number
}

/** Finds every `~tag` shared by 2 or more nodes and returns one `Connector` per
 *  adjacent pair in the chain (a tag shared by exactly 2 nodes -> 1 connector; by 3
 *  -> 2 connectors linking node1-node2 and node2-node3; and so on). A tag used by only
 *  1 node produces no connector.
 *
 *  Ordering (source -> target) within the chain, and thus which end is `fromPath` vs
 *  `toPath`: nodes are sorted deepest-first (ties broken by later notation order first
 *  -- see the movement direction convention below), then connectors link each node to
 *  the next in that sorted sequence. For a plain 2-node movement pair this reproduces
 *  the original trace -> antecedent convention: the deeper node (typically a trace) is
 *  the source and the shallower node (typically the moved antecedent) is the target.
 *  For a 3+ node successive-cyclic chain, this naturally links the deepest trace up to
 *  each intermediate trace in turn, ending at the antecedent. In a sentence, where all
 *  are at one depth, the line runs from the later place (the gap) to the earlier one.
 *
 *  After those come the lines written `\linestyle[...]{a}{b}` (see `TreeNode.links`). */
export function detectConnectors(tree: TreeNode): Connector[] {
  const byTag = new Map<string, TaggedNode[]>()
  namedPlaces(tree).forEach(({ name, node, depth, anchor, occurrence }, order) => {
    byTag.set(name, [...(byTag.get(name) ?? []), { node, depth, order, ...(anchor !== undefined && { anchor }), ...(occurrence !== undefined && { occurrence }) }])
  })

  const connectors: Connector[] = []
  for (const [tag, nodes] of byTag) {
    if (nodes.length < 2) continue
    const sorted = [...nodes].sort((a, b) => (a.depth !== b.depth ? b.depth - a.depth : b.order - a.order))
    for (let i = 0; i < sorted.length - 1; i++) {
      const from = sorted[i]
      const to = sorted[i + 1]
      connectors.push({
        id: `${placeId(from.node.path, from.anchor, from.occurrence)}->${placeId(to.node.path, to.anchor, to.occurrence)}`,
        fromPath: from.node.path,
        toPath: to.node.path,
        tag,
        ...(from.anchor !== undefined && { fromAnchor: from.anchor }),
        ...(to.anchor !== undefined && { toAnchor: to.anchor }),
        ...(from.occurrence !== undefined && { fromOccurrence: from.occurrence }),
        ...(to.occurrence !== undefined && { toOccurrence: to.occurrence }),
      })
    }
  }
  // Lines written `\linestyle[...]{b}{a}` go from a to b.
  for (const link of tree.links ?? []) {
    connectors.push({
      id: `${placeId(link.fromPath, link.fromAnchor)}=>${placeId(link.toPath, link.toAnchor)}`,
      fromPath: link.fromPath,
      toPath: link.toPath,
      tag: link.key,
      ...(link.fromAnchor !== undefined && { fromAnchor: link.fromAnchor }),
      ...(link.toAnchor !== undefined && { toAnchor: link.toAnchor }),
    })
  }
  return connectors
}

/** A node, or a named part of its text, in a connector's id: the second and later parts
 *  of one node named alike get their count too. */
function placeId(path: string, anchor: string | undefined, occurrence?: number): string {
  if (anchor === undefined) return path
  return occurrence ? `${path}\`${anchor}#${occurrence}` : `${path}\`${anchor}`
}
