// Wer das Ziel berührt hat, behält das Resultat: Pause und Weggehen während Schmusen und Feier.
import { expect, test, type Page } from '@playwright/test'
import { erwartet, lausche, spieleImBrowser, standVor, tippeInsLevel } from './menueweg'
import type { LevelId } from '../../src/shared/types'

const WEGE: Record<string, (page: Page) => Promise<unknown>> = {
  blur: (page) => page.evaluate(() => window.dispatchEvent(new Event('blur'))),
  'Zurück-Taste': (page) => page.evaluate(() => history.back()),
  Drehen: async (page) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    await page.setViewportSize({ width: 844, height: 390 })
  },
}

for (const id of [1, 5] as LevelId[])
  for (const [wie, unterbrich] of Object.entries(WEGE))
    for (const wann of ['schmust', 'ziel'] as const)
      test(`Level ${id}: ${wie} beim ${wann === 'ziel' ? 'Feiern' : 'Schmusen'} verliert nichts`, async ({
        page,
      }) => {
        test.setTimeout(120_000)
        const meldungen = lausche(page)
        const { ende, punkte } = erwartet(id)
        await tippeInsLevel(page, id, standVor(id, {}))
        await spieleImBrowser(page, id, 12)
        // Kurz vor dem Ziel bremsen, damit der gewünschte Moment sicher getroffen wird.
        await page.waitForFunction((t) => window.__ronja!.zustand()!.tick >= t, ende.tick - 110)
        await page.evaluate(() => window.__ronja!.tempo(0.6))
        await page.waitForFunction((status) => {
          const s = window.__ronja!.zustand()!
          return s.status === status && s.entities.some((e) => e.kind === 'ziel' && e.phase === 'aktiv')
        }, wann)
        await unterbrich(page)
        await page.getByRole('button', { name: 'Levelauswahl', exact: true }).tap()
        await expect(page.locator('.schirm:not(.geht) [data-level="1"]')).toBeVisible()
        const stand = await page.evaluate(() => JSON.parse(localStorage.getItem('ronja')!))
        expect(stand.profile[0].best[id].score).toBe(punkte)
        expect(stand.profile[0].unlocked).toBe(Math.min(5, id + 1))
        await expect(page.locator('.resultat')).toHaveCount(0)
        expect(meldungen).toEqual([])
      })
