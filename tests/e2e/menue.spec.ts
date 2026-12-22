import { expect, test, type Page } from '@playwright/test'
import { aufrufe, beende, mitAttrappe } from './attrappe'

const fehler: string[] = []
test.beforeEach(async ({ page }) => {
  fehler.length = 0
  page.on('pageerror', (e) => fehler.push(e.message))
  page.on('console', (m) => m.type() === 'error' && fehler.push(m.text()))
  await mitAttrappe(page)
})
test.afterEach(() => expect(fehler).toEqual([]))

const knopf = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const level = (page: Page, id: number) => page.locator(`.schirm:not(.geht) [data-level="${id}"]`)
const gestartet = (page: Page, id: number) => expect.poll(() => aufrufe(page)).toContain(`play ${id}`)

interface P {
  nick: string
  unlocked: number
  best?: Record<number, number>
}
/** Spielstand vor dem ersten Laden setzen; ein späteres Neuladen behält den neuen Stand. */
async function mitStand(page: Page, profile: P[], mehr: object = {}) {
  const stand = {
    version: 1,
    aktiv: 0,
    sound: true,
    storySeen: true,
    profile: profile.map((p) => ({
      nick: p.nick,
      unlocked: p.unlocked,
      stars: Object.fromEntries(Object.keys(p.best ?? {}).map((id) => [id, [true, false, true]])),
      best: Object.fromEntries(Object.entries(p.best ?? {}).map(([id, score]) => [id, { score, at: 1 }])),
    })),
    ...mehr,
  }
  await page.addInitScript((s) => {
    if (!localStorage.getItem('ronja')) localStorage.setItem('ronja', JSON.stringify(s))
  }, stand)
}
const gespeichert = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('ronja')!))

async function zuLevels(page: Page) {
  await page.goto('./?test')
  await knopf(page, 'Spielen').click()
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
}
async function imLevel(page: Page, id: number) {
  await zuLevels(page)
  await level(page, id).click()
  await gestartet(page, id)
}

test('erster Start: Geschichte überspringen, Tutorial überspringen, Level 1 ist frei', async ({ page }) => {
  await page.goto('./?test')
  await knopf(page, 'Spielen').click()
  await knopf(page, 'Überspringen').click()
  await gestartet(page, 0)
  await knopf(page, 'Überspringen').click()
  await expect(level(page, 1)).toHaveAccessibleName(/0 von 3 Sternen/)
  await expect(level(page, 2)).toHaveAccessibleName(/gesperrt/)
  // Der Tipp auf den Knopf darf im Spiel kein Sprung sein.
  expect(await aufrufe(page)).not.toContain('sprung')

  await page.reload()
  await knopf(page, 'Spielen').click()
  await expect(level(page, 1)).toHaveAccessibleName(/0 von 3 Sternen/)
})

test('Geschichte zeigt drei Bilder und führt ins Tutorial, danach zur Levelauswahl', async ({ page }) => {
  await page.goto('./?test')
  await knopf(page, 'Spielen').click()
  for (const nr of [1, 2, 3]) {
    await expect(page.getByRole('img', { name: `Bild ${nr} von 3` })).toBeVisible()
    await knopf(page, 'Weiter').click()
  }
  await gestartet(page, 0)
  await beende(page, { level: 0 })
  await expect(page.getByText('Du kannst es!')).toBeVisible()
  await expect(knopf(page, 'Resultat teilen')).toHaveCount(0)
  await knopf(page, 'Weiter').click()
  await expect(level(page, 1)).toHaveAccessibleName(/0 von 3 Sternen/)
})

test('gesperrtes Level startet nicht und sagt, was zuerst kommt', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await zuLevels(page)
  await expect(page.locator('.geht')).toHaveCount(0)
  // aria-disabled: Playwright würde sonst auf die Freigabe warten.
  await level(page, 3).click({ force: true })
  await expect(page.getByText('Zuerst kommt: Garten')).toBeVisible()
  expect(await aufrufe(page)).toEqual([])
})

