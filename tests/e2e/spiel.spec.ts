import type { Page, Route } from '@playwright/test'
import type { LevelDef } from '../../src/shared/types'
import { HUD_BILDER, spriteNamen } from '../../src/game/bedarf'
import { minilevel } from '../fixtures/minilevel'
import { nurLokal } from './fremd'
import { alsLevel, band, expect, test } from './spielseite'

test.skip(...nurLokal)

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
/** Grösste Höhe über dem Boden bis zur Landung. */
const sprunghoehe = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((fertig) => {
        let oben = Infinity
        const bild = () => {
          const p = window.__ronja!.zustand()!.player
          oben = Math.min(oben, p.y)
          if (oben < 430 && p.onGround) fertig(p.y - oben)
          else requestAnimationFrame(bild)
        }
        bild()
      }),
  )
const wartetBis = (page: Page, tick: number) =>
  page.waitForFunction((t) => (window.__ronja!.zustand()?.tick ?? 0) >= t, tick)
const app = (page: Page, versteckt: boolean) =>
  page.evaluate((v) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v })
    document.dispatchEvent(new Event('visibilitychange'))
  }, versteckt)

/**
 * Winzige Bilder statt der echten Grafik. Gibt die Liste der geholten Dateien zurück.
 * `langsam` kommt erst nach `warte`: nach einer festen Zeit, oder wenn der Test sie freigibt.
 */
async function bilderAttrappe(
  page: Page,
  langsam?: RegExp,
  warte: () => Promise<void> = () => new Promise((ok) => setTimeout(ok, 400)),
): Promise<string[]> {
  // Beim Abbruch ist die Anfrage schon weg, bevor die Antwort kommt.
  const antworte = (r: Route, a: Parameters<Route['fulfill']>[0]) => r.fulfill(a).catch(() => {})
  const PNG =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  const s = (atlas: string) => ({ atlas, frames: ['a'], fps: 1 })
  const hund = (atlas: string) => ({
    atlas: [atlas],
    frameSize: 256,
    anims: Object.fromEntries(
      ['lauf', 'sprung', 'fall', 'pirouette', 'sitz', 'schmusen', 'treffer'].map((art) => [
        art,
        { frames: ['a'], fps: 1, loop: true },
      ]),
    ),
  })
  const tiles = Object.fromEntries(
    ['boden', 'boden_oben', 'einweg', 'wasser', 'eis'].map((art) => [art, 'kachel.webp']),
  )
  const welt = (w: string) => ({ layers: [`${w}_1.webp`, `${w}_2.webp`, `${w}_3.webp`], tiles, deko: [] })
  const dinge = Object.fromEntries(spriteNamen(FREI).map((n) => [n, s('dinge.json')]))
  const geholt: string[] = []
  await page.route('**/assets/*.{json,webp}', async (r) => {
    const datei = new URL(r.request().url()).pathname.split('/').pop()!
    if (datei === 'manifest.json')
      return antworte(r, {
        json: {
          ronja: hund('ronja.json'),
          ronjaWeste: hund('weste.json'),
          sprites: { ...dinge, hund_hera: s('hera.json'), hund_yuki: s('yuki.json') },
          worlds: { garten: welt('garten'), bach: welt('bach') },
          ui: Object.fromEntries(HUD_BILDER.map((u) => [u, 'ui.webp'])),
        },
      })
    geholt.push(datei)
    if (langsam?.test(datei)) await warte()
    if (datei.endsWith('.webp'))
      return antworte(r, { body: Buffer.from(PNG, 'base64'), contentType: 'image/png' })
    const a = { frame: { x: 0, y: 0, w: 1, h: 1 }, spriteSourceSize: { x: 0, y: 0, w: 1, h: 1 } }
    return antworte(r, {
      json: {
        frames: { a: { ...a, rotated: false, trimmed: true, sourceSize: { w: 256, h: 256 } } },
        meta: {},
      },
    })
  })
  return geholt
}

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
  expect(await page.evaluate(() => window.__p.ziele)).toEqual(p.r)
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
  // Auch über die nächsten Bilder: nie mehr Ticks als Zeit vergangen ist, Ronja nie rückwärts.
  const verlauf = await page.evaluate(
    () =>
      new Promise<{ ms: number; tick: number; x: number }[]>((fertig) => {
        const start = performance.now()
        const v: { ms: number; tick: number; x: number }[] = []
        window.__p.spiel.resume()
        const bild = () => {
          const s = window.__ronja!.zustand()!
          v.push({ ms: performance.now() - start, tick: s.tick, x: s.player.x })
          if (s.tick < v[0]!.tick + 10) requestAnimationFrame(bild)
          else fertig(v)
        }
        bild()
      }),
  )
  expect(verlauf[0]!.tick).toBe(vorher.tick)
  verlauf.forEach((b, i) => {
    expect(b.tick - vorher.tick).toBeLessThanOrEqual(Math.max(0, b.ms - 950) / (1000 / 60) + 2)
    expect(b.x).toBeGreaterThanOrEqual(verlauf[i - 1]?.x ?? vorher.player.x)
  })
  await wartetBis(page, vorher.tick + 10)
})

