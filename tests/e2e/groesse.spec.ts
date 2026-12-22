// Grössenbudget aus Spec §10, am gebauten Spiel.
import { readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { expect, test } from '@playwright/test'
import { nurLokal } from './fremd'

const dateien = () =>
  readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile() && d.name !== '.DS_Store')
    .map((d) => join(d.parentPath, d.name))

test('bis zum fertigen Titelbild höchstens 4 MB', async ({ page }) => {
  const laengen: Promise<number>[] = []
  page.on('response', (r) => laengen.push(r.body().then((b) => b.length)))
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Spielen', exact: true })).toBeVisible()
  await expect(page.locator('canvas.figur')).toBeVisible()
  await page.waitForLoadState('networkidle')
  const bytes = (await Promise.all(laengen)).reduce((a, b) => a + b, 0)
  test.info().annotations.push({ type: 'Titelbild', description: `${(bytes / 1e6).toFixed(2)} MB` })
  console.log(`Titelbild: ${(bytes / 1e6).toFixed(2)} MB in ${laengen.length} Antworten`)
  expect(bytes).toBeGreaterThan(100_000)
  expect(bytes).toBeLessThanOrEqual(4_000_000)
})

test('alles zusammen höchstens 15 MB', () => {
  test.skip(...nurLokal)
  const bytes = dateien().reduce((summe, d) => summe + statSync(d).size, 0)
  console.log(`Gesamt: ${(bytes / 1e6).toFixed(2)} MB`)
  expect(bytes).toBeLessThanOrEqual(15_000_000)
})

/** Nur im Menü auf einem Canvas gezeigt, nie als Textur auf der Grafikkarte; dort gilt die Grenze von 4096. */
const NUR_MENUE = 'assets/geschichte/schluss_0.webp'

test('kein Bild grösser als 2048 × 2048, der Bogen des Schlussbilds höchstens 4096', async ({ page }) => {
  test.skip(...nurLokal)
  const bilder = dateien()
    .filter((d) => /\.(png|webp)$/.test(d))
    .map((d) => relative('dist', d).split(sep).join('/'))
  expect(bilder.length).toBeGreaterThan(50)
  await page.goto('./')
  const zuGross = await page.evaluate(
    async ([liste, nurMenue]) => {
      const funde: string[] = []
      for (const pfad of liste) {
        const bild = new Image()
        bild.src = pfad
        await bild.decode()
        if (Math.max(bild.naturalWidth, bild.naturalHeight) > (pfad === nurMenue ? 4096 : 2048))
          funde.push(`${pfad}: ${bild.naturalWidth} × ${bild.naturalHeight}`)
      }
      return funde
    },
    [bilder, NUR_MENUE] as const,
  )
  expect(zuGross).toEqual([])
})
