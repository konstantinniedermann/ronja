// Zeichnet das Spiel die Elemente aus docs/spec.md §13? Gespielt wird ein eigenes Testlevel.
import type { Page } from '@playwright/test'
import type { LevelDef } from '../../src/shared/types'
import { ALLES, ausbaulevel, fuehreVor, rettungslevel } from '../fixtures/ausbau'
import { nurLokal } from './fremd'
import type { Gezeichnet } from './seite/seite'
import { expect, test } from './spielseite'

test.skip(...nurLokal)

interface Bild {
  tick: number
  /** Ronja in der Simulation */
  x: number
  anim: string
  richtung: number
  blase: boolean
  segelRest: number
  bilder: Gezeichnet[]
}

/**
 * Zeichnet Bild für Bild auf, was die Szene zeigt, bis zum Tick `bis`. `muster` wählt die Texturen.
 * Wie viele Bilder das sind, hängt vom Rechner ab: Neben anderen Läufen sind es deutlich weniger.
 */
async function nimmAuf(page: Page, muster: string, bis: number): Promise<Bild[]> {
  return page.evaluate(
    ([m, t]) =>
      new Promise<Bild[]>((fertig) => {
        const passt = new RegExp(m)
        const liste: Bild[] = []
        const bild = () => {
          const s = window.__ronja!.zustand()
          if (s)
            liste.push({
              tick: s.tick,
              x: s.player.x,
              anim: s.player.anim,
              richtung: s.richtung,
              blase: s.blase,
              segelRest: s.segelRest,
              bilder: window.__p.bilder().filter((b) => passt.test(b.key) || passt.test(b.text)),
            })
          if (s && (s.tick >= t || s.status === 'ziel' || s.status === 'leer')) fertig(liste)
          else requestAnimationFrame(bild)
        }
        bild()
      }),
    [muster, bis] as const,
  )
}
const starte = (page: Page, level: LevelDef, band: boolean[], tempo: number) =>
  page.evaluate(
    ([l, b, t]) => {
      window.__ronja!.tempo(t)
      window.__ronja!.spieleBand(l, b)
    },
    [level, band, tempo] as const,
  )
const RONJA = '^ronja(Weste)?_'
const nur = (b: Bild, key: string) => b.bilder.filter((x) => x.key === key)

test('das Testlevel läuft im Browser bis ins Ziel, ohne Platzhalter und mit allen Ereignissen', async ({
  page,
  seite,
}) => {
  void seite
  const warnungen: string[] = []
  page.on('console', (m) => m.type() === 'warning' && warnungen.push(m.text()))
  const level = ausbaulevel('bach')
  await starte(page, level, fuehreVor(level, ALLES).band, 4)
  await page.waitForFunction(() => window.__p.resultate.length > 0)
  const p = await page.evaluate(() => [window.__p.ereignisse, window.__p.resultate[0]!] as const)
  expect(p[0]).toEqual(expect.arrayContaining(['segeln', 'wandsprung', 'schneeball', 'kissen', 'ziel']))
  expect(p[1]).toMatchObject({ hearts: 3, noHit: true })
  expect(warnungen.filter((w) => w.includes('Platzhalter'))).toEqual([])
})

test('Ronja segelt, hängt an der Wand und schaut nach dem Wandsprung nach links; das Bild kehrt nicht um', async ({
  page,
  seite,
}) => {
  void seite
  test.setTimeout(120_000)
  const level = ausbaulevel('wald')
  const v = fuehreVor(level, ALLES)
  await starte(page, level, v.band, 1.5)
  const muster = `${RONJA}|segelbogen`
  const alle = await nimmAuf(page, muster, v.tick('wandsprung') - 15)
  // An der Wand hängt sie nur wenige Ticks; langsamer gespielt reicht das auch auf einem beschäftigten Rechner.
  // Unter 0.2 stünde das Spiel still, siehe takt.ts.
  await page.evaluate(() => window.__ronja!.tempo(0.2))
  alle.push(...(await nimmAuf(page, muster, v.tick('wandsprung', 2) + 30)))
  const ronja = (b: Bild) => b.bilder.find((x) => new RegExp(RONJA).test(x.key))
  const segelnd = alle.filter((b) => b.anim === 'segeln')
  expect(segelnd.length).toBeGreaterThan(5)
  for (const b of segelnd) {
    expect(ronja(b)!.frame).toContain('segeln')
    // Der Bogen zeigt, was von den 50 Ticks bleibt.
    if (b.segelRest > 0) expect(nur(b, 'segelbogen')[0]!.frame).toBe(String(Math.ceil(b.segelRest / 2)))
  }
  const wand = alle.filter((b) => b.anim === 'wand')
  expect(wand.length).toBeGreaterThan(3)
  for (const b of wand) expect(ronja(b)!.frame).toContain('wand')
  expect(new Set(wand.map((b) => b.richtung))).toEqual(new Set([1, -1]))
  for (const b of alle) if (ronja(b)) expect(ronja(b)!.flipX).toBe(b.richtung < 0)
  const kamera = alle.flatMap((b) => ronja(b)?.kamera ?? [])
  // Ohne Wackeln geht das Bild in diesem Abschnitt nie zurück.
  kamera.forEach((x, i) => expect(x).toBeGreaterThanOrEqual((kamera[i - 1] ?? x) - 0.01))
})

