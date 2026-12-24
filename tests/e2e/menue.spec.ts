import { expect, test, type Page } from '@playwright/test'
import { computeScore } from '../../src/shared/score'
import { LAUF, LEVELS, aufrufe, beende, beruehreZiel, mitAttrappe } from './attrappe'

/** Punkte des Musterlaufs; die Richtzeit hängt an der Länge des Levels. */
const PUNKTE = computeScore(LAUF, LEVELS[1]!)
/** Mit Tausendertrennzeichen, je nach Browser ein anderes */
const PUNKTE_TEXT = String(PUNKTE).replace(/(\d{3})$/, '\\D?$1')
const NUR_PUNKTE = new RegExp(`^${PUNKTE_TEXT}$`)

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
  /** Ohne Angabe sind alle Kapitelbilder schon gesehen. */
  kapitel?: number[]
  kissen?: Record<number, number[]>
}
/** Spielstand vor dem ersten Laden setzen; ein späteres Neuladen behält den neuen Stand. */
async function mitStand(page: Page, profile: P[], mehr: object = {}) {
  const stand = {
    version: 1,
    aktiv: 0,
    musik: true,
    geraeusche: true,
    storySeen: true,
    profile: profile.map((p) => ({
      nick: p.nick,
      unlocked: p.unlocked,
      wertung: 2,
      kapitel: p.kapitel ?? [1, 2, 3, 4, 5],
      kissen: p.kissen,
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

/** Lässt die ersten `n` Anfragen je passender Datei scheitern; zählt alle Anfragen. */
async function stoere(page: Page, muster: RegExp, n: number): Promise<Map<string, number>> {
  const anfragen = new Map<string, number>()
  await page.route(muster, (r) => {
    const pfad = new URL(r.request().url()).pathname.split('/assets/')[1]!
    const nr = (anfragen.get(pfad) ?? 0) + 1
    anfragen.set(pfad, nr)
    return nr <= n ? r.abort() : r.continue()
  })
  return anfragen
}
const geladen = (page: Page, ort: string) =>
  expect
    .poll(() =>
      page
        .locator(ort)
        .evaluateAll((alle) => alle.length > 0 && alle.every((e) => e.querySelector('img')?.naturalWidth)),
    )
    .toBe(true)

test('fällt ein Bild der Geschichte oder eines Orts einmal aus, kommt es im zweiten Versuch', async ({
  page,
}) => {
  const anfragen = await stoere(page, /assets\/(manifest\.json|geschichte\/|orte\/)/, 1)
  await page.goto('./?test')
  await knopf(page, 'Spielen').click()
  await geladen(page, '.schirm:not(.geht) .comic-bild')
  expect(anfragen.get('manifest.json')).toBe(2)
  expect(anfragen.get('geschichte/1.webp')).toBe(2)
  await knopf(page, 'Überspringen').click()
  await gestartet(page, 0)
  await knopf(page, 'Überspringen').click()
  await expect(level(page, 1)).toBeVisible()
  await geladen(page, '.schirm:not(.geht) .ort-foto')
  fehler.length = 0
})

test('fehlen Geschichts- und Ortsbilder ganz, bleibt alles bedienbar', async ({ page }) => {
  await stoere(page, /assets\/(geschichte|orte)\//, Infinity)
  await page.goto('./?test')
  await knopf(page, 'Spielen').click()
  await expect(page.getByText('Ronja sitzt auf dem Sofa')).toBeVisible()
  for (let i = 0; i < 3; i++) await knopf(page, 'Weiter').click()
  await gestartet(page, 0)
  await knopf(page, 'Überspringen').click()
  await level(page, 1).click()
  await expect(page.getByText('Im Garten wartet Hera')).toBeVisible()
  await knopf(page, 'Weiter').click()
  await gestartet(page, 1)
  // Nur die gescheiterten Anfragen, kein Fehler im Programm.
  expect(fehler.filter((f) => !/load resource|access control|Blocked by/i.test(f))).toEqual([])
  fehler.length = 0
})

test('Titelbild: das scharfe Bild von Ronja geht vor, sonst kommt die Figur aus dem Spiel', async ({
  page,
}) => {
  const breite = async () => {
    await page.goto('./')
    const figur = page.locator('.am-fenster')
    await expect(figur).toBeVisible({ timeout: 15_000 })
    return figur.evaluate((c: HTMLCanvasElement) => c.width)
  }
  expect(await breite()).toBe(512)
  await page.route('**/assets/titel_ronja_*', (r) => r.abort())
  expect(await breite()).toBe(256)
  fehler.length = 0 // das absichtlich fehlende Bild
})

test('Ronja erscheint auf dem Titelbild erst mit dem Hintergrund, sonst mit dem Ersatz', async ({ page }) => {
  let weiter = () => {}
  await page.route('**/assets/geschichte/titel.webp', async (r) => {
    await new Promise<void>((ok) => (weiter = ok))
    await r.continue()
  })
  const figur = page.locator('.am-fenster')
  await page.goto('./')
  await expect.poll(() => figur.evaluate((c: HTMLCanvasElement) => c.hidden)).toBe(false)
  await expect(figur).toBeHidden()
  weiter()
  await expect(figur).toBeVisible()
  await expect(page.locator('.buehne.gerendert')).toBeVisible()

  await page.unroute('**/assets/geschichte/titel.webp')
  await page.route('**/assets/geschichte/titel.webp', (r) => r.abort())
  await page.goto('./')
  await expect(figur).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('.buehne .zeichnung')).toBeVisible()
  fehler.length = 0 // das absichtlich fehlende Bild
})

test('hängt das Titelbild, kommt nach acht Sekunden der Ersatz', async ({ page }) => {
  await page.clock.install()
  await page.route('**/assets/{geschichte/titel,titel_ronja_0}.webp', () => {})
  // Über ein echtes Netz hängt sonst auch das `load`-Ereignis an diesen Bildern.
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  await expect(knopf(page, 'Spielen')).toBeVisible()
  await page.clock.runFor(7000)
  await expect(page.locator('.am-fenster')).toBeHidden()
  await page.clock.runFor(1500)
  await expect(page.locator('.buehne .zeichnung')).toBeVisible()
  await expect(page.locator('.am-fenster')).toBeVisible()
  expect(await page.locator('.am-fenster').evaluate((c: HTMLCanvasElement) => c.width)).toBe(256)
})

test('«Überspringen» steht nur kurz im Tutorial und weicht einem Sturz; danach geht es über die Pause', async ({
  page,
}) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 0)
  await expect(knopf(page, 'Überspringen')).toBeVisible()
  await expect(knopf(page, 'Überspringen')).toHaveCount(0, { timeout: 8000 })

  await page.evaluate(() => window.__attrappe!.cb.onPause('app'))
  await knopf(page, 'Neustart').click()
  await expect(knopf(page, 'Überspringen')).toBeVisible()
  await page.evaluate(() => window.__attrappe!.cb.onEvent({ type: 'sturz', x: 0, y: 0 }))
  await expect(knopf(page, 'Überspringen')).toHaveCount(0, { timeout: 500 })

  await page.evaluate(() => window.__attrappe!.cb.onPause('app'))
  await knopf(page, 'Tutorial überspringen').click()
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
})

test('«Überspringen» schluckt keinen Sprungtipp, solange es nicht ganz da ist', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 0)
  // Bild für Bild: Zu welchen Zeiten nimmt die Stelle des Knopfs dem Spiel den Tipp weg?
  const bilder = await page.evaluate(async () => {
    const gesehen = { da: [] as boolean[], ausblendend: [] as boolean[] }
    for (;;) {
      await new Promise(requestAnimationFrame)
      const k = document.querySelector<HTMLElement>('.spielknoepfe .knopf')
      if (!k) {
        if (gesehen.da.length) return gesehen
        continue
      }
      const { x, y, width, height } = k.getBoundingClientRect()
      const dort = document.elementFromPoint(x + width / 2, y + height / 2)
      const schluckt = !!dort?.closest('.spielknoepfe')
      if (k.classList.contains('da')) gesehen.da.push(schluckt)
      else if (gesehen.da.length) gesehen.ausblendend.push(schluckt)
    }
  })
  expect(bilder.da).toContain(true)
  expect(bilder.ausblendend.length).toBeGreaterThan(3)
  expect(bilder.ausblendend).not.toContain(true)
})

test('die Orte liegen in jeder Grösse an derselben Stelle des Kartenbilds', async ({ page }) => {
  // Level 5 ist schon geschafft, sonst hüpft sein Rundbild.
  await mitStand(page, [{ nick: 'Mia', unlocked: 5, best: { 5: 100 } }])
  await zuLevels(page)
  const lagen = []
  for (const [width, height] of [
    [667, 375],
    [844, 390],
    [915, 412],
  ] as const) {
    await page.setViewportSize({ width, height })
    lagen.push(
      await page.evaluate(() => {
        const karte = document.querySelector('.landschaft')!.getBoundingClientRect()
        return [...document.querySelectorAll('.schirm:not(.geht) .ort-bild')].map((el) => {
          const r = el.getBoundingClientRect()
          // Auf ein halbes Prozent: Das Rundbild wächst mit der Schrift, sein Rahmen ist fest.
          const anteil = (n: number) => Math.round(n * 200) / 2
          return [
            anteil((r.x + r.width / 2 - karte.x) / karte.width),
            anteil((r.y + r.height / 2 - karte.y) / karte.height),
          ]
        })
      }),
    )
    expect(
      await page.locator('.landschaft').evaluate((el) => {
        const r = el.getBoundingClientRect()
        return r.width / r.height
      }),
    ).toBeCloseTo(16 / 9, 1)
  }
  expect(lagen[0]).toHaveLength(6)
  expect(lagen[1]).toEqual(lagen[0])
  expect(lagen[2]).toEqual(lagen[0])
})

test('gesperrtes Level startet nicht und sagt, was zuerst kommt', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await zuLevels(page)
  await expect(page.locator('.geht')).toHaveCount(0)
  // aria-disabled: Playwright würde sonst auf die Freigabe warten.
  await level(page, 3).click({ force: true })
  await expect(page.getByText('Zuerst kommt: Garten')).toBeVisible()
  expect((await aufrufe(page)).filter((a) => a.startsWith('play'))).toEqual([])
})

