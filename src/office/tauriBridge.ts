import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import { openUrl } from '@tauri-apps/plugin-opener'
import { readTextFile, writeFile, writeTextFile } from '@tauri-apps/plugin-fs'
import { tr } from '../i18n'

/** Bridge for the Tauri desktop edition (Windows/macOS standalone app): the third
 *  host alongside the Office.js add-in (officeBridge.ts) and the VSTO add-in
 *  (vstoBridge.ts). There's no Word host to insert into here, so the figure reaches
 *  Word via the clipboard (Office's own "Art::GVML ClipFormat", written natively by
 *  the Rust side) or, as a fallback, via an exported .docx. File I/O goes through the
 *  native open/save dialogs (the dialog plugin adds each picked path to the fs
 *  plugin's scope, so no broad filesystem permission is granted). */

/** Synchronous, like `detectVstoHost`: Tauri injects its IPC global before any page
 *  script runs. */
export function detectTauriHost(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

/** Puts the GVML package on the system clipboard. Rejects with a user-facing message
 *  if the platform side fails. */
export async function copyGvmlToClipboard(gvml: Uint8Array): Promise<void> {
  try {
    await invoke('copy_gvml_to_clipboard', { data: Array.from(gvml) })
  } catch (e) {
    // The Rust side's messages are Japanese.
    throw new Error(tr(String(e), 'The clipboard could not be written'))
  }
}

/** Opens a web page in the user's browser (the app's own window has no way back). */
export async function openInBrowser(url: string): Promise<void> {
  await openUrl(url)
}

/** Asks where to save, then writes the .docx. Returns false if the user cancelled. */
export async function saveDocxFile(bytes: Uint8Array, suggestedName = 'dendrograph.docx'): Promise<boolean> {
  const path = await save({ defaultPath: suggestedName, filters: [{ name: tr('Word 文書', 'Word document'), extensions: ['docx'] }] })
  if (!path) return false
  await writeFile(path, bytes)
  return true
}

/** Asks where to save, then writes an exported image (SVG text or PNG bytes). The
 *  webview's own `<a download>` route doesn't save anything inside the app on macOS
 *  (WKWebView), so images go through the native save dialog like everything else. */
export async function saveImageFile(data: Uint8Array, suggestedName: string, kind: 'svg' | 'png'): Promise<boolean> {
  const path = await save({ defaultPath: suggestedName, filters: [{ name: kind.toUpperCase() + tr(' 画像', ' image'), extensions: [kind] }] })
  if (!path) return false
  await writeFile(path, data)
  return true
}

const libraryFilters = () => [{ name: tr('Dendrograph リスト', 'Dendrograph list'), extensions: ['json'] }]

function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path
}

export async function openLibraryFileTauri(): Promise<{ path: string; name: string; text: string } | null> {
  const path = await open({ multiple: false, directory: false, filters: libraryFilters() })
  if (!path) return null
  return { path, name: baseName(path), text: await readTextFile(path) }
}

export async function saveLibraryFileAsTauri(text: string, suggestedName: string): Promise<{ path: string; name: string } | null> {
  const path = await save({ defaultPath: suggestedName, filters: libraryFilters() })
  if (!path) return null
  await writeTextFile(path, text)
  return { path, name: baseName(path) }
}

export async function saveLibraryFileToPathTauri(path: string, text: string): Promise<void> {
  await writeTextFile(path, text)
}
