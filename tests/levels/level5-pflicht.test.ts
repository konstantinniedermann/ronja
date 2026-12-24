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

interface Stelle {
  spalte: number
  /** So viele Ticks lang gelingt hier ein einzelner Sprung ohne Pirouette. */
  fenster: number
  /** Nur eine Stufe: Wer nicht tippt, bleibt stehen und verliert nichts. */
  stufe: boolean
  /** Zeit im Lauf, wenn sie ohne Tipp hier ankommt, in Sekunden */
  zeit: number
}
interface Gang {
  stellen: Stelle[]
  ende: SimState
  start: SimState
}
const gaenge = new Map<number, Gang>()
/** Läuft ohne Tipp bis zur nächsten Gefahr, nimmt dort die Mitte des grössten Fensters und so weiter. */
function gehe(i: number): Gang {
  const fertig = gaenge.get(i)
  if (fertig) return fertig
  const start = i < 0 ? createSim(pflicht) : amCheckpoint(pflicht, menschen[i]!.id)
  let s = start
  const stellen: Stelle[] = []
  for (let n = 0; n < 60; n++) {
    const pfad = [s]
    for (;;) {
      s = step(s, pflicht, { down: false, pressed: false })
      if (schadenIn(s) || s.status !== 'laeuft' || (s.player.onGround && s.player.vx === 0)) break
      pfad.push(s)
    }
    if (s.status === 'schmust' || s.status === 'ziel') break
    const schaden = schadenIn(s)
    const gefahr = schaden?.x ?? s.player.x
    const zeit = (s.timeMs - start.timeMs) / 1000
    let bester: SimState[] = []
    for (const halten of [1, 6, 12, 25]) {
      let lauf: SimState[] = []
      for (const vor of pfad.slice(-150)) {
        const danach = vor.player.onGround || vor.coyote > 0 ? einTipp(vor, halten) : null
        lauf = danach && danach.player.x > gefahr + 1 ? [...lauf, danach] : []
        if (lauf.length > bester.length) bester = lauf
      }
    }
    stellen.push({ spalte: gefahr / TILE, fenster: bester.length, stufe: !schaden, zeit })
    if (bester.length === 0) break
    s = bester[Math.floor(bester.length / 2)]!
  }
  const gang = { stellen, ende: s, start }
  gaenge.set(i, gang)
  return gang
}

it.each([-1, ...menschen.keys()])(
  'lässt ab Mensch %i (ab 0, -1 ist der Start) an jeder Gefahr mindestens 8 Ticks für einen Sprung ohne Pirouette',
  (i) => {
    const { stellen, ende } = gehe(i)
    expect(stellen.filter((f) => f.fenster < 8)).toEqual([])
    expect(['schmust', 'ziel']).toContain(ende.status)
  },
)

it('hat am Schluss mindestens so viele Gefahren je 10 Sekunden wie jede andere Strecke', () => {
  const dichten = [-1, ...menschen.keys()].map((i) => {
    const { stellen, ende, start } = gehe(i)
    const gefahren = stellen.filter((f) => !f.stufe)
    let ab = 0
    if (i === menschen.length - 1) {
      // Unter dem Gipfelflug ist der Boden frei. Gezählt wird ab 30 Ticks vor der ersten Lücke, so spät darf man landen.
      ab = gefahren[0]!.zeit - 0.5
    }
    return (gefahren.length / ((ende.timeMs - start.timeMs) / 1000 - ab)) * 10
  })
  const text = dichten.map((d) => d.toFixed(1)).join(' ')
  expect(Math.max(...dichten.slice(0, -1)), text).toBeLessThan(dichten.at(-1)!)
})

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