test('nach der Pause zählt es rund eine Sekunde herunter, eine neue Pause gilt auch dann', async ({
  page,
  seite,
}) => {
  void seite
  await starte(page, FREI, band([60, false], [25, true]))
  await wartetBis(page, 70)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  const { tick, player } = (await zustand(page))!
  expect(player.onGround).toBe(false)
  await page.evaluate(() => window.__p.spiel.resume())
  await page.waitForTimeout(500)
  expect((await zustand(page))!.tick).toBe(tick)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.waitForTimeout(1300)
  expect((await zustand(page))!.tick).toBe(tick)
  expect(await page.evaluate(() => window.__p.pausen)).toEqual(['app', 'app'])
  const ms = await page.evaluate(
    (t) =>
      new Promise<number>((fertig) => {
        window.__p.spiel.resume()
        const start = performance.now()
        const bild = () =>
          window.__ronja!.zustand()!.tick > t
            ? fertig(performance.now() - start)
            : requestAnimationFrame(bild)
        bild()
      }),
    tick,
  )
  expect(ms).toBeGreaterThan(900)
  expect(ms).toBeLessThan(2500)
})

/** Bildpunkte im Gold des Countdowns, dort wo er steht. */
async function gold(page: Page): Promise<number> {
  const { width, height } = page.viewportSize()!
  const clip = { x: width / 2 - 70, y: height * 0.42 - 60, width: 140, height: 120 }
  const bild = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
    const s = c.getContext('2d')!
    s.drawImage(img, 0, 0)
    const d = s.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 0; i < d.length; i += 4)
      if (d[i]! > 235 && Math.abs(d[i + 1]! - 217) < 14 && Math.abs(d[i + 2]! - 61) < 25) n++
    return n
  }, bild)
}
const pausiereUndWeiter = async (page: Page) => {
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.waitForTimeout(100)
  await page.evaluate(() => window.__p.spiel.resume())
  await page.waitForTimeout(250)
}

test('der Countdown ist auch zu sehen, solange die Blende noch zu ist', async ({ page, seite }) => {
  void seite
  await starte(page, FREI)
  await wartetBis(page, 1)
  await pausiereUndWeiter(page)
  expect(await gold(page)).toBeGreaterThan(300)
  // Ist er vorbei, ist auch die Blende offen.
  await page.waitForTimeout(1300)
  expect(await gold(page)).toBeLessThan(100)
})

test('auch nach einer Pause in der Umarmung am Checkpoint zählt es herunter', async ({ page, seite }) => {
  void seite
  await starte(page, minilevel, DURCH)
  await page.waitForFunction(() => window.__ronja!.zustand()?.status === 'schmust', null, { polling: 'raf' })
  await pausiereUndWeiter(page)
  expect(await gold(page)).toBeGreaterThan(300)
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
  const geholt = await bilderAttrappe(page)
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
    'dinge.json',
    'dinge.webp',
    'garten_1.webp',
    'garten_2.webp',
    'garten_3.webp',
    'hera.json',
    'hera.webp',
    'kachel.webp',
    'ronja.json',
    'ronja.webp',
    'ui.webp',
  ]
  // Was beide Welten brauchen, bleibt im Speicher.
  const eigenes = garten.filter((d) => !/^(dinge|kachel|ui)/.test(d))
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
  expect(await lade(FREI)).toEqual(eigenes)
})

test('Garten, während des Ladens Bach, zurück: nichts bleibt liegen', async ({ page, server, konsole }) => {
  void konsole
  const geholt = await bilderAttrappe(page, /_[23]\.webp|yuki|weste/)
  await page.goto(`${server}?test`)
  await page.waitForFunction(() => window.__ronja)
  const bach = alsLevel(FREI, { id: 3, world: 'bach' })
  await starte(page, FREI)
  await expect.poll(() => geholt.includes('garten_2.webp')).toBe(true)
  await starte(page, bach)
  await expect.poll(() => geholt.includes('bach_2.webp')).toBe(true)
  await starte(page, FREI)
  await wartetBis(page, 3)
  // Späte Antworten abwarten
  await page.waitForTimeout(700)
  const da = await page.evaluate(() => window.__p.texturen())
  expect(da.filter((k) => /\.(json|webp)$/.test(k)).sort()).toEqual([
    'dinge.json',
    'garten_1.webp',
    'garten_2.webp',
    'garten_3.webp',
    'hera.json',
    'kachel.webp',
    'ronja.json',
    'ui.webp',
  ])
  expect(da.filter((k) => k.startsWith('platzhalter:'))).toEqual([])
})

