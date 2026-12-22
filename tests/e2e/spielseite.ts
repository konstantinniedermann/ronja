// Baut die Spielseite ohne Menüs einmal je Testprozess und liefert sie aus.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test as basis, expect } from '@playwright/test'
import { build, preview } from 'vite'
import type { LevelDef } from '../../src/shared/types'

const wurzel = join(import.meta.dirname, 'seite')

export const test = basis.extend<{ konsole: string[]; seite: string }, { server: string }>({
  server: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const outDir = await mkdtemp(join(tmpdir(), 'ronja-spiel-'))
      const gemeinsam = { root: wurzel, base: './', configFile: false, logLevel: 'error' } as const
      await build({
        ...gemeinsam,
        publicDir: join(wurzel, '../../../public'),
        build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 4000 },
      })
      const s = await preview({ ...gemeinsam, build: { outDir }, preview: { port: 0, host: '127.0.0.1' } })
      await use(s.resolvedUrls!.local[0]!)
      await s.close()
      await rm(outDir, { recursive: true })
    },
    { scope: 'worker' },
  ],
  /** Fehler in der Konsole; am Ende muss die Liste leer sein. */
  konsole: async ({ page }, use) => {
    const fehler: string[] = []
    page.on('console', (m) => m.type() === 'error' && fehler.push(m.text()))
    page.on('pageerror', (e) => fehler.push(String(e)))
    await use(fehler)
    expect(fehler).toEqual([])
  },
  /** Offene Spielseite. */
  seite: async ({ page, server, konsole }, use) => {
    void konsole
    await page.goto(`${server}?test`)
    await page.waitForFunction(() => window.__p && window.__ronja)
    await use(server)
  },
})
export { expect }

/** Tastenfolge aus Abschnitten [Ticks, gehalten]. */
export const band = (...teile: [number, boolean][]): boolean[] =>
  teile.flatMap(([n, an]) => Array.from({ length: n }, () => an))

export const alsLevel = (l: LevelDef, aenderung: Partial<LevelDef>): LevelDef => ({ ...l, ...aenderung })