test('Name erst nach dem ersten gewerteten Level, dann steht er in der Bestenliste', async ({ page }) => {
  await mitStand(page, [{ nick: '', unlocked: 1 }])
  await imLevel(page, 1)
  await beende(page, { level: 1 })
  await expect(page.locator('.summe-zahl')).toHaveText(NUR_PUNKTE)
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
  await expect(page.getByRole('listitem', { name: new RegExp(`Rang 1: Mia, ${PUNKTE_TEXT}`) })).toBeVisible()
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

test('Resultat teilen kopiert Text und Adresse, wenn es kein Teilen-Menü gibt', async ({ page, baseURL }) => {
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
  expect(text).toMatch(
    new RegExp(`^Ich habe mit Ronja J&R im Garten ${PUNKTE_TEXT} Punkte und 3 von 3 Sternen`),
  )
  expect(text.endsWith(` ${baseURL}`)).toBe(true)
})

test('gespeichert wird bei der Zielberührung, genau einmal, auch wenn man vor dem Resultat geht', async ({
  page,
}) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await beruehreZiel(page, {})
  const nachher = await gespeichert(page)
  expect(nachher.profile[0].unlocked).toBe(2)
  await expect(page.locator('.resultat')).toHaveCount(0)
  await page.evaluate(() => window.__attrappe!.cb.onPause('app'))
  await knopf(page, 'Levelauswahl').click()
  await expect(level(page, 2)).toHaveAccessibleName(/0 von 3 Sternen/)
  await beende(page, {})
  await expect(page.locator('.resultat')).toHaveCount(0)
  expect(await gespeichert(page)).toEqual(nachher)

  // Der nächste Lauf zählt wieder für sich.
  await level(page, 1).click()
  await expect.poll(async () => (await aufrufe(page)).filter((a) => a === 'play 1').length).toBe(2)
  await page.waitForTimeout(700)
  await beruehreZiel(page, { bones: 40 })
  await beende(page, { bones: 40 })
  await expect(page.locator('.stempel')).toBeAttached()
})

test('doppelt gemeldetes Ziel zählt einmal, Weiter startet das nächste Level', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await beende(page, { level: 1 })
  await beende(page, { level: 1, bones: 90 })
  await expect(page.locator('.summe-zahl')).toHaveText(NUR_PUNKTE)
  expect((await gespeichert(page)).profile[0].best[1].score).toBe(PUNKTE)
  await knopf(page, 'Weiter').click()
  await gestartet(page, 2)
})

