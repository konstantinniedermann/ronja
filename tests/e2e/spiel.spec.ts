import type { Page } from '@playwright/test'
import type { LevelDef } from '../../src/shared/types'
import { minilevel } from '../fixtures/minilevel'
import { alsLevel, band, expect, test } from './spielseite'

/** Über die Lücke, auf die Waschmaschine, durch die Umarmung bis ins Ziel. */
const DURCH = band([151, false], [25, true], [67, false], [25, true])
const FREI = alsLevel(minilevel, { entities: minilevel.entities.filter((e) => e.kind === 'ziel') })

const starte = (page: Page, level = minilevel, tasten: boolean[] = [], tempo = 1) =>
  page.evaluate(
    ([l, b, t]) => {
      window.__ronja!.tempo(t)
      window.__ronja!.spieleBand(l, b)
    },
    [level, tasten, tempo] as const,
  )
/** Mit echter Eingabe, über den Weg der Menüs. */
const spiele = (page: Page, level: LevelDef) =>
  page.evaluate((l) => {
    window.__p.level = l
    window.__p.spiel.play(l.id)
  }, level)
const zustand = (page: Page) => page.evaluate(() => window.__ronja!.zustand())
const wartetBis = (page: Page, tick: number) =>
  page.waitForFunction((t) => (window.__ronja!.zustand()?.tick ?? 0) >= t, tick)
const app = (page: Page, versteckt: boolean) =>
  page.evaluate((v) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v })
    document.dispatchEvent(new Event('visibilitychange'))
  }, versteckt)

test('ohne ?test gibt es keinen Testzugang', async ({ page, server, konsole }) => {
  void konsole
  await page.goto(server)
  await page.waitForFunction(() => window.__p)
  expect(await page.evaluate(() => '__ronja' in window)).toBe(false)
})

test('das Minilevel endet mit ziel und genau einem Resultat', async ({ page, seite }) => {
  void seite
  await starte(page, minilevel, DURCH, 4)
  await page.waitForFunction(() => window.__p.resultate.length > 0)
  const s = (await zustand(page))!
  expect(s.status).toBe('ziel')
  const p = await page.evaluate(() => ({
    r: window.__p.resultate,
    e: window.__p.ereignisse,
    l: window.__p.laden,
  }))
  expect(p.r).toHaveLength(1)
  expect(p.r[0]).toMatchObject({ level: 1, bones: 2, kos: 1, hearts: 3, noHit: true, helped: false })
  expect(p.e).toEqual(expect.arrayContaining(['sprung', 'landung', 'knochen', 'ko', 'checkpoint', 'ziel']))
  expect(p.l.at(-1)).toBe(1)
})

test('App-Wechsel mitten im Sprung: tick steht still, danach kein Zeitsprung', async ({ page, seite }) => {
  void seite
  await starte(page, FREI, band([60, false], [25, true]))
  await wartetBis(page, 70)
  await app(page, true)
  const vorher = (await zustand(page))!
  expect(vorher.player.onGround).toBe(false)
  await page.waitForTimeout(700)
  expect((await zustand(page))!.tick).toBe(vorher.tick)
  await app(page, false)
  await page.waitForTimeout(300)
  expect((await zustand(page))!.tick).toBe(vorher.tick)
  expect(await page.evaluate(() => window.__p.pausen)).toEqual(['app'])
  const direkt = await page.evaluate(() => {
    window.__p.spiel.resume()
    return window.__ronja!.zustand()!.tick
  })
  expect(direkt).toBe(vorher.tick)
  await wartetBis(page, vorher.tick + 10)
})

test('der Pause-Knopf pausiert und löst keinen Sprung aus', async ({ page, seite }) => {
  void seite
  await spiele(page, FREI)
  await wartetBis(page, 5)
  const box = page.viewportSize()!
  await page.touchscreen.tap(box.width - 30, 26)
  await page.waitForFunction(() => window.__p.pausen.length > 0)
  expect(await page.evaluate(() => [window.__p.pausen, window.__p.ereignisse])).toEqual([['knopf'], []])
})

test('Tippen, Leertaste und Tastenwiederholung', async ({ page, seite }) => {
  void seite
  await spiele(page, FREI)
  await wartetBis(page, 5)
  await page.touchscreen.tap(300, 200)
  await page.waitForFunction(() => window.__p.ereignisse.includes('sprung'))
  await page.waitForFunction(() => window.__p.ereignisse.includes('landung'))
  await page.keyboard.down('Space')
  await page.keyboard.down('Space')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => window.__p.ereignisse.filter((e) => e === 'landung').length === 2)
  await page.keyboard.up('Space')
  const e = await page.evaluate(() => window.__p.ereignisse)
  expect(e.filter((x) => x === 'sprung')).toHaveLength(2)
  expect(e).not.toContain('pirouette')
})

test('ein Tipp wirkt noch im selben Bild', async ({ page, seite }) => {
  void seite
  await spiele(page, FREI)
  await wartetBis(page, 5)
  const bilder = await page.evaluate(
    () =>
      new Promise<number>((fertig) => {
        let n = 0
        const zaehle = () => {
          n++
          if (window.__p.ereignisse.includes('sprung')) fertig(n)
          else requestAnimationFrame(zaehle)
        }
        window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, clientX: 200, clientY: 200 }))
        requestAnimationFrame(zaehle)
      }),
  )
  expect(bilder).toBe(1)
})

