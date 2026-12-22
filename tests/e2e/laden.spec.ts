// Aussetzer im Netz beim Laden, am ganzen Spiel mit seiner echten Grafik.
import { expect, test, type Page } from '@playwright/test'
import { lausche, standVor, tippeInsLevel } from './menueweg'

/** Lässt die ersten `n` Anfragen je passender Datei scheitern. Gibt die Funktion zurück, die das Netz repariert. */
async function stoere(page: Page, muster: RegExp, n = Infinity): Promise<() => void> {
  const anfragen = new Map<string, number>()
  let grenze = n
  await page.route(muster, (r) => {
    const url = r.request().url()
    const nr = (anfragen.get(url) ?? 0) + 1
    anfragen.set(url, nr)
    return nr <= grenze ? r.abort() : r.continue()
  })
  return () => (grenze = 0)
}
const platzhalter = (meldungen: string[]) => meldungen.filter((m) => m.includes('Platzhalter'))
const fehlerdialog = (page: Page) => page.getByRole('dialog', { name: 'Das hat nicht geklappt' })
const laeuft = (page: Page) =>
  page.waitForFunction(() => (window.__ronja?.zustand()?.tick ?? 0) > 5, null, { timeout: 40_000 })

async function waehleLevel(page: Page, id: 1) {
  await page.addInitScript((s) => localStorage.setItem('ronja', JSON.stringify(s)), standVor(id, {}))
  await page.goto('?test')
  await page.getByRole('button', { name: 'Spielen', exact: true }).tap()
  await page.locator(`.schirm:not(.geht) [data-level="${id}"]`).tap()
}

test('zwei Aussetzer je Datei: Das Level kommt trotzdem mit der ganzen Grafik', async ({ page }) => {
  test.setTimeout(90_000)
  const meldungen = lausche(page)
  await stoere(page, /\/assets\/.*(manifest\.json|_\d\.json|\.webp)$/, 2)
  await tippeInsLevel(page, 1, standVor(1, {}))
  expect(platzhalter(meldungen)).toEqual([])
})

for (const [was, muster] of [
  ['die Geräte', /objekte_0\.webp$/],
  ['das Manifest', /assets\/manifest\.json$/],
  ['eine Kulisse', /garten_mitte_0\.webp$/],
  ['der Abgrund', /garten_abgrund\.webp$/],
] as const)
  test(`fehlt ${was}, kommt der Ladefehler, und «Nochmal versuchen» hilft`, async ({ page }) => {
    test.setTimeout(90_000)
    const meldungen = lausche(page)
    const repariere = await stoere(page, muster)
    await waehleLevel(page, 1)
    await expect(fehlerdialog(page)).toBeVisible({ timeout: 30_000 })
    repariere()
    await page.getByRole('button', { name: 'Nochmal versuchen' }).tap()
    await laeuft(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(platzhalter(meldungen)).toEqual([])
  })

test('fehlt nur Zierde, läuft das Level ohne sie', async ({ page }) => {
  test.setTimeout(90_000)
  const meldungen = lausche(page)
  await stoere(page, /deko_garten_0|rand_links/)
  await waehleLevel(page, 1)
  await laeuft(page)
  expect(platzhalter(meldungen)).toEqual([])
})

test('fällt die Bildliste einer Menüfigur einmal aus, erscheint die Figur trotzdem', async ({ page }) => {
  await stoere(page, /_\d\.json$/, 1)
  await page.goto('./')
  await expect(page.locator('.titel canvas.figur')).toBeVisible()
})