test('nach Level 5 kommt das Schlussbild, dann das Resultat', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 5 }])
  await imLevel(page, 5)
  await beende(page, { level: 5 })
  await expect(page.getByText('Die Decke ist zurück')).toBeVisible()
  await knopf(page, 'Weiter').click()
  await expect(page.getByRole('heading', { name: 'Decke gerettet!' })).toBeVisible()
  await knopf(page, 'Weiter').click()
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
})

for (const da of [true, false])
  test(`Schlussbild: ${da ? 'Grund und Hunde liegen deckungsgleich' : 'ohne Bildfolge das Standbild'}, ganz zu sehen`, async ({
    page,
  }) => {
    await page.route('**/assets/manifest.json', async (r) => {
      const m = await (await r.fetch()).json()
      delete m.schluss
      delete m.schlussGrund
      if (da) {
        m.schlussGrund = m.story[0]
        m.schluss = { atlas: 'probe.json', frames: ['a'], fps: 8 }
      }
      await r.fulfill({ json: m })
    })
    await page.route('**/assets/probe.json', (r) =>
      r.fulfill({
        json: {
          frames: {
            a: {
              frame: { x: 0, y: 0, w: 50, h: 50 },
              spriteSourceSize: { x: 400, y: 300, w: 50, h: 50 },
              sourceSize: { w: 1600, h: 900 },
            },
          },
          meta: { image: 'ronja_0.webp' },
        },
      }),
    )
    await mitStand(page, [{ nick: 'Mia', unlocked: 5 }])
    await imLevel(page, 5)
    await beende(page, { level: 5 })
    const bild = page.locator('.schluss .comic-bild > img')
    await expect(bild).toBeVisible()
    await expect(bild).toHaveAttribute('src', da ? /geschichte\/1/ : /geschichte\/4/)
    await expect(page.locator('.schluss-hunde')).toHaveCount(da ? 1 : 0)
    for (const [width, height] of [
      [667, 375],
      [844, 390],
      [915, 412],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(600)
      const b = (await bild.boundingBox())!
      expect(Math.abs(b.width / b.height - 16 / 9)).toBeLessThan(0.02)
      expect(b.width).toBeGreaterThan(420)
      if (da) expect(await page.locator('.schluss-hunde').boundingBox()).toEqual(b)
    }
  })

test('Pause, Musik, Geräusche und «Nochmal!» steuern das Spiel', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await page.evaluate(() => window.__attrappe!.cb.onPause('app'))
  await knopf(page, 'Musik ist an').click()
  await expect(knopf(page, 'Musik ist aus')).toBeVisible()
  await expect(knopf(page, 'Geräusche sind an')).toBeVisible()
  expect(await gespeichert(page)).toMatchObject({ musik: false, geraeusche: true })
  await knopf(page, 'Geräusche sind an').click()
  await knopf(page, 'Musik ist aus').click()
  await expect(knopf(page, 'Geräusche sind aus')).toBeVisible()
  expect(await gespeichert(page)).toMatchObject({ musik: true, geraeusche: false })
  await knopf(page, 'Weiterspielen').click()
  expect((await aufrufe(page)).at(-1)).toBe('resume')

  await page.evaluate(() => window.__attrappe!.cb.onEmpty())
  const autsch = page.getByRole('dialog', { name: 'Autsch!' })
  await expect(autsch).toContainText('Alles Gesammelte bleibt!')
  await expect(autsch.locator('.ronja')).toBeVisible()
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
  // Freie Plätze stehen als leere Podeste da.
  await expect(page.getByRole('listitem', { name: 'Rang 3: noch frei' })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(3)
  await expect(page.locator('.podest-ronja')).toBeVisible()
})

test('Hochformat zeigt den Dreh-Hinweis', async ({ page }) => {
  await page.goto('./?test')
  await expect(page.getByText('Bitte Handy drehen')).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByText('Bitte Handy drehen')).toBeVisible()
  await expect(page.getByText('Dreht sich nichts? Ausrichtungssperre ausschalten.')).toBeInViewport({
    ratio: 1,
  })
})

