// Der Weg durch die echten Menüs bis in ein Level, für Prüfungen am ganzen Spiel.
import { expect, type Page } from '@playwright/test'
import { spieleBand } from '../../src/sim/bot'
import { toResult } from '../../src/sim/sim'
import { LEVELS } from '../../src/levels/index'
import { computeScore } from '../../src/shared/score'
import type { LevelId, RunResult, SimState } from '../../src/shared/types'
import { bandFuer } from './baender'

declare global {
  interface Window {
    /** Tastenwechsel, die `tippeBand` zu spät gab */
    __verpasst: number[]
  }
}

/** Was die Simulation in Node zum Band des Levels sagt. */
export function erwartet(id: LevelId): { ende: SimState; lauf: RunResult; punkte: number } {
  let ende!: SimState
  spieleBand(LEVELS[id], bandFuer(id), undefined, (s) => {
    if (!ende || ende.status !== 'ziel') ende = s
  })
  const lauf = toResult(ende, LEVELS[id])
  return { ende, lauf, punkte: computeScore(lauf, LEVELS[id]) }
}

/** Spielstand: Alles bis vor Level `id` ist geschafft, mit diesen Bestwerten. */
export function standVor(id: LevelId, best: Partial<Record<LevelId, number>>) {
  const vorher = Array.from({ length: id }, (_, i) => i)
  return {
    version: 1,
    aktiv: 0,
    musik: false,
    geraeusche: false,
    storySeen: true,
    profile: [
      {
        nick: 'Bot',
        wertung: 2,
        // Ohne Kapitelbilder: Der Weg führt direkt ins Level.
        kapitel: [1, 2, 3, 4, 5],
        unlocked: id,
        stars: Object.fromEntries(vorher.map((i) => [i, [true, true, true]])),
        best: Object.fromEntries(vorher.slice(1).map((i) => [i, { score: best[i as LevelId], at: i }])),
      },
    ],
  }
}

/** Sammelt Fehler und Platzhalter-Warnungen aus der Konsole. */
export function lausche(page: Page): string[] {
  const meldungen: string[] = []
  page.on('pageerror', (e) => meldungen.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Platzhalter')) meldungen.push(m.text())
  })
  return meldungen
}

/** Titelbild → Levelauswahl → Level, alles per Tipp. */
export async function tippeInsLevel(page: Page, id: LevelId, stand: unknown): Promise<void> {
  await page.addInitScript((s) => {
    if (!localStorage.getItem('ronja')) localStorage.setItem('ronja', JSON.stringify(s))
  }, stand)
  await page.goto('?test')
  await page.getByRole('button', { name: 'Spielen', exact: true }).tap()
  const ort = page.locator(`.schirm:not(.geht) [data-level="${id}"]`)
  await expect(ort).toBeVisible()
  await ort.tap()
  await page.waitForFunction(() => (window.__ronja?.zustand()?.tick ?? 0) > 5, null, { timeout: 40_000 })
}

/**
 * Spielt das Band mit Tipps über die normale Eingabe, sobald ein Level läuft; vor `tippeInsLevel` aufrufen.
 * Vor jedem Tastenwechsel bremst das Tempo so weit, dass je Bild höchstens ein Tick läuft: Dann trifft jeder
 * Tipp genau seinen Tick, auch auf einem ausgelasteten Rechner.
 */
export async function tippeBand(page: Page, id: LevelId): Promise<void> {
  const band = bandFuer(id)
  const wechsel = band.flatMap((an, i) => (an !== (band[i - 1] ?? false) ? [i] : []))
  await page.addInitScript((ticks) => {
    window.__verpasst = []
    let n = 0
    const bild = () => {
      requestAnimationFrame(bild)
      const s = window.__ronja?.zustand()
      if (!s) return
      const fehlt = (ticks[n] ?? Infinity) - s.tick
      window.__ronja!.tempo(fehlt > 24 ? 4 : fehlt > 6 ? 1 : 0.2)
      if (fehlt > 0) return
      if (fehlt < 0) window.__verpasst.push(ticks[n]!)
      const art = n % 2 === 0 ? 'pointerdown' : 'pointerup'
      const [clientX, clientY] = [innerWidth / 2, innerHeight / 2]
      document
        .elementFromPoint(clientX, clientY)!
        .dispatchEvent(new PointerEvent(art, { pointerId: 9, clientX, clientY, bubbles: true }))
      n++
    }
    requestAnimationFrame(bild)
  }, wechsel)
}

/** Startet das Band und wartet, bis das alte Level weg und das neue da ist. */
export async function spieleImBrowser(page: Page, id: LevelId, tempo: number): Promise<void> {
  await page.evaluate(
    async ([nr, band, t]) => {
      const api = window.__ronja!
      const bild = () => new Promise((ok) => requestAnimationFrame(ok))
      api.tempo(t)
      api.spieleBand(nr, band)
      while (api.zustand()) await bild()
      while (!api.zustand()) await bild()
    },
    [id, bandFuer(id), tempo] as const,
  )
}
