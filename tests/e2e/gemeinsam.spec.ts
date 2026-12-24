// Anleitung für den Startbildschirm und «Das Spiel ist zu Ende» (src/gemeinsam) im gebauten Spiel.
import { expect, test, type Page } from '@playwright/test'
import { beende, mitAttrappe } from './attrappe'
import { standVor } from './menueweg'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)'
const GERAETE = {
  iphone: `${IPHONE} Version/26.1 Mobile/15E148 Safari/604.1`,
  android: `${ANDROID} Chrome/143.0.0.0 Mobile Safari/537.36`,
  instagram: `${IPHONE} Mobile/15E148 Instagram 361.0.0.35.82`,
}
const MASSE = [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 320, height: 568 },
  { width: 820, height: 1180 },
]

const fehler: string[] = []
test.beforeEach(async ({ page }) => {
  fehler.length = 0
  page.on('pageerror', (e) => fehler.push(e.message))
  page.on('console', (m) => m.type() === 'error' && fehler.push(m.text()))
  await mitAttrappe(page)
})
test.afterEach(() => expect(fehler).toEqual([]))

const knopf = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const anleitung = (page: Page) => page.getByRole('dialog', { name: /auf den Startbildschirm!$/ })
const gemerkt = (page: Page) => page.evaluate(() => localStorage.getItem('ronja-anleitung'))
/** Der Browser bietet die Installation an, wie Chrome am Android-Handy. */
const biete = (page: Page, outcome: string) =>
  page.evaluate((o) => {
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => void (document.title = 'gefragt'),
      userChoice: Promise.resolve({ outcome: o }),
    })
    dispatchEvent(e)
  }, outcome)

/** Alles im Bild, nichts zu scrollen, Tippflächen gross genug. */
async function passt(page: Page, wo: string) {
  const fund = await page.locator(wo).evaluate((el) => ({
    zuHoch: el.scrollHeight - el.clientHeight,
    zuBreit: el.scrollWidth - el.clientWidth,
    klein: [...el.querySelectorAll<HTMLElement>('button, a')]
      .filter((k) => k.checkVisibility({ visibilityProperty: true }))
      .map((k) => k.getBoundingClientRect())
      .filter((r) => r.height < 48 || r.width < 48).length,
  }))
  expect(fund).toEqual({ zuHoch: 0, zuBreit: 0, klein: 0 })
}

