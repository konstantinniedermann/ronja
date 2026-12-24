// Der Pflichtweg der Berge: wie genau man tippen muss und wie lange es bis zum nächsten Menschen dauert.
import { expect, it } from 'vitest'
import { level5 } from '../../src/levels/level5'
import type { LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint, loese, spieleBand } from '../../src/sim/bot'
import { TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'

const LANGE = 400_000
const menschen = level5.entities.filter((e) => e.kind === 'checkpoint')
const pflicht: LevelDef = { ...level5, kann: [] }

/** Der erste Schaden in diesem Tick */
const schadenIn = (s: SimState) => s.events.find((e) => e.type === 'treffer' || e.type === 'sturz')

/** Ein einziger Tipp, `halten` Ticks lang, bis zur Landung. Null bei Schaden. */
function einTipp(s: SimState, halten: number): SimState | null {
  for (let k = 0; k < 400; k++) {
    s = step(s, pflicht, { down: k < halten, pressed: k === 0 })
    if (schadenIn(s)) return null
    if (k > 0 && (s.player.onGround || s.status !== 'laeuft')) return s
  }
  return null
}

it.each([-1, ...menschen.keys()])(
  'lässt ab Mensch %i (ab 0, -1 ist der Start) an jeder Gefahr mindestens 8 Ticks für einen Sprung ohne Pirouette',
  (i) => {
    let s = i < 0 ? createSim(pflicht) : amCheckpoint(pflicht, menschen[i]!.id)
    const eng: string[] = []
    for (let n = 0; n < 60; n++) {
      const pfad = [s]
      for (;;) {
        s = step(s, pflicht, { down: false, pressed: false })
        if (schadenIn(s) || s.status !== 'laeuft' || (s.player.onGround && s.player.vx === 0)) break
        pfad.push(s)
      }
      if (s.status === 'schmust' || s.status === 'ziel') break
      const gefahr = schadenIn(s)?.x ?? s.player.x
      let bester: SimState[] = []
      for (const halten of [1, 6, 12, 25]) {
        let lauf: SimState[] = []
        for (const vor of pfad.slice(-150)) {
          const danach = vor.player.onGround || vor.coyote > 0 ? einTipp(vor, halten) : null
          lauf = danach && danach.player.x > gefahr + 1 ? [...lauf, danach] : []
          if (lauf.length > bester.length) bester = lauf
        }
      }
      if (bester.length < 8) eng.push(`Spalte ${(gefahr / TILE).toFixed(1)}: ${bester.length}`)
      if (bester.length === 0) break
      s = bester[Math.floor(bester.length / 2)]!
    }
    expect(eng).toEqual([])
    expect(['schmust', 'ziel']).toContain(s.status)
  },
)

/** Der Bot verschiebt jeden Tipp um ±4 Ticks: Kein Fenster auf seinem Weg ist enger als 8 Ticks. */
it.each([-1, ...menschen.keys()])(
  'führt ab Mensch %i (ab 0, -1 ist der Start) mit ±4 Ticks je Tipp in höchstens 18 Sekunden zum nächsten',
  (i) => {
    const bis = menschen[i + 1]
    const strecke: LevelDef = bis
      ? { ...pflicht, entities: level5.entities.map((e) => (e.id === bis.id ? { ...e, kind: 'ziel' } : e)) }
      : pflicht
    const loesung = loese(strecke, {
      noHit: true,
      slack: 4,
      ...(i >= 0 && { fromCheckpoint: menschen[i]!.id }),
    })
    expect(loesung).not.toBeNull()
    const start = i < 0 ? createSim(strecke) : amCheckpoint(strecke, menschen[i]!.id)
    const ende = spieleBand(strecke, loesung!.band, start)
    expect([ende.status, ende.noHit]).toEqual(['ziel', true])
    expect((ende.timeMs - start.timeMs) / 1000).toBeLessThanOrEqual(18)
  },
  LANGE,
)