test('Name erst nach dem ersten gewerteten Level, dann steht er in der Bestenliste', async ({ page }) => {
  await mitStand(page, [{ nick: '', unlocked: 1 }])
  await imLevel(page, 1)
  await beende(page, { level: 1 })
  await expect(page.locator('.summe-zahl')).toHaveText(/^2\D?406$/)
  await expect(page.getByText('Neuer Bestwert!')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await knopf(page, 'Bestenliste').click()

  await page.getByRole('textbox', { name: 'Wie heisst du?' }).fill('M')
  await knopf(page, 'Fertig').click()
  await expect(page.getByText('Etwas zu kurz')).toBeVisible()
  await page.getByRole('textbox').fill('<b>x</b>')
  await knopf(page, 'Fertig').click()
  await expect(page.getByText('nur Buchstaben und Zahlen')).toBeVisible()
  await page.getByRole('textbox').fill('Mia')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listitem', { name: /Rang 1: Mia, 2\D?406/ })).toBeVisible()
})

test('Namensfrage lässt sich überspringen und kommt in der Sitzung nicht wieder', async ({ page }) => {
  await mitStand(page, [{ nick: '', unlocked: 1 }])
  await imLevel(page, 1)
  await beende(page, { level: 1 })
  await knopf(page, 'Nochmal').click()
  await knopf(page, 'Später').click()
  await expect.poll(async () => (await aufrufe(page)).filter((a) => a === 'play 1').length).toBe(2)
  await beende(page, { level: 1 })
  await knopf(page, 'Bestenliste').click()
  await expect(page.getByText('Hier ist noch Platz')).toBeVisible()
  await knopf(page, 'Namen eintragen').click()
  await page.getByRole('textbox').fill('Tom')
  await knopf(page, 'Fertig').click()
  await expect(page.getByRole('listitem', { name: /Rang 1: Tom/ })).toBeVisible()
})

test('vergebener Name gibt einen Hinweis, Namenswechsel zeigt dessen Fortschritt', async ({ page }) => {
  await mitStand(page, [
    { nick: 'Mia', unlocked: 3, best: { 1: 2000, 2: 1500 } },
    { nick: 'Tom', unlocked: 1 },
  ])
  await zuLevels(page)
  await expect(level(page, 2)).toHaveAccessibleName(/2 von 3 Sternen/)
  await knopf(page, /Spieler wechseln/).click()
  await knopf(page, 'Neuer Name').click()
  await page.getByRole('textbox').fill(' TOM ')
  await knopf(page, 'Fertig').click()
  await expect(page.getByText('Diesen Namen gibt es hier schon')).toBeVisible()
  await knopf(page, 'Später').click()

  await page.getByRole('button', { name: /^Tom/ }).click()
  await expect(knopf(page, 'Tom, Spieler wechseln')).toBeVisible()
  await expect(level(page, 2)).toHaveAccessibleName(/gesperrt/)
})

test('Resultat teilen kopiert Text und Adresse, wenn es kein Teilen-Menü gibt', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t: string) => void (document.title = t) },
    })
  })
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await beende(page, { level: 1 })
  await knopf(page, 'Resultat teilen').click()
  await expect(page.getByText('Kopiert!')).toBeVisible()
  const text = await page.title()
  expect(text).toMatch(/im Garten 2\D?406 Punkte und 3 von 3 Sternen/)
  expect(text).toMatch(/\/ronja\/$/)
})

test('doppelt gemeldetes Ziel zählt einmal, Weiter startet das nächste Level', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await beende(page, { level: 1 })
  await beende(page, { level: 1, bones: 90 })
  await expect(page.locator('.summe-zahl')).toHaveText(/^2\D?406$/)
  expect((await gespeichert(page)).profile[0].best[1].score).toBe(2406)
  await knopf(page, 'Weiter').click()
  await gestartet(page, 2)
})

test('nach Level 5 kommt das Schlussbild, dann das Resultat', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 5 }])
  await imLevel(page, 5)
  await beende(page, { level: 5 })
  await expect(page.getByText('Die Decke ist zurück')).toBeVisible()
  await knopf(page, 'Weiter').click()
  await expect(page.getByRole('heading', { name: 'Perfekt!' })).toBeVisible()
  await knopf(page, 'Weiter').click()
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
})

test('Pause, Ton und «Nochmal!» steuern das Spiel', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await page.evaluate(() => window.__attrappe!.cb.onPause('app'))
  await knopf(page, 'Ton ist an').click()
  await expect(knopf(page, 'Ton ist aus')).toBeVisible()
  expect((await gespeichert(page)).sound).toBe(false)
  await knopf(page, 'Weiterspielen').click()
  expect((await aufrufe(page)).at(-1)).toBe('resume')

  await page.evaluate(() => window.__attrappe!.cb.onEmpty())
  await knopf(page, 'Nochmal!').click()
  expect((await aufrufe(page)).at(-1)).toBe('continueRun')

  await page.keyboard.press('Escape')
  await knopf(page, 'Neustart').click()
  expect((await aufrufe(page)).at(-1)).toBe('play 1')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Zurück-Taste pausiert das Spiel und verlässt die Seite nicht', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
  expect((await aufrufe(page)).at(-1)).toBe('pause')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
  await page.goBack()
  await expect(knopf(page, 'Spielen')).toBeVisible()
})

