// Ersatzspiel für die Menütests: erfüllt den Vertrag aus src/game/vertrag.ts, merkt sich die Aufrufe
// und meldet auf Zuruf Pause, Ziel oder leere Herzen.
import type { Page } from '@playwright/test'
import type { GameCallbacks, GameHandle, StartGame } from '../../src/game/vertrag'
import type { LevelDef, LevelId, RunResult } from '../../src/shared/types'
import { LEVEL_VORGABEN } from '../../src/sim/constants'

declare global {
  interface Window {
    __attrappe?: { cb: GameCallbacks; aufrufe: string[]; gefunden: number[][]; lade(anteil: number): void }
    /** Vor dem Start gesetzt: Das Level lädt erst fertig, wenn der Test `lade(1)` ruft. */
    __traege?: boolean
  }
}

export const LEVELS = Object.fromEntries(
  LEVEL_VORGABEN.map((v, id) => [
    id,
    { ...v, id, height: 11, tiles: [], start: { x: 0, y: 0 }, entities: [], hints: [] },
  ]),
) as unknown as Record<LevelId, LevelDef>

export async function mitAttrappe(page: Page): Promise<void> {
  await page.addInitScript((levels) => {
    const startGame: StartGame = (parent, cb, optionen): GameHandle => {
      const aufrufe = (window.__attrappe?.aufrufe ?? []) as string[]
      /** Je `play` die übergebenen Kissen */
      const gefunden = window.__attrappe?.gefunden ?? []
      const lade = (anteil: number) => optionen?.onLaden?.(anteil)
      window.__attrappe = { cb, aufrufe, gefunden, lade }
      const flaeche = document.createElement('div')
      flaeche.dataset.testid = 'attrappe'
      flaeche.style.cssText = 'position:absolute;inset:0;background:linear-gradient(#8fd6f5 70%,#74c25a 70%)'
      window.addEventListener('pointerdown', () => aufrufe.push('sprung'))
      // Wie das echte Spiel: Escape pausiert.
      window.addEventListener('keydown', (e) => e.key === 'Escape' && cb.onPause('knopf'))
      parent.append(flaeche)
      return {
        play: (id, optionen) => {
          aufrufe.push(`play ${id}`)
          gefunden.push([...(optionen?.gefunden ?? [])])
          if (!window.__traege) setTimeout(() => lade(1))
        },
        pause: () => aufrufe.push('pause'),
        resume: () => aufrufe.push('resume'),
        continueRun: () => aufrufe.push('continueRun'),
        destroy: () => {
          aufrufe.push('destroy')
          flaeche.remove()
        },
      }
    }
    window.__ronjaAnschluesse = {
      ladeSpiel: () => Promise.resolve(startGame),
      ladeLevels: () => Promise.resolve(levels),
    }
  }, LEVELS)
}

export const aufrufe = (page: Page) => page.evaluate(() => window.__attrappe?.aufrufe ?? [])

export const LAUF: RunResult = {
  level: 1,
  timeMs: 48_000,
  bones: 34,
  pillows: 3,
  kissen: [0, 1, 2],
  kos: 4,
  serie: 3,
  hearts: 3,
  noHit: true,
  helped: false,
}
export const beruehreZiel = (page: Page, r: Partial<RunResult>) =>
  page.evaluate((lauf) => window.__attrappe!.cb.onZiel(lauf), { ...LAUF, ...r })
export const beende = (page: Page, r: Partial<RunResult>) =>
  page.evaluate((lauf) => window.__attrappe!.cb.onFinish(lauf), { ...LAUF, ...r })
