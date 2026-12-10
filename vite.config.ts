import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { getHttpsServerOptions } from 'office-addin-dev-certs'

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
    plugins: [react()],
    server: {
      port: 3000,
      https: httpsOptions,
    },
  }
})
