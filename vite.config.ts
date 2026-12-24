import { defineConfig } from 'vitest/config'
import { csp } from './tools/csp-plugin.ts'
import { offline } from './tools/offline-plugin.ts'

// Relative Pfade: Das Spiel liegt auf GitHub Pages unter /ronja-jr/.
export default defineConfig({
  base: './',
  plugins: [csp(), offline()],
  build: { target: ['es2022', 'safari17'], chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 10_000 },
})
