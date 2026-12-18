import { useEffect, useMemo, useRef, useState } from 'react'
import { ParseError, parseLineStyles, parseTree } from './core/parser'
import { defaultLayoutOptions, layoutTree } from './core/layout'
import { canvasMeasureText } from './core/textWidth'
import { renderMathToSvg } from './core/mathRender'
import { createEntry, LibraryParseError, type TreeLibrary } from './core/library'
import { detectConnectors } from './core/movement'
import type { LineStyleSpec } from './core/lineStyle'
import { TreeCanvas, canvasSize, type Adjustments, type ArrowAdjustments, type AspectScale, type NodeAdjustment } from './render/TreeCanvas'
import { ZoomPanViewport } from './render/ZoomPanViewport'
import { copyPngToClipboard, downloadPng, downloadSvg, serialize, svgToPngBlob } from './export/imageExport'
import { buildTreeShapes, layoutToOoxml } from './export/ooxml'
import { treeShapesToGvmlPackage } from './export/gvml'
import { treeShapesToDocx } from './export/docx'
import { treeToForestCode } from './export/forest'
import { openLibraryFile, saveLibraryAsNewFile, type LibraryFileHandle } from './export/libraryFile'
import { applyAndCloseDialog, detectWordHost, insertOoxmlIntoWord as insertOoxmlIntoWordOfficeJs, openEditorDialog } from './office/officeBridge'
import { isDialogWindow, readInitialStateFromUrl, saveDialogSize } from './office/dialogState'
import {
  applyAndCloseEditorWindow,
  detectVstoHost,
  insertOoxmlIntoWord as insertOoxmlIntoWordVsto,
  openEditorWindow,
} from './office/vstoBridge'
import { copyGvmlToClipboard, detectTauriHost, saveDocxFile, saveImageFile } from './office/tauriBridge'
import './App.css'

const SAMPLE = `[S [NP△ the very old man] [VP [V saw] [NP a_{1} dog^{*}]]]`

const isDialog = isDialogWindow()
const isVsto = detectVstoHost()
const isTauri = detectTauriHost()
type HostKind = 'officejs' | 'vsto' | 'tauri' | 'browser'

function makeInitialState(): { library: TreeLibrary; activeId: string } {
  if (isDialog) {
    const initial = readInitialStateFromUrl()
    const entry = createEntry('編集中', initial?.input ?? SAMPLE)
    entry.adjustments = initial?.adjustments ?? {}
    entry.arrowAdjustments = initial?.arrowAdjustments ?? {}
    entry.aspectScale = initial?.aspectScale ?? { x: 1, y: 1 }
    entry.branchWidthPt = initial?.branchWidthPt ?? 1
    return { library: { version: 1, entries: [entry] }, activeId: entry.id }
  }
  const entry = createEntry('サンプル', SAMPLE)
  return { library: { version: 1, entries: [entry] }, activeId: entry.id }
}