test('zwei offene Tabs überschreiben sich den Spielstand nicht', async ({ page, context }) => {
  await mitStand(page, [
    { nick: 'Mia', unlocked: 1 },
    { nick: 'Tom', unlocked: 1 },
  ])
  await imLevel(page, 1)
  const zweite = await context.newPage()
  await mitAttrappe(zweite)
  await zuLevels(zweite)
  await knopf(zweite, /Spieler wechseln/).click()
  await zweite.getByRole('button', { name: /^Tom/ }).click()
  await expect(knopf(zweite, 'Tom, Spieler wechseln')).toBeVisible()

  // Der Lauf gehört Mia, auch wenn im anderen Tab inzwischen Tom spielt.
  await beende(page, { level: 1 })
  await expect(page.locator('.summe-zahl')).toHaveText(NUR_PUNKTE)
  await knopf(zweite, 'Musik ist an').click()
  await expect(knopf(zweite, 'Musik ist aus')).toBeVisible()

  const s = await gespeichert(page)
  expect([s.musik, s.geraeusche]).toEqual([false, true])
  expect(s.profile.map((p: P) => [p.nick, p.unlocked])).toEqual([
    ['Mia', 2],
    ['Tom', 1],
  ])
  expect(s.profile[0].best[1].score).toBe(PUNKTE)
})

// --- Kapitelbilder, Kissen, alter Spielstand -------------------------------------------------------
const KAPITEL = {
  1: 'Im Garten wartet Hera: «Halt die Ohren in den Wind, dann segelst du!»',
  2: 'Im Wald kennt Gaius den Aufwind: «Er trägt dich hoch hinaus!»',
  3: 'Platsch! Yuki bringt die Schwimmweste: «Lauf mit der Strömung!»',
  4: 'Über die Dächer! Tschiggi zeigt, wie man von Wand zu Wand springt.',
  5: 'Fast eingeholt! Ivy ruft: «Lauf, der Schneeball kommt!»',
}
/** Lässt das Manifest für jedes Level ein Kapitelbild nennen, oder gar keines. */
async function mitKapiteln(page: Page, kapitel: Record<number, string> | undefined) {
  await page.route('**/assets/manifest.json', async (r) => {
    const m = await (await r.fetch()).json()
    await r.fulfill({ json: { ...m, kapitel } })
  })
}
const kapitelbild = (page: Page) => page.locator('.schirm:not(.geht) .comic-bild')

test('vor dem ersten Start jedes Levels kommt einmal sein Kapitelbild, dann lädt das Level', async ({
  page,
}) => {
  await mitKapiteln(page, { 1: 'geschichte/2.webp' })
  await mitStand(page, [
    { nick: 'Mia', unlocked: 5, kapitel: [] },
    { nick: 'Tom', unlocked: 1, kapitel: [] },
  ])
  await zuLevels(page)
  for (const [nr, text] of Object.entries(KAPITEL)) {
    await level(page, Number(nr)).click()
    await expect(page.getByText(text)).toBeVisible()
    expect(await aufrufe(page)).not.toContain(`play ${nr}`)
    await (
      nr === '2' ? knopf(page, 'Überspringen') : nr === '3' ? kapitelbild(page) : knopf(page, 'Weiter')
    ).click()
    await gestartet(page, Number(nr))
    await page.keyboard.press('Escape')
    await knopf(page, 'Levelauswahl').click()
  }
  expect((await gespeichert(page)).profile[0].kapitel).toEqual([1, 2, 3, 4, 5])
  // Beim zweiten Mal geht es direkt los.
  await level(page, 4).click()
  await expect.poll(async () => (await aufrufe(page)).filter((a) => a === 'play 4').length).toBe(2)
  await expect(page.locator('.geschichte')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await knopf(page, 'Levelauswahl').click()
  // Tom hat noch keines gesehen.
  await knopf(page, /Spieler wechseln/).click()
  await page.getByRole('button', { name: /^Tom/ }).click()
  await level(page, 1).click()
  await expect(page.getByText(KAPITEL[1])).toBeVisible()
})

test('Zurück im Kapitelbild führt zur Levelauswahl, und das Bild kommt wieder', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1, kapitel: [] }])
  await zuLevels(page)
  for (const zurueck of [
    () => knopf(page, 'Zurück').last().click(),
    () => page.goBack(),
    () => page.keyboard.press('Escape'),
  ]) {
    await level(page, 1).click()
    await expect(page.getByText(KAPITEL[1])).toBeVisible()
    await zurueck()
    await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
    await expect(page.locator('.geht')).toHaveCount(0)
  }
  expect((await aufrufe(page)).filter((a) => a.startsWith('play'))).toEqual([])
  await level(page, 1).click()
  await expect(page.getByText(KAPITEL[1])).toBeVisible()
})

