// Ein Kind, das nur kurz antippt, kommt durch Tutorial und Level 1.
import { expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint } from '../../src/sim/bot'
import { TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'

const MIN_FENSTER = 10
const verloren = (s: SimState) => s.events.some((e) => e.type === 'sturz' || e.type === 'treffer')
const amWall = (s: SimState) => s.status === 'laeuft' && s.player.onGround && s.player.vx === 0

/** Tippt jetzt, hält `halten` Ticks und wartet bis zur Landung. Null bei Herzverlust. */
function tippe(s: SimState, level: LevelDef, halten: number): SimState | null {
  for (let k = 0; k < 400; k++) {
    s = step(s, level, { down: k < halten, pressed: k === 0 })
    if (verloren(s)) return null
    if (k > 0 && (s.player.onGround || s.status !== 'laeuft')) return s
  }
  return null
}

interface Stelle {
  spalte: number
  fenster: number
}

/** Läuft das Level ab und misst an jeder Gefahr, wie viele Ticks lang ein kurzer Tipp sie meistert. */
function messe(level: LevelDef, start: SimState, halten: number): Stelle[] {
  const stellen: Stelle[] = []
  let s = start
  for (let n = 0; n < 200; n++) {
    const pfad = [s]
    for (;;) {
      s = step(s, level, { down: false, pressed: false })
      if (s.status === 'ziel') return stellen
      if (verloren(s) || s.status === 'wartet' || amWall(s)) break
      pfad.push(s)
    }
    if (!verloren(s)) {
      // Wand und Wartepunkt sind gefahrlos: Dort darf man beliebig oft probieren, an der Wand auch länger halten.
      const weiter = tippe(s, level, s.status === 'wartet' ? halten : 20)
      if (!weiter) return [...stellen, { spalte: s.player.x / TILE, fenster: 0 }]
      s = weiter
      continue
    }
    const gefahr = s.events.find((e) => e.type === 'sturz' || e.type === 'treffer')!.x
    let lauf: SimState[] = []
    let bester: SimState[] = []
    for (const vor of pfad.slice(-150)) {
      const kann = vor.status === 'laeuft' && (vor.player.onGround || vor.coyote > 0)
      const danach = kann ? tippe(vor, level, halten) : null
      if (danach && (danach.player.x > gefahr || danach.status !== 'laeuft')) lauf.push(danach)
      else lauf = []
      if (lauf.length > bester.length) bester = [...lauf]
    }
    stellen.push({ spalte: gefahr / TILE, fenster: bester.length })
    if (bester.length === 0) return stellen
    s = bester[Math.floor(bester.length / 2)]!
  }
  throw new Error('Kommt nicht ins Ziel')
}

const faelle = ([0, 1] as const).flatMap((id) => {
  const level = LEVELS[id]
  const menschen = level.entities.filter((e) => e.kind === 'checkpoint')
  const starts: [string, SimState][] = [
    ['Start', createSim(level)],
    ...menschen.map((c, i): [string, SimState] => [`Checkpoint ${i + 1}`, amCheckpoint(level, c.id)]),
  ]
  return starts.flatMap(([ab, s]) => [1, 3, 6].map((halten) => ({ id, ab, halten, s })))
})

it.each(faelle)('Level $id ab $ab: kurze Tipps von $halten Ticks genügen überall', ({ id, halten, s }) => {
  const stellen = messe(LEVELS[id], s, halten)
  expect(stellen.length).toBeGreaterThan(0)
  expect(stellen.filter((f) => f.fenster < MIN_FENSTER)).toEqual([])
})
