import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `vite build --mode single` produces one self-contained HTML file for hosts
// that serve a single page and block file downloads.
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: './',
    plugins: [react(), tailwindcss(), ...(single ? [viteSingleFile()] : [])],
    define: { __EMBEDDED__: JSON.stringify(single) },
    build: {
      outDir: single ? 'dist-single' : 'dist',
      chunkSizeWarningLimit: 700,
    },
    test: { include: ['tests/unit/**/*.test.js'], testTimeout: 60000, hookTimeout: 60000 },
  }
})