test('gesehen ist ein Kapitel erst, wenn das Level beginnt: nicht bei Abbruch oder Ladefehler', async ({
  page,
}) => {
  await page.clock.install()
  await page.addInitScript(() => void (window.__traege = true))
  await mitStand(page, [{ nick: 'Mia', unlocked: 1, kapitel: [] }])
  const gesehen = async () => (await gespeichert(page)).profile[0].kapitel
  const bild = page.locator('.schirm:not(.geht) .comic-text')
  const laeuft = (n: number) =>
    expect.poll(async () => (await aufrufe(page)).filter((a) => a === 'play 1').length).toBe(n)
  await zuLevels(page)

  // Abbruch beim Laden
  await level(page, 1).click()
  await expect(bild).toHaveText(KAPITEL[1])
  await knopf(page, 'Weiter').click()
  await laeuft(1)
  await knopf(page, 'Zurück').last().click()
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
  expect(await gesehen()).toEqual([])

  // Ladefehler: Das Bild kommt nochmals, beim neuen Versuch aber nicht dazwischen.
  await level(page, 1).click()
  await expect(bild).toHaveText(KAPITEL[1])
  await knopf(page, 'Weiter').click()
  await laeuft(2)
  await page.clock.runFor(21_000)
  await expect(page.getByRole('dialog', { name: 'Das hat nicht geklappt' })).toBeVisible()
  expect(fehler.splice(0)).toHaveLength(1)
  expect(await gesehen()).toEqual([])
  await knopf(page, 'Nochmal versuchen').click()
  await laeuft(3)
  await expect(bild).toHaveCount(0)
  expect(await gesehen()).toEqual([])
  await page.evaluate(() => window.__attrappe!.lade(1))
  await expect.poll(gesehen).toEqual([1])
})

test('nach dem Resultat führt «Weiter» über das Kapitelbild ins nächste Level', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1, kapitel: [1] }])
  await imLevel(page, 1)
  await beende(page, { level: 1 })
  await knopf(page, 'Weiter').click()
  await expect(page.getByText(KAPITEL[2])).toBeVisible()
  await knopf(page, 'Weiter').last().click()
  await gestartet(page, 2)
})

for (const [wie, kapitel] of [
  ['aus dem Manifest', { 1: 'geschichte/2.webp' }],
  ['als Ortsbild, wenn das Manifest keines nennt', undefined],
  ['als Ortsbild, wenn die Datei fehlt', { 1: 'geschichte/fehlt.webp' }],
] as const)
  test(`Kapitelbild ${wie}`, async ({ page }) => {
    await mitKapiteln(page, kapitel)
    await page.route('**/geschichte/fehlt.webp', (r) => r.abort())
    await mitStand(page, [{ nick: 'Mia', unlocked: 1, kapitel: [] }])
    await zuLevels(page)
    await level(page, 1).click()
    const erwartet = wie === 'aus dem Manifest' ? /geschichte\/2\.webp/ : /orte\/garten\.webp/
    const bild = kapitelbild(page).locator('img')
    await expect(bild).toHaveAttribute('src', erwartet, { timeout: 15_000 })
    await expect(bild).toHaveCount(1)
    expect(await bild.evaluate((b: HTMLImageElement) => b.naturalWidth)).toBeGreaterThan(0)
    if (wie.includes('fehlt')) fehler.length = 0 // die absichtlich fehlende Datei
  })

test('hängt das Kapitelbild, kommt nach acht Sekunden das Ortsbild', async ({ page }) => {
  await page.clock.install()
  await mitKapiteln(page, { 1: 'geschichte/haengt.webp' })
  await page.route('**/geschichte/haengt.webp', () => {})
  await mitStand(page, [{ nick: 'Mia', unlocked: 1, kapitel: [] }])
  await page.goto('./?test')
  await page.clock.runFor(1000)
  await knopf(page, 'Spielen').click()
  await page.clock.runFor(1000)
  await level(page, 1).click()
  await expect(page.getByText(KAPITEL[1])).toBeVisible()
  await page.clock.runFor(6000)
  await expect(kapitelbild(page).locator('img')).toHaveCount(0)
  await page.clock.runFor(3000)
  await expect(kapitelbild(page).locator('img')).toHaveAttribute('src', /orte\/garten/)
})

