// Der Pflichtweg des Dorfs: dicht genug für seinen Platz im Spiel, aber jede Aufgabe lässt Zeit.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { EntityKind, LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint } from '../../src/sim/bot'
import { TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'
import { LANGE, checkpoints, flaechen } from './level4-hilfen'

const level = LEVELS[4]
const pflicht: LevelDef = { ...level, kann: [] }

const HINDERNIS: ReadonlySet<EntityKind> = new Set<EntityKind>([
  'waschmaschine',
  'tumbler',
  'geschirrspueler',
  'backofen',
  'sofa',
  'schneeball',
  'plattform',
])
/** Spalten aller Aufgaben im Pflichtweg: Lücken, Stufen hinauf, Geräte, Sofas und Plattformen. */
function aufgaben(l: LevelDef): number[] {
  const orte = l.entities.filter((e) => HINDERNIS.has(e.kind)).map((e) => e.x / TILE)
  for (let c = 1; c < l.width; c++) {
    const vorher = flaechen(c - 1, l).at(-1)
    const jetzt = flaechen(c, l).at(-1)
    if (vorher !== undefined && (jetzt === undefined || jetzt < vorher)) orte.push(c)
  }
  return orte.sort((a, b) => a - b)
}
const sekunden = (l: LevelDef, spalten: number) => (spalten * TILE) / l.speed

describe('Dorf: Spannung', () => {
  const proMinute = (l: LevelDef) => (aufgaben(l).length / sekunden(l, l.width)) * 60

  it('hat etwa so viele Aufgaben pro Minute wie der Bach, bei höherem Tempo', () => {
    expect(proMinute(level)).toBeGreaterThanOrEqual(0.95 * proMinute(LEVELS[3]))
  })

  it('hat keine Pause über 7 Sekunden', () => {
    const orte = aufgaben(level)
    const lang = orte
      .slice(1)
      .map((c, i) => [orte[i]!, c, sekunden(level, c - orte[i]!)] as const)
      .filter(([, , s]) => s > 7)
    expect(lang).toEqual([])
  })
})

const schaden = (s: SimState) => s.events.find((e) => e.type === 'treffer' || e.type === 'sturz')

/** Ein Tipp, `halten` Ticks lang, bis zur Landung. Null bei Schaden. */
function einTipp(vor: SimState, halten: number): SimState | null {
  let s = vor
  for (let i = 0; i < 400; i++) {
    s = step(s, pflicht, { down: i < halten, pressed: i === 0 })
    if (schaden(s)) return null
    if (i > 0 && (s.player.onGround || s.status !== 'laeuft')) return s
  }
  return null
}

it.each([-1, ...checkpoints.keys()])(
  'ab Mensch %i (ab 0, -1 ist der Start) lässt jede Aufgabe mindestens 8 Ticks für einen einfachen Sprung',
  (i) => {
    let s = i < 0 ? createSim(pflicht) : amCheckpoint(pflicht, checkpoints[i]!.id)
    const eng: string[] = []
    for (let n = 0; n < 60 && s.status === 'laeuft'; n++) {
      // Ohne Tipp weiter bis zum Schaden oder bis sie an einer Stufe steht.
      const pfad = [s]
      let stufe: boolean
      for (;;) {
        s = step(s, pflicht, { down: false, pressed: false })
        stufe = s.player.onGround && s.player.vx === 0
        if (schaden(s) || s.status !== 'laeuft' || stufe) break
        pfad.push(s)
      }
      if (s.status === 'schmust' || s.status === 'ziel') break
      const ort = schaden(s)?.x ?? s.player.x
      // Vor einer Stufe wartet Ronja, bis jemand tippt: Dort drängt nichts.
      if (stufe) pfad.push(...Array.from({ length: 10 }, () => s))
      let bester: SimState[] = []
      for (const halten of [1, 6, 12, 25]) {
        let reihe: SimState[] = []
        for (const vor of pfad.slice(-150)) {
          const danach = vor.player.onGround || vor.coyote > 0 ? einTipp(vor, halten) : null
          reihe = danach && danach.player.x > ort + 1 ? [...reihe, danach] : []
          if (reihe.length > bester.length) bester = reihe
        }
      }
      if (bester.length < 8) eng.push(`Spalte ${(ort / TILE).toFixed(1)}: ${bester.length}`)
      if (bester.length === 0) break
      s = bester[Math.floor(bester.length / 2)]!
    }
    expect(eng).toEqual([])
    expect(['schmust', 'ziel']).toContain(s.status)
  },
  LANGE,
)
