import { defineConfig, devices } from '@playwright/test'

// RONJA_URL prüft die veröffentlichte Seite, RONJA_PORT trennt parallele Worktrees.
const port = Number(process.env.RONJA_PORT ?? 4173)
const extern = process.env.RONJA_URL?.replace(/\/*$/, '/')
const viewport = { width: 844, height: 390 }

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  // Ein hängender Browser soll schnell auffallen; lange Tests setzen ihre Grenze selbst.
  timeout: 45_000,
  reporter: [['list']],
  use: {
    baseURL: extern ?? `http://localhost:${port}/ronja-jr/`,
    viewport,
    hasTouch: true,
    // Sonst liefe der Service Worker an `page.route` der Tests vorbei; offline.spec.ts lässt ihn zu.
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport, hasTouch: true } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport, hasTouch: true } },
  ],
  // tools/e2e.mjs hat den Server schon gestartet (RONJA_SERVER).
  webServer:
    extern || process.env.RONJA_SERVER
      ? undefined
      : {
          command: `npx vite preview --base /ronja-jr/ --port ${port} --strictPort`,
          url: `http://localhost:${port}/ronja-jr/`,
          reuseExistingServer: false,
        },
})