/** Hält die Gartenbilder zurück, bis der Test sie freigibt: So ist sicher noch Ladezeit, auch auf einem trägen Rechner. */
async function haltImLaden(page: Page, server: string): Promise<() => void> {
  let gibFrei = () => {}
  const frei = new Promise<void>((ok) => (gibFrei = ok))
  const geholt = await bilderAttrappe(page, /garten/, () => frei)
  await page.goto(`${server}?test`)
  await page.waitForFunction(() => window.__ronja)
  await starte(page, FREI)
  await expect.poll(() => geholt.includes('garten_1.webp')).toBe(true)
  return gibFrei
}

const MITTEN_IM_LADEN: [string, string[], (page: Page) => Promise<void>][] = [
  ['blur', ['app'], (page) => page.evaluate(() => void window.dispatchEvent(new Event('blur')))],
  [
    'App-Wechsel und zurück',
    ['app'],
    async (page) => {
      await app(page, true)
      await app(page, false)
    },
  ],
  ['pause() der Menüs', [], (page) => page.evaluate(() => window.__p.spiel.pause())],
]
for (const [name, gemeldet, tu] of MITTEN_IM_LADEN)
  test(`Pause während des Ladens gilt danach: ${name}`, async ({ page, server, konsole }) => {
    void konsole
    const gibFrei = await haltImLaden(page, server)
    await tu(page)
    expect(await zustand(page)).toBeNull()
    gibFrei()
    await page.waitForFunction(() => window.__ronja!.zustand())
    await page.waitForTimeout(300)
    expect((await zustand(page))!.tick).toBe(0)
    expect(await page.evaluate(() => window.__p.pausen)).toEqual(gemeldet)
    await page.evaluate(() => window.__p.spiel.resume())
    await wartetBis(page, 5)
  })

test('blur zwischen Spielaufbau und play() gilt danach, ausser man ist vorher zurück', async ({
  page,
  seite,
}) => {
  const spieleNach = (...ereignisse: string[]) =>
    page.evaluate(
      ([liste, l]) => {
        window.__p.level = l
        for (const e of liste) window.dispatchEvent(new Event(e))
        window.__p.spiel.play(l.id)
      },
      [ereignisse, FREI] as const,
    )
  await spieleNach('blur')
  await page.waitForFunction(() => window.__ronja!.zustand())
  await page.waitForTimeout(300)
  expect((await zustand(page))!.tick).toBe(0)
  expect(await page.evaluate(() => window.__p.pausen)).toEqual(['app'])
  await page.evaluate(() => window.__p.spiel.resume())
  await wartetBis(page, 5)

  await page.goto(`${seite}?test`)
  await page.waitForFunction(() => window.__p && window.__ronja)
  await page.evaluate(() => window.__p.spiel.pause())
  await spieleNach('blur', 'focus')
  await wartetBis(page, 5)
  expect(await page.evaluate(() => window.__p.pausen)).toEqual([])
})

test('resume() während des Ladens hebt die gewünschte Pause auf', async ({ page, server, konsole }) => {
  void konsole
  const gibFrei = await haltImLaden(page, server)
  await page.evaluate(() => {
    window.__p.spiel.pause()
    window.__p.spiel.resume()
  })
  gibFrei()
  await wartetBis(page, 5)
})

test('blur pausiert und löst gehaltene Finger', async ({ page, seite }) => {
  void seite
  await spiele(page, FREI)
  await wartetBis(page, 5)
  // Alles in der Seite, damit der blur sicher früh im Sprung kommt.
  await page.evaluate(
    () =>
      new Promise<void>((fertig) => {
        window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, clientX: 200, clientY: 200 }))
        requestAnimationFrame(() => {
          window.dispatchEvent(new Event('blur'))
          fertig()
        })
      }),
  )
  expect(await page.evaluate(() => window.__p.ereignisse)).toContain('sprung')
  expect(await page.evaluate(() => window.__p.pausen)).toEqual(['app'])
  await page.evaluate(() => window.__p.spiel.resume())
  expect(await sprunghoehe(page)).toBeLessThan(100)
})

