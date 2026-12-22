import { defineConfig } from 'vitest/config'
import { offline } from './tools/offline-plugin.ts'

// Relative Pfade: Das Spiel liegt auf GitHub Pages unter /ronja/.
export default defineConfig({
  base: './',
  plugins: [offline()],
  build: { target: ['es2022', 'safari17'], chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 10_000 },
})
