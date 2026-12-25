import { useEffect, useMemo, useRef, useState } from 'react'
import { ParseError, parseDocument, parseSentence, type TreeSize } from './core/parser'
import { defaultLayoutOptions, layoutTree } from './core/layout'
import { canvasMeasureText } from './core/textWidth'
import { applyFontStyle, type FontStyle } from './core/fontStyle'
import { fontInstalled, loadBundledFont } from './render/fonts'
import { renderMathToSvg } from './core/mathRender'
import { createEntry, LibraryParseError, type EntryMode, type TreeLibrary } from './core/library'
import { detectConnectors } from './core/movement'
import type { LineStyleSpec } from './core/lineStyle'
import { TreeCanvas, canvasSize, type Adjustments, type ArrowAdjustments, type AspectScale, type NodeAdjustment } from './render/TreeCanvas'
import { supersededArrowKey } from './render/geometry'
import { ZoomPanViewport } from './render/ZoomPanViewport'
import { copyPngToClipboard, downloadPng, downloadSvg, serialize, svgToPngBlob } from './export/imageExport'
import { buildTreeShapes, layoutToOoxml } from './export/ooxml'
import { treeShapesToGvmlPackage } from './export/gvml'
import { treeShapesToDocx } from './export/docx'
import { treeToForestCode } from './export/forest'
import { openLibraryFile, saveLibraryAsNewFile, type LibraryFileHandle } from './export/libraryFile'
import { applyAndCloseDialog, detectWordHost, insertOoxmlIntoWord as insertOoxmlIntoWordOfficeJs, openEditorDialog } from './office/officeBridge'
import { isDialogWindow, readInitialStateFromUrl, saveDialogSize, type EditorState } from './office/dialogState'
import {
  applyAndCloseEditorWindow,
  detectVstoHost,
  insertOoxmlIntoWord as insertOoxmlIntoWordVsto,
  openEditorWindow,
} from './office/vstoBridge'
import { copyGvmlToClipboard, detectTauriHost, openInBrowser, saveDocxFile, saveImageFile } from './office/tauriBridge'
import { getLang, setLang as storeLang, tr, type Lang } from './i18n'
import './App.css'

// A typical analysis using the main notation: triangles, sub/superscripts, italics,
// chained movement and a dashed arrow (\linestyle), shrunk to 67% (\treesize).
const SAMPLE = String.raw`[CP [NP_{i}!~1 which girl] [C' does [IP John~2 [I' I^0 [\it{v}P t~1 [\it{v}P t~2 [\it{v}' persuade [VP t~1 [V' V [CP C [IP PRO [I' to [\it{v}P! criticize herself_i]]]]]]]]]]]]]
\linestyle[curve, arrow, none, 1pt, dashed]{2}
\treesize[67%]`

// A sentence with a moved word, for the sentence mode.
const SENTENCE_SAMPLE = '{\\it{Can}}`1 birds that fly {__}`1 swim?'

const isDialog = isDialogWindow()
const isVsto = detectVstoHost()
const isTauri = detectTauriHost()
const SITE_URL = 'https://mugeikug.github.io/dendrograph/'
type HostKind = 'officejs' | 'vsto' | 'tauri' | 'browser'

function makeInitialState(): { library: TreeLibrary; activeId: string } {
  if (isDialog) {
    const initial = readInitialStateFromUrl()
    if (initial?.lang) storeLang(initial.lang, { remember: false })
    const entry = createEntry(tr('編集中', 'Editing'), initial?.input ?? SAMPLE)
    entry.adjustments = initial?.adjustments ?? {}
    entry.arrowAdjustments = initial?.arrowAdjustments ?? {}
    entry.aspectScale = initial?.aspectScale ?? { x: 1, y: 1 }
    entry.branchWidthPt = initial?.branchWidthPt ?? 1
    if (initial?.mode === 'sentence') entry.mode = 'sentence'
    return { library: { version: 1, entries: [entry] }, activeId: entry.id }
  }
  const entry = createEntry(tr('サンプル', 'Sample'), SAMPLE)
  return { library: { version: 1, entries: [entry] }, activeId: entry.id }
}