for (const ruhig of [false, true])
  test(`Aufwind und Strömung sind zu sehen${ruhig ? ', auch wenn sich wenig bewegen soll' : ' und bewegen sich'}`, async ({
    page,
    server,
    konsole,
  }) => {
    void konsole
    await page.emulateMedia({ reducedMotion: ruhig ? 'reduce' : 'no-preference' })
    await page.goto(`${server}?test`)
    await page.waitForFunction(() => window.__p && window.__ronja)
    const level = ausbaulevel('bach')
    const v = fuehreVor(level, ALLES)
    await starte(page, level, v.band, 1.5)
    const alle = await nimmAuf(page, '^(aufwind|windpfeil|strom.*|boden/bach_strom.*)$', v.tick('segeln'))
    const am = alle.find((b) => b.tick > 20)!
    const imWind = alle.at(-1)!
    expect(nur(am, 'boden/bach_strom_vor.webp').length).toBeGreaterThan(5)
    expect(nur(am, 'stromufer').length).toBeGreaterThan(1)
    const glanz = alle.flatMap((b) => nur(b, 'stromkeil_vor').filter((g) => g.x === 10 * 48))
    expect(new Set(glanz.map((g) => Math.round(g.lauf))).size > 3).toBe(!ruhig)
    expect(alle.some((b) => nur(b, 'stromkeil_zurueck').length > 0)).toBe(true)
    // Mit dem Strom Streifen hinter Ronja, dagegen eine Bugwelle vor ihr, auf trockenem Boden nichts.
    const spuren = alle.flatMap((b) =>
      nur(b, 'stromspur').map((x) => `${x.frame} ${x.x < b.x ? 'hinten' : 'vorne'}`),
    )
    expect(new Set(spuren)).toEqual(new Set(['0 hinten', '1 vorne']))
    expect(nur(imWind, 'stromspur')).toEqual([])
    expect(nur(imWind, 'aufwind').length).toBeGreaterThan(0)
    expect(nur(imWind, 'windpfeil').filter((p) => p.alpha > 0.5).length).toBeGreaterThan(1)
    const [pfeil] = nur(imWind, 'windpfeil')
    const vorher = nur(alle.at(-4)!, 'windpfeil').find((p) => p.x === pfeil!.x)
    expect(vorher!.y === pfeil!.y).toBe(ruhig)
  })

test('der Schneeball kündigt sich am linken Rand an und zerfällt nach dem Treffer', async ({
  page,
  seite,
}) => {
  void seite
  // Ohne den Abgrund davor: Ronja läuft bis zur Stufe und bleibt dort stehen.
  const level = rettungslevel('berge')
  const tiles = level.tiles.map((r) => r.map((k, c) => (c > 50 && c < 65 ? r[48]! : k)))
  const flach = { ...level, tiles }
  const v = fuehreVor(flach, [], 1500)
  await starte(page, flach, v.band, 2)
  const alle = await nimmAuf(page, '^(achtung|schneeball.*)$', v.tick('treffer') + 30)
  const ab = v.tick('schneeball')
  const rollt = alle.filter((b) => b.tick > ab && b.tick < v.tick('treffer'))
  expect(rollt.length).toBeGreaterThan(8)
  for (const b of rollt) {
    const [schild] = nur(b, 'achtung')
    expect(schild!.x - schild!.kamera).toBeGreaterThan(30)
  }
  expect(new Set(rollt.flatMap((b) => nur(b, 'schneeball_0.json').map((s) => s.frame))).size).toBeGreaterThan(
    4,
  )
  expect(alle.filter((b) => b.tick < ab).flatMap((b) => nur(b, 'achtung'))).toEqual([])
  expect(nur(alle.at(-1)!, 'schneeball_0.json')[0]!.frame).toContain('schneeball_ko')
})

test('schon gefundene Kissen sind blass und lassen sich weiter holen, der Lehrerhund schaut Ronja nach', async ({
  page,
  seite,
}) => {
  void seite
  const level = rettungslevel('bach')
  // Beide Kissen sichtbar machen: eines liegt gleich am Start.
  const kissen = { id: 900, kind: 'kissen', x: 14 * 48, y: 9 * 48 } as const
  const mit: LevelDef = { ...level, entities: [...level.entities, kissen] }
  const spiele = (gefunden: number[]) =>
    page.evaluate(
      ([l, g]) => {
        window.__p.level = l
        window.__p.ereignisse.length = 0
        window.__p.spiel.play(l.id, { gefunden: g })
      },
      [mit, gefunden] as const,
    )
  const alphas: number[] = []
  for (const gefunden of [[0], [1]]) {
    await spiele(gefunden)
    await page.waitForFunction(() => (window.__ronja!.zustand()?.tick ?? 99) < 30)
    const alle = await nimmAuf(page, '^(objekte_0|hund_yuki_0).json$', 130)
    alphas.push(alle.find((b) => b.tick > 5)!.bilder.find((b) => b.frame.startsWith('kissen'))!.alpha)
    const hund = alle.flatMap((b) => nur(b, 'hund_yuki_0.json'))
    expect(new Set(hund.map((h) => h.flipX))).toEqual(new Set([true, false]))
    expect(await page.evaluate(() => window.__p.ereignisse)).toContain('kissen')
  }
  expect(alphas[0]).toBeLessThan(0.6)
  expect(alphas[1]).toBe(1)
})

