import { defineConfig } from 'vite'

// Builds src/lib.ts into the single file dist-core/dendrograph-core.js (an ES module).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist-core',
    target: 'es2022',
    lib: { entry: 'src/lib.ts', formats: ['es'], fileName: () => 'dendrograph-core.js' },
    rolldownOptions: {
      // No "#region <path>" comments: they carry this machine's folder names.
      experimental: { attachDebugInfo: 'none' },
      output: {
        postBanner: '/*! dendrograph-core | MIT License | https://github.com/mugeikug/dendrograph */',
      },
    },
  },
})