test('pointercancel zählt als Loslassen', async ({ page, seite }) => {
  void seite
  const springe = async (abbrechen: boolean) => {
    await spiele(page, FREI)
    await wartetBis(page, 5)
    await page.evaluate((ab) => {
      const e = { pointerId: 3, clientX: 200, clientY: 200 }
      window.dispatchEvent(new PointerEvent('pointerdown', e))
      if (ab) window.dispatchEvent(new PointerEvent('pointercancel', e))
    }, abbrechen)
    return sprunghoehe(page)
  }
  expect(await springe(true)).toBeLessThan(100)
  expect(await springe(false)).toBeGreaterThan(130)
})

test('Loslassen über einem Menüknopf zählt auch', async ({ page, seite }) => {
  void seite
  await spiele(page, FREI)
  await wartetBis(page, 5)
  await page.evaluate(() => {
    // Wie die Ebenen der Menüs: Was dort geschieht, steigt nicht bis zum Fenster auf.
    const knopf = document.body.appendChild(document.createElement('button'))
    knopf.addEventListener('pointerup', (e) => e.stopPropagation())
    const e = { pointerId: 3, clientX: 200, clientY: 200, bubbles: true }
    window.dispatchEvent(new PointerEvent('pointerdown', e))
    knopf.dispatchEvent(new PointerEvent('pointerup', e))
  })
  expect(await sprunghoehe(page)).toBeLessThan(100)
})

test('nach dem Resultat startet das nächste Level, nach destroy() passiert nichts mehr', async ({
  page,
  seite,
}) => {
  void seite
  await starte(page, minilevel, DURCH, 6)
  await page.waitForFunction(() => window.__p.resultate.length > 0)
  // Die Zeichenschleife schläft jetzt.
  await page.waitForTimeout(200)
  await starte(page, FREI)
  await wartetBis(page, 5)
  await page.evaluate(async () => {
    const { spiel } = window.__p
    spiel.destroy()
    for (const f of ['play', 'pause', 'resume', 'continueRun', 'destroy'] as const) spiel[f](1)
    await new Promise((ok) => setTimeout(ok, 200))
    spiel.play(1)
  })
})

test('Grafik weg und wieder da: Pause, danach dasselbe Bild', async ({ page, seite }) => {
  void seite
  await starte(page, minilevel, [])
  await wartetBis(page, 60)
  await page.evaluate(() => window.__p.spiel.pause())
  await page.waitForTimeout(150)
  const vorher = await page.screenshot()
  const verloren = await page.evaluate(async () => {
    const gl =
      document.querySelector('canvas')!.getContext('webgl2') ??
      document.querySelector('canvas')!.getContext('webgl')
    const verlust = gl!.getExtension('WEBGL_lose_context')!
    verlust.loseContext()
    await new Promise((ok) => setTimeout(ok, 200))
    const weg = gl!.isContextLost()
    verlust.restoreContext()
    await new Promise((ok) => setTimeout(ok, 500))
    return weg && !gl!.isContextLost()
  })
  expect(verloren).toBe(true)
  const danach = await page.screenshot()
  expect(danach.equals(vorher)).toBe(true)
  await page.evaluate(() => window.__p.spiel.resume())
  await wartetBis(page, 70)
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

test('fehlen nötige Bilder, beginnt das Level nicht, auch nicht mit einer Pause im Laden', async ({
  page,
  server,
}) => {
  // Eigene Seite ohne Konsolenprüfung: Der Browser meldet die fehlenden Dateien selbst.
  let fehlt = true
  await page.route('**/objekte_0.webp', (r) => (fehlt ? r.fulfill({ status: 404, body: '' }) : r.continue()))
  const warnungen: string[] = []
  page.on('console', (m) => m.type() === 'warning' && warnungen.push(m.text()))
  await page.goto(`${server}?test`)
  await page.waitForFunction(() => window.__ronja)
  await starte(page, minilevel, DURCH, 4)
  await app(page, true)
  await app(page, false)
  await page.waitForFunction(() => window.__p.pausen.length > 0)
  expect(await zustand(page)).toBeNull()
  expect(await page.evaluate(() => window.__p.pausen)).toEqual(['app'])
  expect(await page.evaluate(() => Math.max(0, ...window.__p.laden))).toBeLessThan(1)

  fehlt = false
  await page.evaluate(() => window.__p.spiel.resume())
  await page.waitForFunction(() => window.__p.resultate.length > 0)
  expect(warnungen.filter((w) => w.includes('Platzhalter'))).toEqual([])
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
  expect(z.length).toBeGreaterThan(100)
  expect(p(0.95)).toBeLessThan(8)
})