test('«Nochmal!» bringt die Rettungsblase mit Ton und Hinweis, sie federt Ronja ohne Blende hinüber', async ({
  page,
  seite,
}) => {
  void seite
  const level = rettungslevel('bach')
  const v = fuehreVor(level, [])
  await starte(page, level, v.band, 4)
  await page.waitForFunction(() => window.__p.leer > 0)
  await page.evaluate(() => {
    window.__p.ereignisse.length = 0
    window.__ronja!.tempo(1)
    window.__p.spiel.continueRun()
  })
  expect(await page.evaluate(() => window.__p.ereignisse)).toEqual(['blase'])
  const text = await page.evaluate(() => window.__p.hinweise.blase!)
  expect(text).toBe('Die Rettungsblase hilft dir bis zum nächsten Menschen!')
  const alle = await nimmAuf(
    page,
    '^(rettungsblase|schreck|loch)$|Rettungsblase',
    v.tick('checkpoint', 2) + 5,
  )
  const mit = alle.filter((b) => b.blase)
  expect(mit.length).toBeGreaterThan(15)
  for (const b of mit.slice(5)) expect(nur(b, 'rettungsblase')).toHaveLength(1)
  expect(alle.some((b) => b.bilder.some((x) => x.text.includes('Rettungsblase')))).toBe(true)
  // Ab dem Neubeginn ist die Blende offen; die Rettung schliesst sie nicht und färbt nichts rot.
  const um = alle.filter((b) => b.tick >= v.tick('gerettet') - 2 && b.tick < v.tick('gerettet') + 40)
  expect(um.length).toBeGreaterThan(5)
  for (const b of um) expect([nur(b, 'schreck'), nur(b, 'loch')]).toEqual([[], []])
  const e = await page.evaluate(() => window.__p.ereignisse)
  expect(e).toContain('gerettet')
  expect(e).not.toContain('sturz')
  expect(nur(alle.at(-1)!, 'rettungsblase')).toEqual([])
})

interface Meldung {
  gemeldet: boolean
  /** Ronja in der Simulation und im Bild */
  x: number
  ronja: number | null
  funken: number[]
}

test('kommt die Rettungsblase mit einem Sturz, meldet sie sich erst, wenn Ronja am Checkpoint erscheint', async ({
  page,
  seite,
}) => {
  void seite
  const level = rettungslevel('bach')
  const v = fuehreVor(level, [])
  await starte(page, level, v.band, 2)
  await page.waitForFunction(() => window.__p.ereignisse.includes('checkpoint'))
  const bilder = await page.evaluate(
    () =>
      new Promise<Meldung[]>((fertig) => {
        // Im Spiel geht dem ein früheres «Nochmal!» voraus. Hier sind die ersten Patzer nur eingetragen,
        // damit gleich der nächste Sturz die Blase bringt.
        window.__ronja!.tempo(1)
        const eintragen = () => {
          const s = window.__ronja!.zustand()!
          if (s.status !== 'laeuft') return void requestAnimationFrame(eintragen)
          s.patzer = 2
          bild()
        }
        const liste: Meldung[] = []
        let danach = 0
        const bild = () => {
          const s = window.__ronja!.zustand()!
          const gemeldet = window.__p.ereignisse.includes('blase')
          const funken = window.__p.bilder().filter((b) => b.key === 'fx' && b.frame === '4')
          // `zustand` kennt den Checkpoint schon während des Sturzes; was man sieht, sagt nur das gezeichnete Bild.
          const ronja = window.__p.bilder().find((b) => /^ronja(Weste)?_/.test(b.key))
          liste.push({ gemeldet, x: s.player.x, ronja: ronja?.x ?? null, funken: funken.map((f) => f.x) })
          if (gemeldet && ++danach > 5) fertig(liste)
          else requestAnimationFrame(bild)
        }
        eintragen()
      }),
  )
  const e = await page.evaluate(() => window.__p.ereignisse)
  expect(await page.evaluate(() => window.__p.leer)).toBe(0)
  expect(e.filter((x) => x === 'blase')).toHaveLength(1)
  expect(e.indexOf('blase')).toBeGreaterThan(e.indexOf('sturz'))
  // Schon im ersten Bild mit der Meldung steht Ronja am Checkpoint, nicht mehr im Abgrund.
  const erschienen = bilder.find((b) => b.gemeldet)!
  expect(erschienen.ronja).not.toBeNull()
  expect(Math.abs(erschienen.ronja! - erschienen.x)).toBeLessThan(20)
  const nah = erschienen.funken.filter((x) => Math.abs(x - erschienen.x) < 120)
  expect(nah.length).toBeGreaterThan(5)
})
