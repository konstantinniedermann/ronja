// Was nur die Berge haben: zwei Verfolgungen, Aufwind an der Felswand und Schächte für den Wandsprung.
import { describe, expect, it } from 'vitest'
import { level5 } from '../../src/levels/level5'
import type { EntityDef, EntityKind, LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint, loese, spieleBand } from '../../src/sim/bot'
import { HZ, ROWS, SCHNEEBALL_ABSTAND, SCHNEEBALL_WEG, TILE } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import { createSim, step } from '../../src/sim/sim'

const LANGE = 400_000
const alle = (art: EntityKind) => level5.entities.filter((e) => e.kind === art)
const menschen = alle('checkpoint')
const pflicht: LevelDef = { ...level5, kann: [] }

const kissen = alle('kissen')
type Kann = LevelDef['kann']

/** Nur was in der Nähe steht: So rechnen Tausende Versuche schnell. */
const ausschnitt = (von: number, bis: number, kann: Kann): LevelDef => ({
  ...level5,
  kann,
  entities: level5.entities.filter((e) => e.x > (von - 20) * TILE && e.x < (bis + 20) * TILE),
})
/** Der begehbare Boden ganz unten in einer Spalte, null über einem Abgrund. */
const unten = (c: number): number | null => {
  if (!fest(kachel(level5, ROWS - 1, c))) return null
  let r = ROWS - 1
  while (fest(kachel(level5, r - 1, c))) r--
  return r
}
const ab = (level: LevelDef, x: number, y: number): SimState => {
  const s = createSim(level)
  return { ...s, player: { ...s.player, x, y } }
}
const geholt = (s: SimState, k: EntityDef) => !s.entities.some((e) => e.id === k.id && e.alive)

/** Springt vom Pflichtweg ab, tippt `spaeter` Ticks danach nochmals und hält dann `halten` Ticks. */
function vomBoden(level: LevelDef, x: number, spaeter: number, halten: number, k: EntityDef): boolean {
  let s = ab(level, x, unten(Math.floor(x / TILE))! * TILE)
  for (let i = 0; i < 400 && s.noHit && s.player.x < k.x + 2 * TILE; i++) {
    const down = i < spaeter - 1 || (i >= spaeter && i < spaeter + halten)
    s = step(s, level, { down, pressed: i === 0 || i === spaeter })
    if (geholt(s, k)) return true
    if (i > spaeter && s.player.onGround) return false
  }
  return false
}

/** Ein Weg nach oben: jeder Zustand bis kurz nach dem Kissen, und ob er es geholt hat. */
interface Weg {
  zustaende: SimState[]
  geholt: boolean
}
/**
 * Springt bei x0 in den Kamin und tippt an jeder Wand nach `warten` Ticks. Oben springt sie bei `kante` ab, dreht
 * sich `spaeter` Ticks danach und hält.
 */
function kamin(
  level: LevelDef,
  k: EntityDef,
  x0: number,
  warten: number,
  kante = Infinity,
  spaeter = -9,
): Weg {
  let s = ab(level, x0, 9 * TILE)
  const zustaende = [s]
  let anWand = 0
  let seit = -1
  for (let i = 0; i < 700 && s.noHit && s.player.x < k.x + 3 * TILE; i++) {
    let pressed = i === 0
    anWand = s.wand ? anWand + 1 : 0
    if (anWand > warten) {
      pressed = true
      anWand = 0
    }
    if (seit >= 0) seit++
    else if (s.player.onGround && s.player.y <= 2 * TILE && s.player.x >= kante) {
      seit = 0
      pressed = true
    }
    if (seit > 0 && seit === spaeter) pressed = true
    s = step(s, level, { down: seit !== spaeter - 1, pressed })
    zustaende.push(s)
  }
  return { zustaende, geholt: geholt(s, k) }
}

/** Springt so viele Kacheln vor dem Aufwind ab, dreht `spaeter` Ticks danach und hält, bis sie aufsetzt. */
function felswand(kann: Kann, kacheln: number, spaeter: number): SimState[] {
  const x = alle('wind')[0]!.x / TILE
  const level = ausschnitt(x - 10, x + 30, kann)
  let s = ab(level, (x - kacheln) * TILE, 9 * TILE)
  const zustaende = [s]
  for (let i = 0; i < 400; i++) {
    s = step(s, level, { down: i !== spaeter - 1, pressed: i === 0 || i === spaeter })
    zustaende.push(s)
    if (s.player.onGround) return zustaende
  }
  throw new Error('Ronja landet nicht')
}

/** Die linke Wand des Kamins: oberste feste Kachel in Zeile 1, höher reicht keine andere Wand. */
const kamine = Array.from({ length: level5.width }, (_, c) => c).filter((c) => fest(kachel(level5, 1, c)))
/** Rechte Kante des Grats hinter dem zweiten Kamin */
const grat = (kamine[1]! + 8) * TILE