test('«Geschichte» zeigt den Anfang, gesehene Kapitel und nach Level 5 den Schluss', async ({ page }) => {
  await mitStand(page, [
    { nick: 'Mia', unlocked: 5, kapitel: [1, 2, 4], best: { 5: 100 } },
    { nick: 'Tom', unlocked: 2, kapitel: [1] },
  ])
  const texte = async () => {
    const gesehen: string[] = []
    await knopf(page, 'Geschichte').click()
    const text = page.locator('.schirm:not(.geht) .comic-text')
    for (;;) {
      await expect(text).not.toHaveText(gesehen.at(-1) ?? '')
      gesehen.push((await text.textContent())!)
      const [nr, von] = (await page.locator('.comic-punkte').last().getAttribute('aria-label'))!.match(
        /\d+/g,
      )!
      await knopf(page, 'Weiter').last().click()
      if (nr === von) return gesehen.slice(3)
    }
  }
  await page.goto('./?test')
  expect(await texte()).toEqual([
    KAPITEL[1],
    KAPITEL[2],
    KAPITEL[4],
    'Die Decke ist zurück, und die ganze Familie feiert mit!',
  ])
  await knopf(page, 'Spielen').click()
  await knopf(page, /Spieler wechseln/).click()
  await page.getByRole('button', { name: /^Tom/ }).click()
  await expect(knopf(page, 'Tom, Spieler wechseln')).toBeVisible()
  await expect(page.locator('.geht')).toHaveCount(0)
  await knopf(page, 'Zurück').click()
  expect(await texte()).toEqual([KAPITEL[1]])
})

test('gefundene Kissen gehen ans Spiel, und der Stern zählt alle Läufe zusammen', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1, kissen: { 1: [1] } }])
  await imLevel(page, 1)
  await beende(page, { level: 1, pillows: 1, kissen: [2] })
  await expect(page.getByText('2 von 3 Kissen gefunden')).toBeVisible()
  await expect(page.locator('.ergebnis-stern.geholt')).toHaveCount(2)
  await knopf(page, 'Nochmal').click()
  await expect.poll(async () => (await aufrufe(page)).filter((a) => a === 'play 1').length).toBe(2)
  expect(await page.evaluate(() => window.__attrappe!.gefunden)).toEqual([[1], [1, 2]])
  await expect(page.locator('.schirm')).toHaveCount(0)
  await beende(page, { level: 1, pillows: 1, kissen: [0] })
  await expect(page.getByText('Alle Kissen')).toBeVisible()
  await expect(page.locator('.ergebnis-stern.geholt')).toHaveCount(3)
  const [mia] = (await gespeichert(page)).profile
  expect([mia.kissen[1], mia.stars[1]]).toEqual([
    [0, 1, 2],
    [true, true, true],
  ])
})

test('ein Spielstand der ersten Fassung behält Sterne, Levels und Ton; die Bestenliste beginnt neu', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('ronja')) return
    const alt = {
      version: 1,
      profile: [
        {
          nick: 'Mia',
          unlocked: 3,
          stars: { 0: [true, true, true], 1: [true, true, true], 2: [true, false, false] },
          best: { 1: { score: 2406, at: 1 }, 2: { score: 1500, at: 2 } },
        },
      ],
      aktiv: 0,
      sound: false,
      storySeen: true,
    }
    localStorage.setItem('ronja', JSON.stringify(alt))
  })
  await page.goto('./?test')
  await expect(knopf(page, 'Musik ist aus')).toBeVisible()
  await expect(knopf(page, 'Geräusche sind aus')).toBeVisible()
  await knopf(page, 'Bestenliste').click()
  await expect(page.getByText('Hier ist noch Platz')).toBeVisible()
  await knopf(page, 'Zurück').click()
  await knopf(page, 'Spielen').click()
  await expect(level(page, 1)).toHaveAccessibleName(/3 von 3 Sternen/)
  await expect(level(page, 2)).toHaveAccessibleName(/1 von 3 Sternen/)
  await expect(level(page, 3)).toHaveAccessibleName(/0 von 3 Sternen/)
  await level(page, 1).click()
  await knopf(page, 'Weiter').click()
  await gestartet(page, 1)
  expect(await page.evaluate(() => window.__attrappe!.gefunden)).toEqual([[0, 1, 2]])
  await beende(page, { level: 1, pillows: 0, kissen: [], bones: 0 })
  await expect(page.getByText('Neuer Bestwert!')).toBeVisible()
  const [mia] = (await gespeichert(page)).profile
  expect(mia.stars[1]).toEqual([true, true, true])
  expect(mia.bestAlt).toEqual({ 1: { score: 2406, at: 1 }, 2: { score: 1500, at: 2 } })
  expect(Object.keys(mia.best)).toEqual(['1'])
})

