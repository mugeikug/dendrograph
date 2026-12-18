import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { getHttpsServerOptions } from 'office-addin-dev-certs'

/** Raise by hand only for a milestone; the third number counts up by itself. */
const VERSION_SERIES = '1.1'

/** The version shown next to the app's title, e.g. "v1.1.17 (2026-12-18)": the third
 *  number is the commit count, so it rises with every published change and is the same
 *  in every edition built from the same commit. A trailing "+" marks a build that
 *  includes uncommitted edits. Needs the full git history (see `fetch-depth` in
 *  .github/workflows/desktop.yml -- a shallow clone would always count 1). */
function appVersion(): string {
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim()
  try {
    const dirty = git('status', '--porcelain', '--untracked-files=no') !== '' ? '+' : ''
    return `v${VERSION_SERIES}.${git('rev-list', '--count', 'HEAD')}${dirty} (${git('log', '-1', '--format=%cs')})`
  } catch {
    return `v${VERSION_SERIES}` // built from a source archive without git
  }
}

// https://vite.dev/config/
export default defineConfig(async ({ command, mode }) => {
  // Only the Office add-in dev server needs the HTTPS certs. Fetching them during
  // `vite build` too made the build hang whenever the certs had expired: regenerating
  // them pops a Windows "install CA certificate?" Security Warning that waits for a
  // click. The Tauri desktop edition's dev server (`--mode tauri`) is plain HTTP.
  const httpsOptions =
    command === 'serve' && mode !== 'tauri' ? await getHttpsServerOptions() : undefined

  return {
    // GitHub Pages project sites are served from a /<repo>/ subpath, but the local dev
    // server (and Office Add-in sideloading against it) needs to stay at the root.
    base: command === 'build' ? '/dendrograph/' : '/',
    define: { __APP_VERSION__: JSON.stringify(appVersion()) },
    plugins: [react()],
    server: {
      port: 3000,
      https: httpsOptions,
    },
  }
})