test('Weltwechsel: nur die nötigen Bilder laden, alte freigeben', async ({ page, server, konsole }) => {
  void konsole
  const PNG =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  const s = (atlas: string) => ({ atlas, frames: ['a'], fps: 1 })
  const hund = (atlas: string) => ({
    atlas: [atlas],
    frameSize: 256,
    anims: { lauf: { frames: ['a'], fps: 1, loop: true } },
  })
  const welt = (w: string) => ({ layers: [`${w}_1.webp`, `${w}_2.webp`, `${w}_3.webp`], tiles: {}, deko: [] })
  const geholt: string[] = []
  await page.route('**/assets/*.{json,webp}', (r) => {
    const datei = new URL(r.request().url()).pathname.split('/').pop()!
    if (datei === 'manifest.json')
      return r.fulfill({
        json: {
          ronja: hund('ronja.json'),
          ronjaWeste: hund('weste.json'),
          sprites: { hund_hera: s('hera.json'), hund_yuki: s('yuki.json') },
          worlds: { garten: welt('garten'), bach: welt('bach') },
        },
      })
    geholt.push(datei)
    if (datei.endsWith('.webp'))
      return r.fulfill({ body: Buffer.from(PNG, 'base64'), contentType: 'image/png' })
    const a = { frame: { x: 0, y: 0, w: 1, h: 1 }, spriteSourceSize: { x: 0, y: 0, w: 1, h: 1 } }
    return r.fulfill({
      json: {
        frames: { a: { ...a, rotated: false, trimmed: true, sourceSize: { w: 256, h: 256 } } },
        meta: {},
      },
    })
  })
  await page.goto(`${server}?test`)
  await page.waitForFunction(() => window.__ronja)
  const lade = async (level: LevelDef) => {
    geholt.length = 0
    await starte(page, level)
    await page.waitForFunction(
      (id) => window.__ronja!.zustand() && window.__p.laden.at(-1) === 1 && id,
      level.id,
    )
    await wartetBis(page, 3)
    return [...geholt].sort()
  }
  const garten = [
    'garten_1.webp',
    'garten_2.webp',
    'garten_3.webp',
    'hera.json',
    'hera.webp',
    'ronja.json',
    'ronja.webp',
  ]
  expect(await lade(FREI)).toEqual(garten)
  expect(await lade(FREI)).toEqual([])
  expect(await lade(alsLevel(FREI, { id: 3, world: 'bach' }))).toEqual(
    [
      'bach_1.webp',
      'bach_2.webp',
      'bach_3.webp',
      'weste.json',
      'weste.webp',
      'yuki.json',
      'yuki.webp',
    ].sort(),
  )
  expect(await lade(FREI)).toEqual(garten)
})

test('Hochformat hält an, zurück im Querformat geht es weiter', async ({ page, seite }) => {
  void seite
  await starte(page, FREI)
  await wartetBis(page, 10)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => window.__p.pausen.includes('hochformat'))
  const t = (await zustand(page))!.tick
  await page.evaluate(() => window.__p.spiel.resume())
  await page.waitForTimeout(200)
  expect((await zustand(page))!.tick).toBe(t)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(100)
  await page.evaluate(() => window.__p.spiel.resume())
  await wartetBis(page, t + 5)
})

test('Herzen leer meldet onEmpty, «Nochmal!» geht mit 3 Herzen weiter', async ({ page, seite }) => {
  void seite
  await starte(page, minilevel, [], 4)
  await page.waitForFunction(() => window.__p.leer > 0)
  expect((await zustand(page))!.hearts).toBe(0)
  await page.evaluate(() => window.__p.spiel.continueRun())
  const s = (await zustand(page))!
  expect(s).toMatchObject({ hearts: 3, helped: true, status: 'laeuft' })
  await wartetBis(page, s.tick + 20)
  expect(await page.evaluate(() => window.__p.leer)).toBe(1)
})

test('fehlende Bilder und Ladefehler geben Platzhalter statt Absturz', async ({ page, server }) => {
  // Eigene Seite ohne Konsolenprüfung: Der Browser meldet die fehlenden Dateien selbst.
  await page.route('**/assets/manifest.json', (r) =>
    r.fulfill({
      json: {
        sprites: { waschmaschine: { atlas: 'weg.json', frames: ['a'], fps: 5 } },
        worlds: { garten: { layers: ['weg1.webp', 'weg2.webp', 'weg3.webp'], tiles: {}, deko: [] } },
        ui: { herz: 'weg_herz.webp' },
      },
    }),
  )
  await page.route('**/assets/weg*', (r) => r.fulfill({ status: 404, body: '' }))
  const warnungen: string[] = []
  page.on('console', (m) => m.type() === 'warning' && warnungen.push(m.text()))
  await page.goto(`${server}?test`)
  await page.waitForFunction(() => window.__ronja)
  await starte(page, minilevel, DURCH, 4)
  await page.waitForFunction(() => window.__p.resultate.length > 0)
  expect(warnungen.join()).toContain('waschmaschine')
})

test('destroy räumt alles weg', async ({ page, seite }) => {
  void seite
  await starte(page, FREI)
  await wartetBis(page, 5)
  await page.evaluate(() => window.__p.spiel.destroy())
  await page.waitForFunction(() => document.querySelectorAll('canvas').length === 0)
  expect(await page.evaluate(() => '__ronja' in window)).toBe(false)
})

test('Rechenzeit pro Bild bleibt klein', async ({ page, seite }, info) => {
  void seite
  await starte(page, minilevel, DURCH)
  await page.waitForFunction(() => window.__p.resultate.length > 0)
  const z = (await page.evaluate(() => window.__ronja!.bildzeiten())).sort((a, b) => a - b)
  const p = (q: number) => z[Math.floor((z.length - 1) * q)]!
  const text = `${z.length} Bilder: Median ${p(0.5).toFixed(2)} ms, 95 % ${p(0.95).toFixed(2)} ms`
  info.annotations.push({ type: 'Rechenzeit', description: text })
  console.log(info.project.name, text)
  expect(z.length).toBeGreaterThan(100)
  expect(p(0.95)).toBeLessThan(8)
})