test.describe('Anleitung', () => {
  // Ohne den gemerkten Schlüssel aus playwright.config.ts: zum ersten Mal hier.
  test.use({ storageState: { cookies: [], origins: [] }, userAgent: GERAETE.iphone })

  test('kommt vor dem Titelbild, auch im Hochformat, und nur einmal von selbst', async ({ page }) => {
    await page.setViewportSize(MASSE[0]!)
    await page.goto('./?test')
    await expect(anleitung(page)).toBeFocused()
    await expect(anleitung(page).getByRole('listitem')).toHaveCount(3)
    await expect(anleitung(page)).toContainText('«Zum Home-Bildschirm»')
    await expect(anleitung(page)).toContainText('Spielstand')
    // Über dem Drehhinweis; was darunter liegt, ist gesperrt.
    await expect(page.locator('.drehen')).toHaveJSProperty('inert', true)
    expect(await gemerkt(page)).toBeNull()
    await knopf(page, 'Ohne Installieren spielen').tap()
    await expect(anleitung(page)).toHaveCount(0)
    await expect(page.locator('.drehen')).toHaveJSProperty('inert', false)
    expect(await gemerkt(page)).toBe('1')
    await page.setViewportSize(MASSE[1]!)
    await knopf(page, 'Spielen').tap()
    await expect(page.getByText('Ronja sitzt auf dem Sofa')).toBeVisible()
    await page.reload()
    await expect(knopf(page, 'Spielen')).toBeVisible()
    await expect(anleitung(page)).toHaveCount(0)
  })

  test('hinterlässt erst nach einem Tipp einen Eintrag im Verlauf; dann schliesst Zurück sie', async ({
    page,
  }) => {
    await page.goto('./?test')
    await expect(anleitung(page)).toBeVisible()
    expect(await page.evaluate(() => history.state)).toBeNull()
    await anleitung(page).getByRole('listitem').first().tap()
    await expect.poll(() => page.evaluate(() => history.state?.ronja)).toBe(true)
    await page.goBack()
    await expect(anleitung(page)).toHaveCount(0)
    await expect(knopf(page, 'Spielen')).toBeVisible()
  })

  test('lässt sich im Titelbild wieder öffnen; Escape und Zurück schliessen sie', async ({ page }) => {
    await page.goto('./?test')
    await page.keyboard.press('Escape')
    await expect(anleitung(page)).toHaveCount(0)
    const wieder = knopf(page, 'Auf den Startbildschirm')
    // Mit der Tastatur: Danach steht der Fokus wieder auf dem Knopf.
    await wieder.focus()
    await page.keyboard.press('Enter')
    await expect(anleitung(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(wieder).toBeFocused()
    await wieder.tap()
    await expect(anleitung(page)).toBeVisible()
    await page.goBack()
    await expect(anleitung(page)).toHaveCount(0)
    await expect(knopf(page, 'Spielen')).toBeVisible()
  })

  test('ohne Speicher erscheint sie trotzdem und lässt sich schliessen', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new Error('gesperrt')
        },
      }),
    )
    await page.goto('./?test')
    await knopf(page, 'Ohne Installieren spielen').tap()
    await expect(anleitung(page)).toHaveCount(0)
    await expect(knopf(page, 'Spielen')).toBeVisible()
  })

  test('vom Startbildschirm geöffnet gibt es weder Anleitung noch Knopf', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }))
    await page.goto('./?test')
    await expect(knopf(page, 'Spielen')).toBeVisible()
    await expect(anleitung(page)).toHaveCount(0)
    await expect(knopf(page, 'Auf den Startbildschirm')).toHaveCount(0)
  })

  for (const [name, userAgent] of Object.entries(GERAETE))
    test.describe(name, () => {
      test.use({ userAgent })
      for (const m of MASSE)
        test(`passt ohne Scrollen in ${m.width} × ${m.height}`, async ({ page }) => {
          await page.setViewportSize(m)
          await page.goto('./?test')
          await expect(anleitung(page)).toBeVisible()
          await passt(page, '.gb-anleitung')
        })
    })

  /**
   * Safari mit sichtbaren Leisten: `dvh` misst die sichtbare Höhe, `vh` die grössere ohne Leisten.
   * Die Testbrowser kennen keine Leisten, darum rechnet der Test beide Einheiten im Stylesheet um.
   */
  async function mitLeisten(page: Page, sichtbar: number, gesamt: number) {
    await page.route('**/*.css', async (route) => {
      const antwort = await route.fetch()
      const css = (await antwort.text()).replace(
        /([\d.]+)(d?vh)\b/g,
        (_, n, einheit) => `${(Number(n) * (einheit === 'dvh' ? sichtbar : gesamt)) / 100}px`,
      )
      await route.fulfill({ response: antwort, body: css })
    })
  }
  for (const [name, userAgent] of Object.entries(GERAETE))
    test.describe(`${name} mit Leisten`, () => {
      test.use({ userAgent })
      test('375 × 548 passt ohne Scrollen', async ({ page }) => {
        await mitLeisten(page, 548, 647)
        await page.setViewportSize({ width: 375, height: 548 })
        await page.goto('./?test')
        await expect(anleitung(page)).toBeVisible()
        await passt(page, '.gb-anleitung')
      })
      for (const [width, height, gesamt] of [
        [320, 454, 553],
        [568, 232, 320],
      ] as const)
        test(`${width} × ${height}: Der Knopf bleibt im Bild, oben und unten`, async ({ page }) => {
          await mitLeisten(page, height, gesamt)
          await page.setViewportSize({ width, height })
          await page.goto('./?test')
          const ohne = knopf(page, 'Ohne Installieren spielen')
          await expect(ohne).toBeInViewport({ ratio: 1 })
          await anleitung(page).evaluate((el) => el.scrollTo(0, el.scrollHeight))
          await expect(ohne).toBeInViewport({ ratio: 1 })
          await ohne.tap()
          await expect(anleitung(page)).toHaveCount(0)
        })
    })

  test.describe('Android', () => {
    test.use({ userAgent: GERAETE.android })

    test('der Knopf «Installieren» kommt später dazu, ohne dass etwas springt', async ({ page }) => {
      await page.goto('./?test')
      await expect(anleitung(page)).toContainText('«App installieren»')
      await expect(anleitung(page)).not.toContainText('Spielstand')
      const lage = () => knopf(page, 'Ohne Installieren spielen').boundingBox()
      const vorher = await lage()
      // Der Bereich für die Meldung steht schon leer da: Nur so lesen ihn alle Vorleser zuverlässig vor.
      await expect(anleitung(page).getByRole('status')).toHaveText('')
      await biete(page, 'accepted')
      await expect(anleitung(page).getByRole('listitem')).toHaveCount(0)
      expect(await lage()).toEqual(vorher)
      await knopf(page, 'Installieren').tap()
      await expect(knopf(page, 'Wird installiert …')).toBeDisabled()
      expect(await page.title()).toBe('gefragt')
      await page.evaluate(() => dispatchEvent(new Event('appinstalled')))
      await expect(page.getByRole('status').filter({ hasText: 'Geschafft!' })).toHaveText(
        'Geschafft! Öffne Ronja J&R jetzt vom Startbildschirm.',
      )
      await expect(knopf(page, 'Hier weiterspielen')).toBeFocused()
      await knopf(page, 'Hier weiterspielen').tap()
      await expect(knopf(page, 'Spielen')).toBeVisible()
      expect(await gemerkt(page)).toBe('1')
    })

    test('wer ablehnt, sieht wieder die Schritte', async ({ page }) => {
      await page.goto('./?test')
      await biete(page, 'dismissed')
      await knopf(page, 'Installieren').tap()
      await expect(anleitung(page).getByRole('listitem')).toHaveCount(3)
      await expect(knopf(page, 'Installieren')).toHaveCount(0)
    })
  })

  test.describe('Computer', () => {
    test.use({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    })
    test('keine Anleitung, kein Knopf', async ({ page }) => {
      await page.goto('./?test')
      await expect(knopf(page, 'Spielen')).toBeVisible()
      await expect(anleitung(page)).toHaveCount(0)
      await expect(knopf(page, 'Auf den Startbildschirm')).toHaveCount(0)
    })
  })
})

