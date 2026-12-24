// Der Bot spielt jedes Level im fertigen Spiel durch, über die echten Menüs. Läuft auch mit RONJA_URL.
import { expect, test } from '@playwright/test'
import type { LevelId, SimState } from '../../src/shared/types'
import { erwartet, lausche, spieleImBrowser, standVor, tippeBand, tippeInsLevel } from './menueweg'

const IDS: LevelId[] = [0, 1, 2, 3, 4, 5]
const zahl = (text: string | null) => Number((text ?? '').replace(/\D/g, ''))

for (const id of IDS)
  test(`Level ${id} vom Titelbild bis zur Gesamtwertung`, async ({ page }) => {
    test.setTimeout(240_000)
    const meldungen = lausche(page)
    const best = Object.fromEntries(IDS.filter((i) => i > 0 && i <= id).map((i) => [i, erwartet(i).punkte]))
    const { lauf, punkte } = erwartet(id)

    await tippeInsLevel(page, id, standVor(id, best))
    await spieleImBrowser(page, id, 8)

    if (id === 5) {
      await expect(page.locator('.geschichte')).toBeVisible({ timeout: 120_000 })
      await page.waitForTimeout(700)
      await page.getByRole('button', { name: 'Weiter', exact: true }).tap()
    }
    const resultat = page.locator('.resultat')
    await expect(resultat).toBeVisible({ timeout: 120_000 })
    await expect(resultat).toHaveClass(/fertig/, { timeout: 15_000 })
    await expect(resultat.locator('.ergebnis-stern.geholt')).toHaveCount(
      1 + Number(lauf.noHit && !lauf.helped) + Number(lauf.kissen.length === 3),
    )

    const profil = await page.evaluate(() => JSON.parse(localStorage.getItem('ronja')!).profile[0])
    expect(profil.unlocked).toBe(Math.min(5, id + 1))
    if (id > 0) {
      expect(zahl(await resultat.locator('.summe-zahl').textContent())).toBe(punkte)
      expect(profil.best[id].score).toBe(punkte)

      await page.getByRole('button', { name: 'Bestenliste', exact: true }).tap()
      const liste = page.locator('.schirm:not(.geht) .rangliste')
      await expect(liste.locator('.ich b')).toBeVisible()
      expect(zahl(await liste.locator('.ich b').textContent())).toBe(punkte)
      await page.waitForTimeout(700)
      await page.getByRole('tab', { name: 'Gesamt' }).tap()
      const summe = Object.values(best).reduce((a, b) => a + b, 0)
      await expect.poll(async () => zahl(await liste.locator('.ich b').textContent())).toBe(summe)
    }
    expect(meldungen).toEqual([])
  })

// Oben startet das Band das Level neu. Hier zählt der Lauf, den die Menüs gestartet haben, mit Tipps wie von Hand.
for (const id of [0, 1] as const)
  test(`Level ${id} mit Tipps über die normale Eingabe, ohne Neustart`, async ({ page }) => {
    test.setTimeout(240_000)
    const meldungen = lausche(page)
    const { ende, punkte } = erwartet(id)
    await tippeBand(page, id)
    await tippeInsLevel(page, id, standVor(id, {}))
    await page.waitForFunction(() => window.__ronja!.zustand()?.status === 'ziel', null, { timeout: 180_000 })
    expect(await page.evaluate(() => window.__verpasst)).toEqual([])
    const s = await page.evaluate(() => window.__ronja!.zustand())
    expect(JSON.parse(JSON.stringify(s))).toEqual(JSON.parse(JSON.stringify(ende)))
    const resultat = page.locator('.resultat')
    await expect(resultat).toHaveClass(/fertig/, { timeout: 30_000 })
    if (id > 0) expect(zahl(await resultat.locator('.summe-zahl').textContent())).toBe(punkte)
    expect(meldungen).toEqual([])
  })

test('Das Tempo der Prüfung ändert das Ergebnis nicht', async ({ page }) => {
  test.setTimeout(240_000)
  const { ende } = erwartet(0)
  await tippeInsLevel(page, 0, standVor(0, {}))
  for (const tempo of [3, 8, 25]) {
    await page.goto('?test')
    await page.getByRole('button', { name: 'Spielen', exact: true }).tap()
    await page.locator('.schirm:not(.geht) [data-level="0"]').tap()
    await page.waitForFunction(() => (window.__ronja?.zustand()?.tick ?? 0) > 5, null, { timeout: 40_000 })
    await spieleImBrowser(page, 0, tempo)
    await page.waitForFunction(() => window.__ronja!.zustand()?.status === 'ziel', null, { timeout: 90_000 })
    const s = (await page.evaluate(() => window.__ronja!.zustand())) as SimState
    // JSON kennt kein -0
    expect(JSON.parse(JSON.stringify(s)), `Tempo ${tempo}`).toEqual(JSON.parse(JSON.stringify(ende)))
  }
})