describe('Level 5, hohe Wege', () => {
  it('trägt auf die Felswand, wer 4 bis 9 Kacheln vor dem Aufwind springt und segelt, sonst niemanden', () => {
    for (let kacheln = 4; kacheln <= 9; kacheln += 0.25)
      for (let spaeter = 6; spaeter <= 24; spaeter += 3) {
        const wie = `${kacheln} Kacheln, Pirouette nach ${spaeter} Ticks`
        const zeile = (kann: Kann) => felswand(kann, kacheln, spaeter).at(-1)!.player.y / TILE
        expect(zeile(['segeln', 'wandsprung']), wie).toBe(3)
        expect(zeile([]), `${wie}, ohne Segeln`).toBe(9)
        expect(zeile(['wandsprung']), `${wie}, ohne Segeln`).toBe(9)
      }
  })

  it.each([1, 2])(
    'Kissen %i (ab 0) holt niemand vom Pflichtweg aus, egal wann er abspringt, nochmals tippt und wie lange er hält',
    (nummer) => {
      const k = kissen[nummer]!
      const mitte = Math.floor(k.x / TILE)
      const wege: string[] = []
      for (const kann of [['segeln'], ['segeln', 'wandsprung']] as const) {
        const level = ausschnitt(mitte - 28, mitte, kann)
        for (let x = (mitte - 28) * TILE; x < k.x + TILE; x += 12) {
          if (unten(Math.floor(x / TILE)) === null) continue
          for (let spaeter = 1; spaeter <= 45; spaeter += spaeter < 12 ? 1 : 3)
            for (const halten of [15, 40, 400])
              if (vomBoden(level, x, spaeter, halten, k))
                wege.push(`${kann.join('+')}: Spalte ${x / TILE}, nach ${spaeter}, hält ${halten}`)
        }
      }
      expect(wege).toEqual([])
    },
    LANGE,
  )

  it('führt durch den Eiskamin zum zweiten Kissen, mit reichlich Spielraum und nur mit Wandsprung', () => {
    const k = kissen[1]!
    const c = kamine[0]!
    for (const warten of [2, 8, 14])
      for (const [kann, mindestens, hoechstens] of [
        [['wandsprung'], 16, 99],
        [['segeln'], 0, 0],
        [[], 0, 0],
      ] as const) {
        const level = ausschnitt(c, c + 20, kann)
        let n = 0
        for (let x = (c - 3) * TILE; x < (c + 4) * TILE; x += 6) if (kamin(level, k, x, warten).geholt) n++
        expect(n, `${kann.join()} ${warten}`).toBeGreaterThanOrEqual(mindestens)
        expect(n, `${kann.join()} ${warten}`).toBeLessThanOrEqual(hoechstens)
      }
  })

  it('führt am Gipfelgrat durch den Kamin und segelnd über den Föhn zum dritten Kissen, sonst nicht', () => {
    const k = kissen[2]!
    const c = kamine[1]!
    const zaehle = (kann: Kann) => {
      const level = ausschnitt(c, c + 24, kann)
      let n = 0
      for (let vor = 0; vor <= 1.5; vor += 0.125)
        for (let spaeter = 6; spaeter <= 36; spaeter += 3)
          if (kamin(level, k, (c + 1) * TILE, 8, grat - vor * TILE, spaeter).geholt) n++
      return n
    }
    // 13 Absprungorte × 11 Zeitpunkte für die Pirouette
    expect(zaehle(['segeln', 'wandsprung'])).toBeGreaterThan(70)
    expect(zaehle(['wandsprung'])).toBe(0)
    expect(zaehle(['segeln'])).toBe(0)
  })

  /** Bricht einen Weg nach jedem Tick ab: loslassen, weiter halten oder noch einmal tippen. */
  const pruefeAbbruch = (level: LevelDef, zustaende: SimState[]): string[] => {
    const schaden = new Set<string>()
    for (const [i, start] of zustaende.entries()) {
      if (start.player.y > 7 * TILE || i % 2) continue
      for (const danach of ['los', 'haelt', 'tippt'] as const) {
        let s = start
        let gelandet = -1
        let landeort = 0
        for (let t = 0; t < 500 && s.status === 'laeuft'; t++) {
          s = step(s, level, {
            down: danach === 'haelt' || (danach === 'tippt' && t === 8),
            pressed: danach === 'tippt' && t === 8,
          })
          if (!s.noHit) {
            const wo = s.events.find((e) => e.type === 'treffer' || e.type === 'sturz')!
            schaden.add(
              `${danach} ab ${(start.player.x / TILE).toFixed(1)}/${(start.player.y / TILE).toFixed(1)}, unten bei ${landeort.toFixed(1)}: ${wo.type} in Spalte ${Math.floor(wo.x / TILE)}`,
            )
            break
          }
          if (gelandet < 0 && s.player.onGround && s.player.y >= 8 * TILE) {
            gelandet = t
            landeort = s.player.x / TILE
          }
          if (gelandet >= 0 && t - gelandet >= 60) break
        }
      }
    }
    return [...schaden]
  }
  it('lässt jeden sicher landen, der einen hohen Weg verfehlt, und eine Sekunde danach geschieht nichts', () => {
    const alleKann: Kann = ['segeln', 'wandsprung']
    const x = alle('wind')[0]!.x / TILE
    const wand = ausschnitt(x - 10, x + 40, alleKann)
    for (const spaeter of [6, 15, 24]) {
      const weg = felswand(alleKann, 6, spaeter)
      // Oben läuft sie ohne Tippen bis zum Ende des Wegs.
      for (let i = 0; i < 90; i++) weg.push(step(weg.at(-1)!, wand, { down: false, pressed: false }))
      expect(pruefeAbbruch(wand, weg), 'Felswand').toEqual([])
    }
    for (const warten of [2, 8, 14]) {
      const [c1, c2] = kamine as [number, number]
      const eis = ausschnitt(c1 - 5, c1 + 45, alleKann)
      const w1 = kamin(eis, kissen[1]!, (c1 + 1) * TILE, warten)
      expect(w1.geholt).toBe(true)
      expect(pruefeAbbruch(eis, w1.zustaende), 'Eiskamin').toEqual([])
      const gipfel = ausschnitt(c2 - 5, c2 + 45, alleKann)
      const w2 = kamin(gipfel, kissen[2]!, (c2 + 1) * TILE, warten, grat - TILE / 2, 18)
      expect(w2.geholt).toBe(true)
      expect(pruefeAbbruch(gipfel, w2.zustaende), 'Gipfelgrat').toEqual([])
    }
  })
})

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
  'verlangt auf dem Pflichtweg ab Mensch %i (ab 0, -1 ist der Start) nirgends einen Tipp genauer als auf 8 Ticks',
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
  },
  LANGE,
)