test('Bestenliste je Level mit der Tastatur', async ({ page }) => {
  await mitStand(page, [
    { nick: 'Mia', unlocked: 3, best: { 1: 2000, 2: 100 } },
    { nick: 'Tom', unlocked: 3, best: { 1: 500, 2: 900 } },
  ])
  await page.goto('./?test')
  await knopf(page, 'Bestenliste').click()
  await expect(page.getByRole('listitem', { name: /Rang 1: Mia, 2\D?100/ })).toBeVisible()
  await page.getByRole('tab', { name: 'Gesamt' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Wald' })).toBeFocused()
  await expect(page.getByRole('listitem', { name: 'Rang 1: Tom, 900' })).toBeVisible()
})

test('Hochformat zeigt den Dreh-Hinweis', async ({ page }) => {
  await page.goto('./?test')
  await expect(page.getByText('Bitte Handy drehen')).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByText('Bitte Handy drehen')).toBeVisible()
})

test('ohne ladbares Spiel gibt es einen Ausweg', async ({ page }) => {
  await page.addInitScript(() => {
    window.__ronjaAnschluesse!.ladeSpiel = () => Promise.reject(new Error('offline'))
  })
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await zuLevels(page)
  await level(page, 1).click()
  await expect(page.getByRole('dialog', { name: 'Das hat nicht geklappt' })).toBeVisible()
  await knopf(page, 'Levelauswahl').click()
  await expect(level(page, 1)).toBeVisible()
  expect(fehler.splice(0)).toHaveLength(1)
})

/** Alles Tippbare: mindestens 48 px, ganz im Bild und nicht verdeckt. */
async function pruefeTippflaechen(page: Page, wo: string) {
  // Übergänge abwarten
  await page.waitForTimeout(900)
  const maengel = await page.evaluate(() => {
    const oben = document.querySelector('.dialoge > *') ?? document
    const ueberlauf = [...oben.querySelectorAll<HTMLElement>('.decke :is(li, p, h2, b, span)')]
      .filter((el) => !el.closest('[inert], .stempel, .spieler-liste, .nur-vorlesen'))
      .filter((el) => {
        const tafel = el.closest('.decke')!.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        return r.left < tafel.left || r.right > tafel.right || r.bottom > tafel.bottom
      })
      .map((el) => `${el.textContent}: ragt aus der Tafel`)
    if (ueberlauf.length) return ueberlauf
    return [...oben.querySelectorAll<HTMLElement>('button, input')].flatMap((el) => {
      if (el.closest('[inert]')) return []
      const r = el.getBoundingClientRect()
      const name = el.ariaLabel || el.textContent || el.id
      const drin = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
      const treffer = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      if (r.width < 47.9 || r.height < 47.9) return [`${name}: ${r.width} × ${r.height}`]
      if (!drin) return [`${name}: ragt hinaus`]
      return el.contains(treffer) ? [] : [`${name}: verdeckt`]
    })
  })
  expect(maengel, wo).toEqual([])
}

for (const [width, height] of [
  [667, 375],
  [844, 390],
  [915, 412],
] as const) {
  test(`Tippflächen auf ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await mitStand(page, [
      { nick: '', unlocked: 5, best: { 1: 2000, 2: 1500 } },
      { nick: 'Lea-Sophie M', unlocked: 1 },
    ])
    await page.goto('./?test')
    await pruefeTippflaechen(page, 'Titel')
    await knopf(page, 'Geschichte').click()
    await pruefeTippflaechen(page, 'Geschichte')
    await knopf(page, 'Überspringen').click()
    await knopf(page, 'Bestenliste').click()
    await pruefeTippflaechen(page, 'Bestenliste')
    await knopf(page, 'Zurück').click()
    await knopf(page, 'Spielen').click()
    await pruefeTippflaechen(page, 'Levelauswahl')
    await knopf(page, /Spieler wechseln/).click()
    await pruefeTippflaechen(page, 'Spielerwahl')
    await knopf(page, 'Namen eintragen').click()
    await pruefeTippflaechen(page, 'Spitzname')
    await knopf(page, 'Später').click()
    await knopf(page, 'Schliessen').click()
    await level(page, 0).click()
    await gestartet(page, 0)
    await pruefeTippflaechen(page, 'Tutorial')
    await page.keyboard.press('Escape')
    await pruefeTippflaechen(page, 'Pause')
    await knopf(page, 'Weiterspielen').click()
    await page.evaluate(() => window.__attrappe!.cb.onEmpty())
    await pruefeTippflaechen(page, 'Nochmal')
    await knopf(page, 'Nochmal!').click()
    await beende(page, { level: 1 })
    await pruefeTippflaechen(page, 'Resultat')
  })
}
