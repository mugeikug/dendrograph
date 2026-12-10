import { zipSync, strToU8 } from 'fflate'
import type { LayoutOptions } from '../core/layout'
import { documentXml, shapesToWpsXml, type TreeShapes } from './ooxml'

/** A minimal .docx holding just the tree, as the same anchored, ungroupable group the
 *  add-ins insert. The fallback when clipboard paste isn't available: open it in Word,
 *  select the figure, copy, and paste into the target document. */
export function treeShapesToDocx(tree: TreeShapes, opts: LayoutOptions): Uint8Array {
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '</Types>'
  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>'
  const doc =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    documentXml(tree.groupName, tree.widthEmu, tree.heightEmu, shapesToWpsXml(tree, opts))
  return zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rootRels),
    'word/document.xml': strToU8(doc),
  })
}