describe('Level 5, Verfolgungen', () => {
  const baelle = alle('schneeball')

  it('hat zwei, und kein Mensch steht dort, wo ein Ball nach einem Sturz sofort losrollt', () => {
    expect(baelle).toHaveLength(2)
    for (const b of baelle)
      for (const m of menschen) {
        const d = m.x - b.x
        expect(d < SCHNEEBALL_ABSTAND || d > SCHNEEBALL_WEG + SCHNEEBALL_ABSTAND, `Abstand ${d}`).toBe(true)
      }
  })

  it('stellt kein Gerät in den Weg des Balls', () => {
    for (const b of baelle)
      for (const art of ['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen'] as const)
        for (const g of alle(art)) expect(g.x < b.x || g.x > b.x + SCHNEEBALL_WEG, `${art} ${g.x}`).toBe(true)
  })

  it('bestraft Stehenbleiben: Ohne Tippen holt jeder Ball Ronja an der ersten Stufe ein', () => {
    for (const b of baelle) {
      const s0 = createSim(pflicht)
      const start = { ...s0, player: { ...s0.player, x: b.x, y: 9 * TILE } }
      const treffer: number[] = []
      spieleBand(pflicht, Array<boolean>(5 * HZ).fill(false), start, (s) => {
        for (const e of s.events) if (e.type === 'treffer') treffer.push(e.x)
      })
      expect(treffer[0]).toBeGreaterThan(b.x)
      expect(treffer[0]).toBeLessThan(b.x + SCHNEEBALL_WEG)
    }
  })
})

it(
  'führt auf dem Pflichtweg ohne Fähigkeiten in höchstens 18 Sekunden von Mensch zu Mensch',
  () => {
    const band = loese(pflicht, { noHit: true, slack: 2 })!.band
    const zeiten = [0]
    const ende = spieleBand(pflicht, band, createSim(pflicht), (s) => {
      if (s.events.some((e) => e.type === 'checkpoint' || e.type === 'ziel')) zeiten.push(s.timeMs / 1000)
    })
    expect([ende.status, ende.noHit]).toEqual(['ziel', true])
    const dauer = zeiten.slice(1).map((t, i) => t - zeiten[i]!)
    expect(dauer).toHaveLength(menschen.length + 1)
    expect(Math.max(...dauer), dauer.map((d) => d.toFixed(1)).join(' ')).toBeLessThanOrEqual(18)
  },
  LANGE,
)
