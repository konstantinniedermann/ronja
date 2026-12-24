import { defineConfig } from 'vitest/config'
import { csp } from './tools/csp-plugin.ts'
import { offline } from './tools/offline-plugin.ts'

// Relative Pfade: Das Spiel liegt auf GitHub Pages unter /ronja-jr/.
export default defineConfig({
  base: './',
  plugins: [csp(), offline()],
  build: { target: ['es2022', 'safari17'], chunkSizeWarningLimit: 2000 },
  // Die Grenze soll nur Hänger finden: Durchprobierte Levels rechnen auf ausgelasteten oder langsamen Rechnern lange.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120_000 },
})
