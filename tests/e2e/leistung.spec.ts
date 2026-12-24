// Rechenzeit und Speicher in den echten Levels, mit vierfach gebremstem Prozessor. Nur Chromium kann das.
import { expect, test, type Page } from '@playwright/test'
import { LEVELS } from '../../src/levels/index'
import { spieleBand } from '../../src/sim/bot'
import type { LevelDef } from '../../src/shared/types'
import { ALLES, ausbaulevel, fuehreVor } from '../fixtures/ausbau'
import { bandFuer } from './baender'
import { erwartet, spieleImBrowser, standVor, tippeInsLevel } from './menueweg'

const BILDER = 480

declare global {
  interface Window {
    __dauer: number[]
  }
}

/** Tick, ab dem während BILDER Ticks am meisten Dinge im Bild sind. */
function dichtesteStelle(level: LevelDef, band: boolean[]): number {
  const imBild: number[] = []
  spieleBand(level, band, undefined, (s) => {
    imBild.push(s.entities.filter((e) => e.alive && Math.abs(e.x - s.player.x - 300) < 600).length)
  })
  let summe = imBild.slice(0, BILDER).reduce((a, b) => a + b, 0)
  let [beste, tick] = [summe, 0]
  for (let i = BILDER; i < imBild.length - 30; i++) {
    summe += imBild[i]! - imBild[i - BILDER]!
    if (summe > beste) [beste, tick] = [summe, i - BILDER]
  }
  return tick
}

/** Zählt alles, was je Bild gerechnet wird: Simulation, Szene und Phasers Zeichnen. */
async function zaehleRechenzeit(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__dauer = []
    const echt = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (tun) =>
      echt((t) => {
        const start = performance.now()
        tun(t)
        window.__dauer.push(performance.now() - start)
      })
  })
}

/** Bremst ab Tick `ab` den Prozessor und verlangt die Grenze aus der Spezifikation. */
async function messe(page: Page, name: string, ab: number): Promise<void> {
  await page.waitForFunction((t) => window.__ronja!.zustand()!.tick >= t, ab)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.evaluate(() => {
    window.__ronja!.tempo(1)
    window.__dauer = []
  })
  await page.waitForFunction((n) => window.__dauer.length >= n, BILDER, { timeout: 60_000, polling: 500 })
  const z = (await page.evaluate((n) => window.__dauer.slice(0, n), BILDER)).sort((a, b) => a - b)
  const p95 = z[Math.floor(z.length * 0.95)]!
  console.log(`${name} ab Tick ${ab}: Median ${z[z.length >> 1]!.toFixed(1)} ms, 95 % ${p95.toFixed(1)} ms`)
  expect(p95).toBeLessThan(8)
}

// Die Marke hält tools/e2e.mjs von den gleichzeitigen Läufen fern.
test.describe('auf einem langsamen Handy', { tag: '@leistung' }, () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Bremse nur in Chromium')

  for (const id of [3, 5] as const)
    test(`Level ${id}: unter 8 ms je Bild an der dichtesten Stelle`, async ({ page }) => {
      test.setTimeout(180_000)
      await zaehleRechenzeit(page)
      await tippeInsLevel(page, id, standVor(id, {}))
      await spieleImBrowser(page, id, 8)
      await messe(page, `Level ${id}`, dichtesteStelle(LEVELS[id], bandFuer(id)))
    })

  // Alle neuen Elemente auf einmal: Aufwind, Strömung, Schneeball, Segeln.
  for (const welt of ['bach', 'berge'] as const)
    test(`Testlevel des Ausbaus (${welt}): unter 8 ms je Bild an der dichtesten Stelle`, async ({ page }) => {
      test.setTimeout(180_000)
      await zaehleRechenzeit(page)
      await tippeInsLevel(page, 5, standVor(5, {}))
      const level = ausbaulevel(welt)
      const { band } = fuehreVor(level, ALLES)
      await page.evaluate(
        ([l, b]) => {
          window.__ronja!.tempo(8)
          window.__ronja!.spieleBand(l, b)
        },
        [level, band] as const,
      )
      await page.waitForFunction(
        (n) => window.__ronja!.zustand()?.entities.length === n,
        level.entities.length,
      )
      await messe(page, `Ausbau ${welt}`, dichtesteStelle(level, band))
    })

  test('der Speicher wächst über ein ganzes Level nicht', async ({ page }) => {
    test.setTimeout(180_000)
    const id = 5
    const letzter = erwartet(id).ende.tick
    await tippeInsLevel(page, id, standVor(id, {}))
    const cdp = await page.context().newCDPSession(page)
    const belegt = async (tick: number) => {
      await page.waitForFunction((t) => window.__ronja!.zustand()!.tick >= t, tick, { timeout: 90_000 })
      await cdp.send('HeapProfiler.collectGarbage')
      return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6
    }
    await spieleImBrowser(page, id, 6)
    const anfang = await belegt(letzter * 0.15)
    const schluss = await belegt(letzter * 0.92)
    // Zweiter Durchgang: Auch ein Neustart lässt nichts liegen.
    await spieleImBrowser(page, id, 6)
    const wieder = await belegt(letzter * 0.92)
    console.log(`Speicher: ${anfang.toFixed(1)} → ${schluss.toFixed(1)} → ${wieder.toFixed(1)} MB`)
    expect(schluss - anfang).toBeLessThan(2)
    expect(wieder - schluss).toBeLessThan(2)
  })
})