function App() {
  const [{ library, activeId }, setState] = useState(makeInitialState)
  const [fileHandle, setFileHandle] = useState<LibraryFileHandle | null>(null)
  const [libraryStatus, setLibraryStatus] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<string | null>(null)
  const [hostKind, setHostKind] = useState<HostKind>('browser')
  const [insertStatus, setInsertStatus] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const activeEntry = library.entries.find((e) => e.id === activeId) ?? library.entries[0]

  useEffect(() => {
    // The VSTO host is detected synchronously from the virtual-host URL, so there's no need
    // to also try office.js's detectWordHost() -- doing so would load office.js from the
    // Microsoft CDN for nothing, defeating the VSTO edition's whole point of working offline.
    if (isVsto) {
      setHostKind('vsto')
      return
    }
    // Same for the Tauri desktop app: there's no Word host to find, and probing for one
    // would load office.js from the CDN for nothing.
    if (isTauri) {
      setHostKind('tauri')
      return
    }
    detectWordHost().then((isWord) => setHostKind(isWord ? 'officejs' : 'browser'))
  }, [])

  useEffect(() => {
    // Only the Office.js popout needs this: it's a real browser window the user can resize,
    // and remembering that size means converting pixels to a displayDialogAsync percentage on
    // next open (see officeBridge.ts). The VSTO popout is a native WinForms window that
    // remembers its own size via .NET user settings instead.
    if (!isDialog) return
    let timeoutId: number | undefined
    const onResize = () => {
      window.clearTimeout(timeoutId)
      timeoutId = window.setTimeout(() => saveDialogSize(window.innerWidth, window.innerHeight), 400)
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.clearTimeout(timeoutId)
    }
  }, [])

  const { tree, layout, options, lineStyles, error } = useMemo(() => {
    const options = { ...defaultLayoutOptions, measureText: canvasMeasureText, measureMath: renderMathToSvg, branchWidthPt: activeEntry.branchWidthPt }
    try {
      const tree = parseTree(activeEntry.input)
      // `\linestyle` directives are validated by parseTree itself (it throws the same
      // ParseError parseLineStyles would), so by the time we get here this can't throw.
      const lineStyles = parseLineStyles(activeEntry.input)
      return { tree, layout: layoutTree(tree, options), options, lineStyles, error: null as string | null }
    } catch (e) {
      const message = e instanceof ParseError ? `${e.message} (位置 ${e.position})` : String(e)
      return { tree: null, layout: null, options, lineStyles: new Map<string, LineStyleSpec>(), error: message }
    }
  }, [activeEntry.input, activeEntry.branchWidthPt])

  const connectors = useMemo(() => (tree ? detectConnectors(tree) : []), [tree])

  const updateActiveEntry = (
    patch: Partial<{
      name: string
      input: string
      adjustments: Adjustments
      arrowAdjustments: ArrowAdjustments
      aspectScale: AspectScale
      branchWidthPt: number
    }>,
  ) => {
    setState((prev) => ({
      ...prev,
      library: {
        ...prev.library,
        entries: prev.library.entries.map((e) => (e.id === prev.activeId ? { ...e, ...patch } : e)),
      },
    }))
  }

  const handleAdjustNode = (path: string, adjustment: NodeAdjustment) => {
    updateActiveEntry({ adjustments: { ...activeEntry.adjustments, [path]: adjustment } })
  }

  const handleResetNode = (path: string) => {
    if (!(path in activeEntry.adjustments)) return
    const next = { ...activeEntry.adjustments }
    delete next[path]
    updateActiveEntry({ adjustments: next })
  }

  const handleResetAll = () => updateActiveEntry({ adjustments: {}, arrowAdjustments: {} })

  const handleAdjustArrow = (id: string, adjustment: NodeAdjustment) => {
    updateActiveEntry({ arrowAdjustments: { ...activeEntry.arrowAdjustments, [id]: adjustment } })
  }

  const handleResetArrow = (id: string) => {
    if (!(id in activeEntry.arrowAdjustments)) return
    const next = { ...activeEntry.arrowAdjustments }
    delete next[id]
    updateActiveEntry({ arrowAdjustments: next })
  }

  // Aspect-ratio percentages are edited as text so the field can be blank/mid-edit;
  // only a valid positive number is committed as a scale factor.
  const handleAspectScaleChange = (axis: 'x' | 'y', percentText: string) => {
    const percent = Number(percentText)
    if (!Number.isFinite(percent) || percent <= 0) return
    updateActiveEntry({ aspectScale: { ...activeEntry.aspectScale, [axis]: percent / 100 } })
  }

  const handleResetAspectScale = () => updateActiveEntry({ aspectScale: { x: 1, y: 1 } })

  // Same text-field pattern as the aspect-ratio inputs: only a valid positive number
  // is committed, so the field can be blank/mid-edit without immediately resetting.
  const handleBranchWidthChange = (ptText: string) => {
    const pt = Number(ptText)
    if (!Number.isFinite(pt) || pt <= 0) return
    updateActiveEntry({ branchWidthPt: pt })
  }

  const handleNewEntry = () => {
    const entry = createEntry(`新規${library.entries.length + 1}`, SAMPLE)
    setState((prev) => ({ library: { ...prev.library, entries: [...prev.library.entries, entry] }, activeId: entry.id }))
  }

  const handleDeleteEntry = (id: string) => {
    let entries = library.entries.filter((e) => e.id !== id)
    if (entries.length === 0) entries = [createEntry('新規1', SAMPLE)]
    setState({
      library: { ...library, entries },
      activeId: id === activeId ? entries[0].id : activeId,
    })
  }

  const handleSaveImage = async (kind: 'svg' | 'png') => {
    const svg = svgRef.current
    if (!svg) return
    if (!isTauri) {
      if (kind === 'svg') downloadSvg(svg)
      else await downloadPng(svg)
      return
    }
    try {
      const data =
        kind === 'svg' ? new TextEncoder().encode(serialize(svg)) : new Uint8Array(await (await svgToPngBlob(svg)).arrayBuffer())
      if (await saveImageFile(data, `${activeEntry.name || 'dendrograph'}.${kind}`, kind)) setCopyStatus('画像を保存しました。')
    } catch (e) {
      setCopyStatus(`保存に失敗しました: ${String(e)}`)
    }
    setTimeout(() => setCopyStatus(null), 3000)
  }

  const handleCopyImage = async () => {
    if (!svgRef.current) return
    try {
      await copyPngToClipboard(svgRef.current)
      setCopyStatus('画像をクリップボードにコピーしました。')
    } catch (e) {
      setCopyStatus(`コピーに失敗しました: ${String(e)}`)
    }
    setTimeout(() => setCopyStatus(null), 3000)
  }

  const handleCopyForestCode = async () => {
    if (!tree) return
    try {
      await navigator.clipboard.writeText(treeToForestCode(tree))
      setCopyStatus('forestコードをクリップボードにコピーしました。')
    } catch (e) {
      setCopyStatus(`コピーに失敗しました: ${String(e)}`)
    }
    setTimeout(() => setCopyStatus(null), 3000)
  }

  const handleInsertIntoWord = async () => {
    if (!layout) return
    setInsertStatus('挿入中...')
    try {
      const ooxml = layoutToOoxml(layout, options, activeEntry.adjustments, connectors, lineStyles, activeEntry.arrowAdjustments, {
        scaleX: activeEntry.aspectScale.x,
        scaleY: activeEntry.aspectScale.y,
      })
      if (hostKind === 'vsto') {
        await insertOoxmlIntoWordVsto(ooxml)
      } else {
        await insertOoxmlIntoWordOfficeJs(ooxml)
      }
      setInsertStatus('Wordに挿入しました。図形を選択して「グループ解除」すると個別に編集できます。')
    } catch (e) {
      setInsertStatus(`挿入に失敗しました: ${String(e)}`)
    }
  }

  const currentTreeShapes = () =>
    layout
      ? buildTreeShapes(layout, options, activeEntry.adjustments, connectors, lineStyles, activeEntry.arrowAdjustments, {
          scaleX: activeEntry.aspectScale.x,
          scaleY: activeEntry.aspectScale.y,
        })
      : null

  const handleCopyForWord = async () => {
    const shapes = currentTreeShapes()
    if (!shapes) return
    try {
      await copyGvmlToClipboard(treeShapesToGvmlPackage(shapes, options))
      setInsertStatus('コピーしました。Wordで貼り付けると、編集できる図形として挿入されます(「グループ解除」で個別に編集できます)。')
    } catch (e) {
      setInsertStatus(`コピーに失敗しました: ${String(e)}　「.docxで書き出す」をお使いください。`)
    }
  }

  const handleExportDocx = async () => {
    const shapes = currentTreeShapes()
    if (!shapes) return
    const bytes = treeShapesToDocx(shapes, options)
    const fileName = `${activeEntry.name || 'dendrograph'}.docx`
    try {
      if (isTauri) {
        if (!(await saveDocxFile(bytes, fileName))) return
      } else {
        const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        a.click()
        URL.revokeObjectURL(url)
      }
      setInsertStatus('.docxを書き出しました。Wordで開いて図をコピーし、目的の文書に貼り付けてください。')
    } catch (e) {
      setInsertStatus(`書き出しに失敗しました: ${String(e)}`)
    }
  }

  const handleOpenEditor = () => {
    const state = {
      input: activeEntry.input,
      adjustments: activeEntry.adjustments,
      arrowAdjustments: activeEntry.arrowAdjustments,
      aspectScale: activeEntry.aspectScale,
      branchWidthPt: activeEntry.branchWidthPt,
    }
    const onApply = (applied: typeof state) => {
      updateActiveEntry({
        input: applied.input,
        adjustments: applied.adjustments,
        arrowAdjustments: applied.arrowAdjustments,
        aspectScale: applied.aspectScale,
        branchWidthPt: applied.branchWidthPt,
      })
    }
    if (hostKind === 'vsto') {
      openEditorWindow(state, onApply)
    } else {
      openEditorDialog(state, onApply)
    }
  }

  const handleApplyFromDialog = () => {
    const state = {
      input: activeEntry.input,
      adjustments: activeEntry.adjustments,
      arrowAdjustments: activeEntry.arrowAdjustments,
      aspectScale: activeEntry.aspectScale,
      branchWidthPt: activeEntry.branchWidthPt,
    }
    if (isVsto) {
      applyAndCloseEditorWindow(state)
    } else {
      applyAndCloseDialog(state)
    }
  }

  const handleOverwriteSave = async () => {
    if (!fileHandle) return
    try {
      await fileHandle.save(library)
      setLibraryStatus(`${fileHandle.name} に上書き保存しました。`)
    } catch (e) {
      setLibraryStatus(`保存に失敗しました: ${String(e)}`)
    }
  }

  const handleSaveLibraryAs = async () => {
    try {
      const handle = await saveLibraryAsNewFile(library)
      if (handle) {
        setFileHandle(handle)
        setLibraryStatus(`${handle.name} に保存しました。`)
      }
    } catch (e) {
      setLibraryStatus(`保存に失敗しました: ${String(e)}`)
    }
  }

  const handleOpenLibrary = async () => {
    try {
      const result = await openLibraryFile()
      if (!result) return
      const entries = result.library.entries.length > 0 ? result.library.entries : [createEntry('新規1', SAMPLE)]
      setState({ library: { version: 1, entries }, activeId: entries[0].id })
      setFileHandle(result.handle)
      setLibraryStatus(`${result.handle.name} を読み込みました。`)
    } catch (e) {
      const message = e instanceof LibraryParseError ? e.message : String(e)
      setLibraryStatus(`読み込みに失敗しました: ${message}`)
    }
  }

  const { width: contentWidth, height: contentHeight } = layout
    ? canvasSize(
        layout,
        connectors,
        options,
        activeEntry.adjustments,
        lineStyles,
        activeEntry.arrowAdjustments,
        activeEntry.aspectScale.x,
        activeEntry.aspectScale.y,
      )
    : { width: 0, height: 0 }

  return (
    <div id="app-shell" className={isDialog ? 'dialog-mode' : undefined}>
      <header>
        <h1>
          Dendrograph{isDialog ? '(編集ウィンドウ)' : ''} <span className="app-version">{__APP_VERSION__}</span>
        </h1>
        <p>ラベル付き括弧記法から樹形図を自動生成します。ノードはドラッグで位置調整、ダブルクリックで個別リセットできます。</p>
      </header>
      <main>
        <section id="editor-pane">
          {!isDialog && (
            <>
              <div id="library-toolbar">
                <button type="button" onClick={handleOpenLibrary}>
                  リストを開く
                </button>
                <button type="button" onClick={handleOverwriteSave} disabled={!fileHandle}>
                  上書き保存
                </button>
                <button type="button" onClick={handleSaveLibraryAs}>
                  名前を付けて保存
                </button>
              </div>
              <ul id="entry-list">
                {library.entries.map((e) => (
                  <li key={e.id} className={e.id === activeId ? 'active' : undefined}>
                    <button type="button" className="entry-select" onClick={() => setState((prev) => ({ ...prev, activeId: e.id }))}>
                      {e.name || '(無題)'}
                    </button>
                    <button type="button" className="entry-delete" onClick={() => handleDeleteEntry(e.id)} aria-label="削除">
                      ×
                    </button>
                  </li>
                ))}
                <li>
                  <button type="button" className="entry-add" onClick={handleNewEntry}>
                    + 新規ペア
                  </button>
                </li>
              </ul>
              {libraryStatus && <p className="status">{libraryStatus}</p>}

              <label htmlFor="entry-name">名前</label>
              <input
                id="entry-name"
                type="text"
                value={activeEntry.name}
                onChange={(e) => updateActiveEntry({ name: e.target.value })}
              />
            </>
          )}

          <label htmlFor="bracket-input">ブラケット記法</label>
          <textarea
            id="bracket-input"
            value={activeEntry.input}
            onChange={(e) => updateActiveEntry({ input: e.target.value })}
            spellCheck={false}
          />
          {error && <p className="error">{error}</p>}

          <div id="aspect-toolbar">
            <label htmlFor="aspect-x">横</label>
            <input
              id="aspect-x"
              type="number"
              min={10}
              max={400}
              step={5}
              value={Math.round(activeEntry.aspectScale.x * 100)}
              onChange={(e) => handleAspectScaleChange('x', e.target.value)}
            />
            <span>%</span>
            <label htmlFor="aspect-y">縦</label>
            <input
              id="aspect-y"
              type="number"
              min={10}
              max={400}
              step={5}
              value={Math.round(activeEntry.aspectScale.y * 100)}
              onChange={(e) => handleAspectScaleChange('y', e.target.value)}
            />
            <span>%</span>
            <button
              type="button"
              onClick={handleResetAspectScale}
              disabled={activeEntry.aspectScale.x === 1 && activeEntry.aspectScale.y === 1}
            >
              100%に戻す
            </button>
          </div>

          <div id="branch-width-toolbar">
            <label htmlFor="branch-width">枝の太さ</label>
            <input
              id="branch-width"
              type="number"
              min={0.25}
              max={10}
              step={0.25}
              value={activeEntry.branchWidthPt}
              onChange={(e) => handleBranchWidthChange(e.target.value)}
            />
            <span>pt</span>
          </div>

          <div id="toolbar">
            <button
              type="button"
              onClick={handleResetAll}
              disabled={Object.keys(activeEntry.adjustments).length === 0 && Object.keys(activeEntry.arrowAdjustments).length === 0}
            >
              位置をすべてリセット
            </button>
            <button type="button" onClick={() => handleSaveImage('svg')} disabled={!layout}>
              {isTauri ? 'SVGで保存' : 'SVGをダウンロード'}
            </button>
            <button type="button" onClick={() => handleSaveImage('png')} disabled={!layout}>
              {isTauri ? 'PNGで保存' : 'PNGをダウンロード'}
            </button>
            <button type="button" onClick={handleCopyImage} disabled={!layout}>
              画像をコピー
            </button>
            <button type="button" onClick={handleCopyForestCode} disabled={!tree}>
              forestコードをコピー
            </button>
            {isDialog ? (
              <button type="button" onClick={handleApplyFromDialog}>
                タスクペインに反映して閉じる
              </button>
            ) : (
              <>
                {(hostKind === 'officejs' || hostKind === 'vsto') && (
                  <button type="button" onClick={handleInsertIntoWord} disabled={!layout}>
                    Wordに挿入
                  </button>
                )}
                {hostKind === 'tauri' && (
                  <button type="button" onClick={handleCopyForWord} disabled={!layout}>
                    Word用にコピー
                  </button>
                )}
                {(hostKind === 'tauri' || hostKind === 'browser') && (
                  <button type="button" onClick={handleExportDocx} disabled={!layout}>
                    .docxで書き出す
                  </button>
                )}
                {(hostKind === 'officejs' || hostKind === 'vsto') && (
                  <button type="button" onClick={handleOpenEditor}>
                    大きな画面で編集
                  </button>
                )}
              </>
            )}
          </div>
          {copyStatus && <p className="status">{copyStatus}</p>}
          {insertStatus && <p className="status">{insertStatus}</p>}
        </section>
        <section id="preview-pane">
          {layout && (
            <ZoomPanViewport contentWidth={contentWidth} contentHeight={contentHeight} height={isDialog ? '80vh' : 340}>
              <TreeCanvas
                ref={svgRef}
                layout={layout}
                options={options}
                adjustments={activeEntry.adjustments}
                onAdjustNode={handleAdjustNode}
                onResetNode={handleResetNode}
                connectors={connectors}
                lineStyles={lineStyles}
                arrowAdjustments={activeEntry.arrowAdjustments}
                onAdjustArrow={handleAdjustArrow}
                onResetArrow={handleResetArrow}
                scaleX={activeEntry.aspectScale.x}
                scaleY={activeEntry.aspectScale.y}
              />
            </ZoomPanViewport>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