test.describe('Spiel zu Ende', () => {
  const titel = (page: Page) => page.getByRole('heading', { name: 'Das Spiel ist zu Ende!' })
  const best = { 1: 1000, 2: 2000, 3: 3000, 4: 4000 }

  async function zumEnde(page: Page, stand: object, lauf = {}) {
    await page.addInitScript((s) => {
      if (!localStorage.getItem('ronja')) localStorage.setItem('ronja', JSON.stringify(s))
    }, stand)
    await page.goto('./?test')
    await knopf(page, 'Spielen').tap()
    await gewinne(page, lauf)
  }
  async function gewinne(page: Page, lauf = {}) {
    await page.locator('.schirm:not(.geht) [data-level="5"]').tap()
    await expect(page.locator('#app.spielt')).toBeVisible()
    await beende(page, { level: 5, ...lauf })
    await knopf(page, 'Weiter').tap()
    await expect(page.getByRole('heading', { name: 'Decke gerettet!' })).toBeVisible()
    await knopf(page, 'Weiter').tap()
    await expect(titel(page)).toBeVisible()
  }

  test('kommt jedes Mal nach dem letzten Level und führt zu Sternen, Bestenliste und Ronja TD', async ({
    page,
  }) => {
    // Vier Levels mit je drei Sternen, dazu zwei aus diesem Lauf.
    await zumEnde(page, standVor(5, best), { noHit: false })
    await expect(page.locator('.gb-ende')).toBeFocused()
    const link = page.getByRole('link', { name: /Ronja TD ausprobieren/ })
    await expect(link).toHaveAttribute('href', 'https://konstantinniedermann.github.io/ronja-td/')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener')
    const bild = link.locator('img')
    await expect.poll(() => bild.evaluate((b: HTMLImageElement) => b.naturalWidth)).toBe(192)

    await knopf(page, /^Highscore verbessern/).tap()
    await expect(page.getByRole('tab', { name: 'Gesamt' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(titel(page)).toBeVisible()
    await knopf(page, 'Mehr Sterne sammeln Du hast 14 von 15.').tap()
    await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
    await expect(page.locator('.geht')).toHaveCount(0)
    await gewinne(page)
    await expect(knopf(page, /^Alle Sterne gesammelt! 15 von 15/)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
  })

  for (const m of MASSE)
    test(`passt ohne Scrollen in ${m.width} × ${m.height}`, async ({ page }) => {
      await zumEnde(page, standVor(5, best))
      await page.setViewportSize(m)
      await passt(page, '.gb-ende')
    })
})
