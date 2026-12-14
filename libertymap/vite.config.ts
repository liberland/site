import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Relative base: the same build works under /libertymap/ (GitHub Pages project site), any other sub-path, or a root domain.
// Routing is hash-based, so deep links (#/CZE/rule-of-law) survive refresh without server rewrites.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 700 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