// --- Laden ---------------------------------------------------------------------------------------
test('Ladeschirm zeigt den Fortschritt und lässt sich abbrechen', async ({ page }) => {
  await page.addInitScript(() => void (window.__traege = true))
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await page.evaluate(() => window.__attrappe!.lade(0.4))
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40')
  await expect(page.locator('.laden-pfoten .an')).toHaveCount(2)
  await knopf(page, 'Zurück').click()
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
  // Das halb geladene Spiel darf nicht hinter dem Menü loslaufen.
  expect((await aufrufe(page)).at(-1)).toBe('destroy')

  await level(page, 1).click()
  await expect.poll(async () => (await aufrufe(page)).at(-1)).toBe('play 1')
  await page.evaluate(() => window.__attrappe!.lade(1))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
})

test('Abbruch, solange das Programm noch lädt: Es startet nichts nach', async ({ page }) => {
  await page.addInitScript(() => {
    const { ladeSpiel } = window.__ronjaAnschluesse!
    window.__ronjaAnschluesse!.ladeSpiel = async () => {
      await new Promise((r) => addEventListener('test-weiter', r, { once: true }))
      return ladeSpiel!()
    }
  })
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await zuLevels(page)
  await level(page, 1).click()
  await knopf(page, 'Zurück').click()
  await page.evaluate(() => dispatchEvent(new Event('test-weiter')))
  await page.waitForTimeout(500)
  expect((await aufrufe(page)).filter((a) => a.startsWith('play'))).toEqual([])
  await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
})

test('steht das Laden 20 Sekunden still, gibt es den Ladefehler und einen neuen Versuch', async ({
  page,
}) => {
  await page.clock.install()
  await page.addInitScript(() => void (window.__traege = true))
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await page.clock.runFor(15_000)
  await page.evaluate(() => window.__attrappe!.lade(0.5))
  await page.clock.runFor(15_000)
  // Es ging voran, die Frist beginnt neu.
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.clock.runFor(6_000)
  await expect(page.getByRole('dialog', { name: 'Das hat nicht geklappt' })).toBeVisible()
  expect(fehler.splice(0)).toHaveLength(1)
  expect((await aufrufe(page)).at(-1)).toBe('destroy')

  await page.evaluate(() => (window.__traege = false))
  await knopf(page, 'Nochmal versuchen').click()
  await expect.poll(async () => (await aufrufe(page)).at(-1)).toBe('play 1')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
})

test('kommt das Programm erst nach dem Ladefehler an, startet nichts von selbst', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    const { ladeSpiel } = window.__ronjaAnschluesse!
    const frei = new Promise<void>((r) => window.addEventListener('programm-da', () => r()))
    window.__ronjaAnschluesse!.ladeSpiel = () => frei.then(() => ladeSpiel!())
  })
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await zuLevels(page)
  await level(page, 1).click()
  await expect(page.locator('.laden')).toBeVisible()
  await page.clock.runFor(21_000)
  const dialog = page.getByRole('dialog', { name: 'Das hat nicht geklappt' })
  await expect(dialog).toBeVisible()
  expect(fehler.splice(0)).toHaveLength(1)

  await page.evaluate(() => window.dispatchEvent(new Event('programm-da')))
  await page.clock.runFor(2_000)
  await expect(dialog).toBeVisible()
  expect((await aufrufe(page)).filter((a) => a.startsWith('play'))).toEqual([])

  await knopf(page, 'Nochmal versuchen').click()
  await gestartet(page, 1)
  expect((await aufrufe(page)).filter((a) => a.startsWith('play'))).toEqual(['play 1'])
})

test('Pause gleich beim Fertigladen geht nicht verloren', async ({ page }) => {
  await page.addInitScript(() => void (window.__traege = true))
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await page.evaluate(() => {
    window.__attrappe!.lade(1)
    window.__attrappe!.cb.onPause('app')
  })
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
})

test('«Nochmal versuchen» holt das Programm erneut, ohne die Seite neu zu laden', async ({ page }) => {
  await page.addInitScript(() => {
    const { ladeSpiel } = window.__ronjaAnschluesse!
    // Der frühe Aufruf mit ?test und der erste Levelstart scheitern.
    let versuche = 0
    window.__ronjaAnschluesse!.ladeSpiel = () =>
      ++versuche <= 2 ? Promise.reject(new Error('offline')) : ladeSpiel!()
  })
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await zuLevels(page)
  await page.evaluate(() => (document.title = 'dieselbe Seite'))
  await level(page, 1).click()
  await knopf(page, 'Nochmal versuchen').click()
  await gestartet(page, 1)
  expect(await page.title()).toBe('dieselbe Seite')
  expect(fehler.splice(0)).toHaveLength(1)
})