function App() {
  const [{ library, activeId }, setState] = useState(makeInitialState)
  const [lang, setLangState] = useState<Lang>(getLang)
  const [fileHandle, setFileHandle] = useState<LibraryFileHandle | null>(null)
  const [libraryStatus, setLibraryStatus] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<string | null>(null)
  const [hostKind, setHostKind] = useState<HostKind>('browser')
  const [insertStatus, setInsertStatus] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const activeEntry = library.entries.find((e) => e.id === activeId) ?? library.entries[0]

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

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

  // Counts up when a bundled font has loaded, so that the labels are measured again in it.
  const [fontEpoch, setFontEpoch] = useState(0)

  const { tree, layout, options, lineStyles, error, treeSize, codeBranchWidthPt, fontStyle } = useMemo(() => {
    const baseOptions = { ...defaultLayoutOptions, measureText: canvasMeasureText, measureMath: renderMathToSvg, branchWidthPt: activeEntry.branchWidthPt }
    try {
      const { tree, lineStyles, treeSize, branchWidthPt, fontStyle } = (activeEntry.mode === 'sentence' ? parseSentence : parseDocument)(activeEntry.input)
      // What the notation says wins over the fields below the input box.
      // The vertical scale decides how close things at different heights may come, and
      // a narrowing horizontal one how close sisters may come without meeting.
      const options = applyFontStyle(
        { ...baseOptions, branchWidthPt: branchWidthPt ?? baseOptions.branchWidthPt, scaleY: treeSize.height ?? activeEntry.aspectScale.y, scaleX: treeSize.width ?? activeEntry.aspectScale.x },
        fontStyle,
      )
      return { tree, layout: layoutTree(tree, { ...options, lineStyles }), options, lineStyles, error: null as unknown, treeSize, codeBranchWidthPt: branchWidthPt, fontStyle }
    } catch (e) {
      return {
        tree: null,
        layout: null,
        options: baseOptions,
        lineStyles: new Map<string, LineStyleSpec>(),
        error: e,
        treeSize: {} as TreeSize,
        codeBranchWidthPt: undefined,
        fontStyle: {} as FontStyle,
      }
    }
    // fontEpoch: measured again once a bundled font is in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEntry.input, activeEntry.mode, activeEntry.branchWidthPt, activeEntry.aspectScale.y, activeEntry.aspectScale.x, fontEpoch])

  const bundledFamily = options.font?.bundled
  const [fontLoadError, setFontLoadError] = useState<string | null>(null)
  useEffect(() => {
    setFontLoadError(null)
    if (!bundledFamily) return
    let alive = true
    loadBundledFont(bundledFamily)
      .then(() => alive && setFontEpoch((e) => e + 1))
      .catch((e) => alive && setFontLoadError(`${bundledFamily.family}: ${String(e)}`))
    return () => {
      alive = false
    }
  }, [bundledFamily])

  // Fonts named in \fontstyle that are neither bundled nor installed here.
  const missingFonts = useMemo(
    () => [fontStyle.face, fontStyle.cjkFace].filter((f): f is string => f !== undefined && f !== 'serif' && f !== 'sans' && !fontInstalled(f)),
    [fontStyle.face, fontStyle.cjkFace],
  )

  const aspectScale: AspectScale = {
    x: treeSize.width ?? activeEntry.aspectScale.x,
    y: treeSize.height ?? activeEntry.aspectScale.y,
  }

  // Worded while rendering, not in the memo above, so it follows a language switch.
  const errorMessage =
    error instanceof ParseError
      ? tr(`${error.message} (位置 ${error.position})`, `${error.messageEn} (position ${error.position})`)
      : error !== null
        ? String(error)
        : null

  const connectors = useMemo(() => (tree ? detectConnectors(tree) : []), [tree])

  const updateActiveEntry = (
    patch: Partial<{
      name: string
      input: string
      adjustments: Adjustments
      arrowAdjustments: ArrowAdjustments
      aspectScale: AspectScale
      branchWidthPt: number
      mode: EntryMode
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

  const handleToggleLang = () => {
    const next: Lang = lang === 'ja' ? 'en' : 'ja'
    storeLang(next)
    setLangState(next)
    // These were worded in the previous language.
    setLibraryStatus(null)
    setCopyStatus(null)
    setInsertStatus(null)
  }

  const guideLink = (name: 'notation-guide' | 'install-guide', text: string) => {
    const file = lang === 'ja' ? `${name}.html` : `${name}.en.html`
    return (
      <a
        href={file}
        target="_blank"
        rel="noopener"
        onClick={(e) => {
          if (!isTauri) return
          e.preventDefault()
          openInBrowser(SITE_URL + file).catch((err) => setCopyStatus(String(err)))
        }}
      >
        {text}
      </a>
    )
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

  // The samples swap with the mode while they are untouched.
  const handleModeChange = (mode: EntryMode) => {
    const input = mode === 'sentence' && activeEntry.input === SAMPLE ? SENTENCE_SAMPLE : mode === 'tree' && activeEntry.input === SENTENCE_SAMPLE ? SAMPLE : activeEntry.input
    updateActiveEntry({ mode, input, adjustments: {}, arrowAdjustments: {} })
  }

  const handleResetAll = () => updateActiveEntry({ adjustments: {}, arrowAdjustments: {} })

  const handleAdjustArrow = (id: string, adjustment: NodeAdjustment) => {
    const next = { ...activeEntry.arrowAdjustments, [id]: adjustment }
    // A curve's handle takes over from an old file's bend-point nudge.
    const superseded = supersededArrowKey(id)
    if (superseded) delete next[superseded]
    updateActiveEntry({ arrowAdjustments: next })
  }

  const handleResetArrow = (id: string) => {
    const superseded = supersededArrowKey(id)
    if (!(id in activeEntry.arrowAdjustments) && !(superseded && superseded in activeEntry.arrowAdjustments)) return
    const next = { ...activeEntry.arrowAdjustments }
    delete next[id]
    if (superseded) delete next[superseded]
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
    const entry = createEntry(tr(`新規${library.entries.length + 1}`, `New ${library.entries.length + 1}`), SAMPLE)
    setState((prev) => ({ library: { ...prev.library, entries: [...prev.library.entries, entry] }, activeId: entry.id }))
  }

  const handleDeleteEntry = (id: string) => {
    let entries = library.entries.filter((e) => e.id !== id)
    if (entries.length === 0) entries = [createEntry(tr('新規1', 'New 1'), SAMPLE)]
    setState({
      library: { ...library, entries },
      activeId: id === activeId ? entries[0].id : activeId,
    })
  }

  const handleSaveImage = async (kind: 'svg' | 'png') => {
    const svg = svgRef.current
    if (!svg) return
    if (!isTauri) {
      if (kind === 'svg') await downloadSvg(svg)
      else await downloadPng(svg)
      return
    }
    try {
      const data =
        kind === 'svg' ? new TextEncoder().encode(await serialize(svg)) : new Uint8Array(await (await svgToPngBlob(svg)).arrayBuffer())
      if (await saveImageFile(data, `${activeEntry.name || 'dendrograph'}.${kind}`, kind)) setCopyStatus(tr('画像を保存しました。', 'Image saved.'))
    } catch (e) {
      setCopyStatus(tr('保存に失敗しました: ', 'Could not save: ') + String(e))
    }
    setTimeout(() => setCopyStatus(null), 3000)
  }

  const handleCopyImage = async () => {
    if (!svgRef.current) return
    try {
      await copyPngToClipboard(svgRef.current)
      setCopyStatus(tr('画像をクリップボードにコピーしました。', 'Image copied to the clipboard.'))
    } catch (e) {
      setCopyStatus(tr('コピーに失敗しました: ', 'Could not copy: ') + String(e))
    }
    setTimeout(() => setCopyStatus(null), 3000)
  }

  const handleCopyForestCode = async () => {
    if (!tree) return
    try {
      await navigator.clipboard.writeText(treeToForestCode(tree))
      setCopyStatus(tr('forestコードをクリップボードにコピーしました。', 'forest code copied to the clipboard.'))
    } catch (e) {
      setCopyStatus(tr('コピーに失敗しました: ', 'Could not copy: ') + String(e))
    }
    setTimeout(() => setCopyStatus(null), 3000)
  }

  const handleInsertIntoWord = async () => {
    if (!layout) return
    setInsertStatus(tr('挿入中...', 'Inserting...'))
    try {
      const ooxml = layoutToOoxml(layout, options, activeEntry.adjustments, connectors, lineStyles, activeEntry.arrowAdjustments, {
        scaleX: aspectScale.x,
        scaleY: aspectScale.y,
      })
      if (hostKind === 'vsto') {
        await insertOoxmlIntoWordVsto(ooxml)
      } else {
        await insertOoxmlIntoWordOfficeJs(ooxml)
      }
      setInsertStatus(
        tr(
          'Wordに挿入しました。図形を選択して「グループ解除」すると個別に編集できます。',
          'Inserted into Word. Select the figure and choose Ungroup to edit its parts separately.',
        ),
      )
    } catch (e) {
      setInsertStatus(tr('挿入に失敗しました: ', 'Could not insert: ') + String(e))
    }
  }

  const currentTreeShapes = () =>
    layout
      ? buildTreeShapes(layout, options, activeEntry.adjustments, connectors, lineStyles, activeEntry.arrowAdjustments, {
          scaleX: aspectScale.x,
          scaleY: aspectScale.y,
        })
      : null

  const handleCopyForWord = async () => {
    const shapes = currentTreeShapes()
    if (!shapes) return
    try {
      await copyGvmlToClipboard(treeShapesToGvmlPackage(shapes, options))
      setInsertStatus(
        tr(
          'コピーしました。Wordで貼り付けると、編集できる図形として挿入されます(「グループ解除」で個別に編集できます)。',
          'Copied. Paste into Word to insert the tree as editable shapes (choose Ungroup to edit its parts separately).',
        ),
      )
    } catch (e) {
      setInsertStatus(
        tr(`コピーに失敗しました: ${String(e)}　「.docxで書き出す」をお使いください。`, `Could not copy: ${String(e)}. Please use “Export as .docx” instead.`),
      )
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
      setInsertStatus(
        tr(
          '.docxを書き出しました。Wordで開いて図をコピーし、目的の文書に貼り付けてください。',
          'Exported as .docx. Open it in Word, copy the figure, and paste it into your document.',
        ),
      )
    } catch (e) {
      setInsertStatus(tr('書き出しに失敗しました: ', 'Could not export: ') + String(e))
    }
  }

  const handleOpenEditor = () => {
    const state = {
      input: activeEntry.input,
      adjustments: activeEntry.adjustments,
      arrowAdjustments: activeEntry.arrowAdjustments,
      aspectScale: activeEntry.aspectScale,
      branchWidthPt: activeEntry.branchWidthPt,
      ...(activeEntry.mode === 'sentence' && { mode: 'sentence' as const }),
      lang,
    }
    const onApply = (applied: EditorState) => {
      updateActiveEntry({
        input: applied.input,
        adjustments: applied.adjustments,
        arrowAdjustments: applied.arrowAdjustments,
        aspectScale: applied.aspectScale,
        branchWidthPt: applied.branchWidthPt,
        mode: applied.mode ?? 'tree',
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
      ...(activeEntry.mode === 'sentence' && { mode: 'sentence' as const }),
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
      setLibraryStatus(tr(`${fileHandle.name} に上書き保存しました。`, `Saved to ${fileHandle.name}.`))
    } catch (e) {
      setLibraryStatus(tr('保存に失敗しました: ', 'Could not save: ') + String(e))
    }
  }

  const handleSaveLibraryAs = async () => {
    try {
      const handle = await saveLibraryAsNewFile(library)
      if (handle) {
        setFileHandle(handle)
        setLibraryStatus(tr(`${handle.name} に保存しました。`, `Saved as ${handle.name}.`))
      }
    } catch (e) {
      setLibraryStatus(tr('保存に失敗しました: ', 'Could not save: ') + String(e))
    }
  }

  const handleOpenLibrary = async () => {
    try {
      const result = await openLibraryFile()
      if (!result) return
      const entries = result.library.entries.length > 0 ? result.library.entries : [createEntry(tr('新規1', 'New 1'), SAMPLE)]
      setState({ library: { version: 1, entries }, activeId: entries[0].id })
      setFileHandle(result.handle)
      setLibraryStatus(tr(`${result.handle.name} を読み込みました。`, `Opened ${result.handle.name}.`))
    } catch (e) {
      const message = e instanceof LibraryParseError ? e.message : String(e)
      setLibraryStatus(tr('読み込みに失敗しました: ', 'Could not open: ') + message)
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
        aspectScale.x,
        aspectScale.y,
      )
    : { width: 0, height: 0 }

  return (
    <div id="app-shell" className={isDialog ? 'dialog-mode' : undefined}>
      <header>
        <nav>
          {guideLink('notation-guide', tr('記法ガイド', 'Notation guide'))}
          {guideLink('install-guide', tr('導入ガイド', 'Installation guide'))}
          <button type="button" lang={lang === 'ja' ? 'en' : 'ja'} onClick={handleToggleLang}>
            {tr('English', '日本語')}
          </button>
        </nav>
        <h1>
          Dendrograph{isDialog ? tr('(編集ウィンドウ)', ' (editor window)') : ''} <span className="app-version">{__APP_VERSION__}</span>
        </h1>
        <p>
          {tr(
            'ラベル付き括弧記法から樹形図を自動生成します。ノードはドラッグで位置調整、ダブルクリックで個別リセットできます。',
            'Draws syntax trees from labelled bracket notation. Drag a node to adjust its position; double-click it to reset it.',
          )}
        </p>
      </header>
      <main>
        <section id="editor-pane">
          {!isDialog && (
            <>
              <div id="library-toolbar">
                <button type="button" onClick={handleOpenLibrary}>
                  {tr('リストを開く', 'Open list')}
                </button>
                <button type="button" onClick={handleOverwriteSave} disabled={!fileHandle}>
                  {tr('上書き保存', 'Save')}
                </button>
                <button type="button" onClick={handleSaveLibraryAs}>
                  {tr('名前を付けて保存', 'Save as…')}
                </button>
              </div>
              <ul id="entry-list">
                {library.entries.map((e) => (
                  <li key={e.id} className={e.id === activeId ? 'active' : undefined}>
                    <button type="button" className="entry-select" onClick={() => setState((prev) => ({ ...prev, activeId: e.id }))}>
                      {e.name || tr('(無題)', '(untitled)')}
                    </button>
                    <button type="button" className="entry-delete" onClick={() => handleDeleteEntry(e.id)} aria-label={tr('削除', 'Delete')}>
                      ×
                    </button>
                  </li>
                ))}
                <li>
                  <button type="button" className="entry-add" onClick={handleNewEntry}>
                    {tr('+ 新規ペア', '+ New tree')}
                  </button>
                </li>
              </ul>
              {libraryStatus && <p className="status">{libraryStatus}</p>}

              <label htmlFor="entry-name">{tr('名前', 'Name')}</label>
              <input
                id="entry-name"
                type="text"
                value={activeEntry.name}
                onChange={(e) => updateActiveEntry({ name: e.target.value })}
              />
            </>
          )}

          <div id="mode-toolbar" role="radiogroup" aria-label={tr('書くもの', 'What to write')}>
            {(['tree', 'sentence'] as const).map((m) => (
              <label key={m}>
                <input type="radio" name="entry-mode" checked={(activeEntry.mode ?? 'tree') === m} onChange={() => handleModeChange(m)} />
                {m === 'tree' ? tr('樹形図', 'Tree') : tr('文', 'Sentence')}
              </label>
            ))}
          </div>
          <label htmlFor="bracket-input">{activeEntry.mode === 'sentence' ? tr('文(移動の線を引く)', 'Sentence (with lines between its words)') : tr('ブラケット記法', 'Bracket notation')}</label>
          <textarea
            id="bracket-input"
            value={activeEntry.input}
            onChange={(e) => updateActiveEntry({ input: e.target.value })}
            spellCheck={false}
          />
          {errorMessage && <p className="error">{errorMessage}</p>}
          {!errorMessage && missingFonts.length > 0 && (
            <p className="notice">
              {tr(
                `フォント ${missingFonts.map((f) => `"${f}"`).join('、')} がこのパソコンに見つからないため、代わりの書体で表示しています。`,
                `${missingFonts.map((f) => `"${f}"`).join(', ')} ${missingFonts.length > 1 ? 'are' : 'is'} not installed here: another typeface is shown in place.`,
              )}
            </p>
          )}
          {fontLoadError && <p className="error">{tr('同梱フォントを読み込めませんでした: ', 'Could not load the bundled font: ') + fontLoadError}</p>}

          <div id="aspect-toolbar">
            <label htmlFor="aspect-x">{tr('横', 'Width')}</label>
            <input
              id="aspect-x"
              type="number"
              min={10}
              max={400}
              step={5}
              value={Math.round(aspectScale.x * 100)}
              disabled={treeSize.width !== undefined}
              onChange={(e) => handleAspectScaleChange('x', e.target.value)}
            />
            <span>%</span>
            <label htmlFor="aspect-y">{tr('縦', 'Height')}</label>
            <input
              id="aspect-y"
              type="number"
              min={10}
              max={400}
              step={5}
              value={Math.round(aspectScale.y * 100)}
              disabled={treeSize.height !== undefined}
              onChange={(e) => handleAspectScaleChange('y', e.target.value)}
            />
            <span>%</span>
            <button
              type="button"
              onClick={handleResetAspectScale}
              disabled={activeEntry.aspectScale.x === 1 && activeEntry.aspectScale.y === 1}
            >
              {tr('100%に戻す', 'Reset to 100%')}
            </button>
          </div>

          <div id="branch-width-toolbar">
            <label htmlFor="branch-width">{tr('枝の太さ', 'Branch width')}</label>
            <input
              id="branch-width"
              type="number"
              min={0.25}
              max={10}
              step={0.25}
              value={options.branchWidthPt}
              disabled={codeBranchWidthPt !== undefined}
              onChange={(e) => handleBranchWidthChange(e.target.value)}
            />
            <span>pt</span>
          </div>

          {(treeSize.width !== undefined || treeSize.height !== undefined || codeBranchWidthPt !== undefined) && (
            <p className="hint">
              {tr(
                '灰色の欄には、ブラケット記法欄で指定した値が使われています。',
                'Greyed-out fields show values set in the bracket notation.',
              )}
            </p>
          )}

          <div id="toolbar">
            <button
              type="button"
              onClick={handleResetAll}
              disabled={Object.keys(activeEntry.adjustments).length === 0 && Object.keys(activeEntry.arrowAdjustments).length === 0}
            >
              {tr('位置をすべてリセット', 'Reset all positions')}
            </button>
            <button type="button" onClick={() => handleSaveImage('svg')} disabled={!layout}>
              {isTauri ? tr('SVGで保存', 'Save as SVG') : tr('SVGをダウンロード', 'Download SVG')}
            </button>
            <button type="button" onClick={() => handleSaveImage('png')} disabled={!layout}>
              {isTauri ? tr('PNGで保存', 'Save as PNG') : tr('PNGをダウンロード', 'Download PNG')}
            </button>
            <button type="button" onClick={handleCopyImage} disabled={!layout}>
              {tr('画像をコピー', 'Copy image')}
            </button>
            <button type="button" onClick={handleCopyForestCode} disabled={!tree || tree.sentence === true}>
              {tr('forestコードをコピー', 'Copy forest code')}
            </button>
            {isDialog ? (
              <button type="button" onClick={handleApplyFromDialog}>
                {tr('タスクペインに反映して閉じる', 'Apply to task pane and close')}
              </button>
            ) : (
              <>
                {(hostKind === 'officejs' || hostKind === 'vsto') && (
                  <button type="button" onClick={handleInsertIntoWord} disabled={!layout}>
                    {tr('Wordに挿入', 'Insert into Word')}
                  </button>
                )}
                {hostKind === 'tauri' && (
                  <button type="button" onClick={handleCopyForWord} disabled={!layout}>
                    {tr('Word用にコピー', 'Copy for Word')}
                  </button>
                )}
                {(hostKind === 'tauri' || hostKind === 'browser') && (
                  <button type="button" onClick={handleExportDocx} disabled={!layout}>
                    {tr('.docxで書き出す', 'Export as .docx')}
                  </button>
                )}
                {(hostKind === 'officejs' || hostKind === 'vsto') && (
                  <button type="button" onClick={handleOpenEditor}>
                    {tr('大きな画面で編集', 'Edit in larger window')}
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
                scaleX={aspectScale.x}
                scaleY={aspectScale.y}
              />
            </ZoomPanViewport>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
