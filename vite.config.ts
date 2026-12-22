import { defineConfig } from 'vitest/config'

// Relative Pfade: Das Spiel liegt auf GitHub Pages unter /ronja/.
export default defineConfig({
  base: './',
  build: { target: ['es2022', 'safari17'], chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 10_000 },
})
