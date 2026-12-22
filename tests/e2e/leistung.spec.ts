// Rechenzeit und Speicher in den echten Levels, mit vierfach gebremstem Prozessor. Nur Chromium kann das.
import { expect, test } from '@playwright/test'
import { LEVELS } from '../../src/levels/index'
import { spieleBand } from '../../src/sim/bot'
import type { LevelId } from '../../src/shared/types'
import { bandFuer } from './baender'
import { erwartet, spieleImBrowser, standVor, tippeInsLevel } from './menueweg'

const BILDER = 480

declare global {
  interface Window {
    __dauer: number[]
  }
}

/** Tick, ab dem während BILDER Ticks am meisten Dinge im Bild sind. */
function dichtesteStelle(id: LevelId): number {
  const imBild: number[] = []
  spieleBand(LEVELS[id], bandFuer(id), undefined, (s) => {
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

// Die Marke hält tools/e2e.mjs von den gleichzeitigen Läufen fern.
test.describe('auf einem langsamen Handy', { tag: '@leistung' }, () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Bremse nur in Chromium')

  for (const id of [3, 5] as const)
    test(`Level ${id}: unter 8 ms je Bild an der dichtesten Stelle`, async ({ page }) => {
      test.setTimeout(180_000)
      // Zählt alles, was je Bild gerechnet wird: Simulation, Szene und Phasers Zeichnen.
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
      await tippeInsLevel(page, id, standVor(id, {}))
      await spieleImBrowser(page, id, 8)
      const ab = dichtesteStelle(id)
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
      console.log(
        `Level ${id} ab Tick ${ab}: Median ${z[z.length >> 1]!.toFixed(1)} ms, 95 % ${p95.toFixed(1)} ms`,
      )
      expect(p95).toBeLessThan(8)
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
