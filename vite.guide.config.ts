import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Builds the page that draws the notation guide's figures (see scripts/guide-figures.mjs).
export default defineConfig({
  root: 'scripts/guide-figures',
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: '../../dist-guide',
    emptyOutDir: true,
    target: 'es2022',
  },
})