test('scheitert auch der zweite Versuch, lädt die Seite neu, sofern der Server antwortet', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__ronjaAnschluesse!.ladeSpiel = () => Promise.reject(new Error('offline'))
  })
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await zuLevels(page)
  await level(page, 1).click()
  await page.route('**/*', (r) => (r.request().method() === 'HEAD' ? r.abort() : r.fallback()))
  await knopf(page, 'Nochmal versuchen').click()
  await expect(page.locator('.laden:not(.geht)')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Das hat nicht geklappt' })).toBeVisible()
  await page.unroute('**/*')
  await knopf(page, 'Nochmal versuchen').click()
  await expect(knopf(page, 'Spielen')).toBeVisible()
  fehler.length = 0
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
      if (el.closest('[inert]') || !el.checkVisibility()) return []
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
      { nick: '', unlocked: 5, best: { 1: 2000, 2: 1500, 5: 900 }, kapitel: [1, 2, 3, 4] },
      { nick: 'Lea-Sophie M', unlocked: 1 },
    ])
    await page.goto('./?test')
    await pruefeTippflaechen(page, 'Titel')
    await knopf(page, 'Geschichte').click()
    await pruefeTippflaechen(page, 'Geschichte')
    for (let i = 0; i < 7; i++) await knopf(page, 'Weiter').click()
    await pruefeTippflaechen(page, 'Geschichte, Schluss')
    await knopf(page, 'Weiter').click()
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
    await level(page, 5).click()
    await pruefeTippflaechen(page, 'Kapitelbild')
    await knopf(page, 'Zurück').last().click()
    await level(page, 0).click()
    await gestartet(page, 0)
    await pruefeTippflaechen(page, 'Tutorial')
    await page.keyboard.press('Escape')
    await pruefeTippflaechen(page, 'Pause')
    await knopf(page, 'Weiterspielen').click()
    await page.evaluate(() => window.__attrappe!.cb.onEmpty())
    await pruefeTippflaechen(page, 'Nochmal')
    await knopf(page, 'Nochmal!').click()
    await beende(page, { level: 1, pillows: 2, kissen: [0, 1] })
    await pruefeTippflaechen(page, 'Resultat')
  })
}

// --- Tippsperre, Fokus, Bewegung ------------------------------------------------------------------
for (const ruhig of [false, true])
  test(`Doppeltipp wirkt nicht auf den nächsten Schirm${ruhig ? ' (wenig Bewegung)' : ''}`, async ({
    page,
  }) => {
    if (ruhig) await page.emulateMedia({ reducedMotion: 'reduce' })
    await mitStand(page, [{ nick: 'Mia', unlocked: 5 }])
    await zuLevels(page)
    await expect(page.locator('.geht')).toHaveCount(0)
    // Der Zurück-Knopf der Bestenliste liegt genau über dem der Levelauswahl.
    await knopf(page, 'Bestenliste').click()
    await expect(page.getByRole('tab', { name: 'Gesamt' })).toBeVisible()
    await page.waitForTimeout(600)
    const k = (await knopf(page, 'Zurück').boundingBox())!
    await page.mouse.dblclick(k.x + k.width / 2, k.y + k.height / 2, { delay: 20 })
    await page.waitForTimeout(700)
    await expect(page.getByRole('heading', { name: 'Wohin gehts?' })).toBeVisible()
  })

test('wenig Bewegung: Der alte Schirm ist sofort weg, das Resultat steht sofort', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await page.addInitScript(() => void (window.__traege = true))
  await imLevel(page, 1)
  const schirme = await page.evaluate(() => {
    window.__attrappe!.lade(1)
    return document.querySelectorAll('.schirm').length
  })
  expect(schirme).toBe(0)
  const summe = await page.evaluate((lauf) => {
    window.__attrappe!.cb.onFinish(lauf)
    return document.querySelector('.summe-zahl')!.textContent
  }, LAUF)
  expect(summe).toMatch(NUR_PUNKTE)
})

test('nach dem Dialog ist der Fokus wieder beim Auslöser', async ({ page }) => {
  await mitStand(page, [
    { nick: 'Mia', unlocked: 1 },
    { nick: 'Tom', unlocked: 1 },
  ])
  await zuLevels(page)
  await knopf(page, /Spieler wechseln/).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Wer spielt?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(knopf(page, /Spieler wechseln/)).toBeFocused()
})

test('Escape pausiert und spielt weiter', async ({ page }) => {
  await mitStand(page, [{ nick: 'Mia', unlocked: 1 }])
  await imLevel(page, 1)
  await expect(page.locator('.schirm')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await aufrufe(page)).at(-1)).toBe('resume')
})

test('Homescreen-Tipp auf dem iPhone, einmal weggetippt bleibt er weg', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' }),
  )
  await page.goto('./?test')
  await expect(page.getByText('Zum Home-Bildschirm')).toBeVisible()
  await knopf(page, 'Schliessen').click()
  await expect(page.getByText('Zum Home-Bildschirm')).toHaveCount(0)
  // Der Schlüssel bleibt trotz neuem Spielnamen, sonst käme der Tipp bei allen wieder.
  expect(await page.evaluate(() => localStorage.getItem('ronja-tipp'))).toBe('1')
  await page.reload()
  await expect(knopf(page, 'Spielen')).toBeVisible()
  await expect(page.getByText('Zum Home-Bildschirm')).toHaveCount(0)
})

test('bietet der Browser die Installation an, öffnet der Tipp die Frage', async ({ page }) => {
  await page.goto('./?test')
  await page.evaluate(() => {
    const e = Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => void (document.title = 'gefragt'),
    })
    window.dispatchEvent(e)
  })
  await knopf(page, 'Ronja J&R auf den Startbildschirm').click()
  expect(await page.title()).toBe('gefragt')
})
