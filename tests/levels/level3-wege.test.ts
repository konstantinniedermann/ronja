// Bach: Die Strömung trägt weit, der hohe Weg braucht das Segeln, und wer ihn verfehlt, landet trocken.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { LevelDef, SimState, TileKind } from '../../src/shared/types'
import { amCheckpoint, solve, spieleBand } from '../../src/sim/bot'
import {
  DT,
  GRAVITY,
  HZ,
  JUMP_VY,
  PLATTFORM_TAKT,
  STROM_VOR,
  STROM_ZURUECK,
  ROWS,
  TILE,
} from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'

const LANGE = 400_000
const level = LEVELS[3]
const ohne: LevelDef = { ...level, kann: [] }
const spalten = (r: number, art: TileKind) => level.tiles[r]!.flatMap((k, c) => (k === art ? [c] : []))
/** Zusammenhängende Stücke einer Kachelart in einer Zeile: [erste, letzte] Spalte. */
const stuecke = (r: number, art: TileKind) => {
  const liste: [number, number][] = []
  for (const c of spalten(r, art)) {
    const letztes = liste.at(-1)
    if (letztes && letztes[1] === c - 1) letztes[1] = c
    else liste.push([c, c])
  }
  return liste
}

/** Die hohen Stege liegen auf Zeile 4, abgesprungen wird vom letzten Felsen (Zeile 6) davor. */
const STEG = 4
const FELS = 6
const hoheWege = stuecke(STEG, 'einweg').map(([von, bis]) => {
  let kante = von
  while (level.tiles[FELS]![kante - 1] === 'leer') kante--
  return { von, bis, kante }
})

const auf = (l: LevelDef, x: number, r: number, schub: number): SimState => {
  const s = createSim(l)
  return { ...s, schub, player: { ...s.player, x, y: r * TILE } }
}

interface Flug {
  steg: boolean
  /** Ein Gerät trifft sie, bevor sie wieder steht. */
  treffer: boolean
  sturz: boolean
}
/** Alle Flüge von einem Felsen: Absprung, zweiter Tipp und wie lange sie danach segelt, in groben Schritten. */
function fluege(l: LevelDef, kante: number, schub: number, takt = 0): Flug[] {
  const liste: Flug[] = []
  for (let ab = -150; ab <= 20; ab += 10)
    for (let dreht = 12; dreht <= 60; dreht += 4)
      for (const haelt of [0, 40, 60, 100]) {
        let s = auf(l, kante * TILE + ab, FELS, schub)
        s = { ...s, entities: s.entities.map((e) => ({ ...e, timer: takt })) }
        let sturz = false
        let treffer = false
        for (let i = 0; i < 300; i++) {
          s = step(s, l, {
            down: i < dreht - 1 || (i >= dreht && i < dreht + haelt),
            pressed: i === 0 || i === dreht,
          })
          sturz ||= s.events.some((e) => e.type === 'sturz')
          treffer ||= s.events.some((e) => e.type === 'treffer')
          if (sturz || (i > 0 && s.player.onGround)) break
        }
        liste.push({ steg: s.player.onGround && s.player.y === STEG * TILE, sturz, treffer })
      }
  return liste
}

describe('Bach: hohe Wege', () => {
  it('hat zwei, und beide brauchen das Segeln', () => {
    expect(hoheWege).toHaveLength(2)
    for (const { kante } of hoheWege) {
      const schub = level.tiles[FELS]![kante - 1] === 'strom_vor' ? STROM_VOR : 1
      const gelungen = fluege(level, kante, schub).filter((f) => f.steg).length
      expect(gelungen, `ab Spalte ${kante}`).toBeGreaterThan(40)
      expect(fluege(ohne, kante, schub).some((f) => f.steg)).toBe(false)
    }
  })

  it('wer sie verfehlt, landet nie im Wasser oder in einem Gerät', () => {
    for (const { kante } of hoheWege) {
      const schub = level.tiles[FELS]![kante - 1] === 'strom_vor' ? STROM_VOR : 1
      // Klappe einmal zu, einmal offen.
      for (const takt of [0, 60])
        for (const l of [level, ohne])
          expect(fluege(l, kante, schub, takt).some((f) => f.sturz || f.treffer)).toBe(false)
    }
  })

  const kissen = level.entities.filter((e) => e.kind === 'kissen')[2]!
  const ziel = { noHit: true, slack: 0, pillowId: kissen.id }
  it(
    'das dritte Kissen gelingt mit Strömung und Segeln',
    () => {
      expect(solve(level, ziel)).not.toBeNull()
    },
    LANGE,
  )
  it(
    'ohne Segeln oder ohne Strömung nicht',
    () => {
      expect(solve(ohne, ziel)).toBeNull()
      const still: LevelDef = {
        ...level,
        tiles: level.tiles.map((z, r) => (r === FELS ? z.map((k) => (k === 'strom_vor' ? 'boden' : k)) : z)),
      }
      expect(solve(still, ziel)).toBeNull()
    },
    LANGE,
  )
})

describe('Bach: Lücken nach einer Strömung', () => {
  const strecken = (['strom_vor', 'strom_zurueck'] as const).flatMap((art) =>
    stuecke(9, art)
      .filter(([, bis]) => level.tiles[10]![bis + 1] === 'wasser')
      .map(([, bis]) => [art, bis + 1] as const),
  )
  it('gibt es in beide Richtungen', () => {
    expect(strecken.filter(([art]) => art === 'strom_vor').length).toBeGreaterThanOrEqual(3)
    expect(strecken.filter(([art]) => art === 'strom_zurueck').length).toBeGreaterThanOrEqual(2)
  })
  // Surfbretter kommen in jedem Takt vorbei; ein kurzer oder ein langer Sprung muss immer reichen.
  it.each(strecken)('%s, Kante %i: ein einfacher Sprung hat mindestens 10 Ticks Spielraum', (art, kante) => {
    const schub = art === 'strom_vor' ? STROM_VOR : STROM_ZURUECK
    const proTick = (level.speed / HZ) * schub
    /** Kommt sie nach diesem Absprung trocken über die Kante hinaus wieder auf? */
    const gelingt = (vor: number, haelt: number, takt: number) => {
      let s = auf(ohne, kante * TILE + 30 - vor * proTick, 9, schub)
      s = { ...s, entities: s.entities.map((e) => (e.kind === 'plattform' ? { ...e, timer: takt } : e)) }
      for (let i = 0; i < 80; i++) {
        s = step(s, ohne, { down: i < haelt, pressed: i === 0 })
        if (s.events.some((e) => e.type === 'sturz')) return false
        if (i > 0 && s.player.onGround) return s.player.x > kante * TILE + 30
      }
      return false
    }
    for (let takt = 0; takt < PLATTFORM_TAKT; takt += 10) {
      const fenster = [1, 40].map((haelt) => {
        let n = 0
        for (let vor = 0; vor < 60; vor++) if (gelingt(vor, haelt, takt)) n++
        return n
      })
      expect(Math.max(...fenster), `Takt ${takt}, kurz und lang ${fenster}`).toBeGreaterThanOrEqual(10)
    }
  })
})

it(
  'bringt höchstens alle 18 Sekunden einen Menschen',
  () => {
    const band = solve(ohne, { noHit: true, slack: 0 })!
    let letzter = 0
    const zeiten: number[] = []
    spieleBand(ohne, band, undefined, (s) => {
      if (!s.events.some((e) => e.type === 'checkpoint' || e.type === 'ziel')) return
      zeiten.push((s.timeMs - letzter) / 1000)
      letzter = s.timeMs
    })
    expect(zeiten).toHaveLength(6)
    expect(Math.max(...zeiten)).toBeLessThanOrEqual(18)
  },
  LANGE,
)

it('beginnt nach jedem Menschen mit trockenem Boden', () => {
  for (const c of level.entities.filter((e) => e.kind === 'checkpoint')) {
    let s = amCheckpoint(level, c.id)
    for (let i = 0; i < 30; i++) s = step(s, level, { down: false, pressed: false })
    expect(s.hearts).toBe(3)
  }
})

describe('Bach: Stege', () => {
  const stege = level.tiles.flatMap((_, r) =>
    stuecke(r, 'einweg').map(([von, bis]) => [von, bis, r] as const),
  )
  it.each(stege)(
    'Spalte %i bis %i, Zeile %i: kein Tipp oder ein Tipp irgendwo endet nie in einem Gerät',
    (von, bis, r) => {
      const fehler: string[] = []
      for (const takt of [0, 30, 60, 90])
        for (const haelt of [0, 1, 40])
          for (let x = von * TILE; x <= (bis + 1) * TILE + 60; x += 5) {
            let s = auf(level, x, r, 1)
            // Knapp hinter dem Ende gilt noch die Nachsicht.
            s = { ...s, entities: s.entities.map((e) => ({ ...e, timer: takt })) }
            let danach = -1
            for (let i = 0; i < 400 && danach < 60; i++) {
              s = step(s, level, { down: i < haelt, pressed: haelt > 0 && i === 0 })
              if (s.events.some((e) => e.type === 'treffer')) {
                fehler.push(`Tipp bei ${(x / TILE).toFixed(1)}, ${haelt} Ticks, Takt ${takt}`)
                break
              }
              if (s.status !== 'laeuft' || s.events.some((e) => e.type === 'sturz')) break
              if (danach >= 0) danach++
              else if (s.player.onGround && (s.player.y !== r * TILE || s.player.x > (bis + 1) * TILE + 30))
                danach = 0
            }
          }
      expect(fehler).toEqual([])
    },
  )
})

describe('Bach: Pflichtlücken über Wasser', () => {
  /** Worauf sie auf dem Pflichtweg läuft; die Stege auf Zeile 4 gehören nicht dazu. */
  const laufhoehe = (c: number) => {
    for (let r = STEG + 1; r < ROWS; r++) if (!['leer', 'wasser'].includes(level.tiles[r]![c]!)) return r
    return null
  }
  const luecken: [number, number][] = []
  for (let c = 1; c < level.width; c++) {
    if (laufhoehe(c) !== null || laufhoehe(c - 1) === null) continue
    let ende = c
    while (laufhoehe(ende) === null) ende++
    const bewegt = level.entities.some(
      (e) => e.kind === 'plattform' && e.y > 9 * TILE && e.x > c * TILE && e.x < ende * TILE,
    )
    if (!bewegt) luecken.push([c, ende])
  }
  /** Weite eines voll gehaltenen Sprungs auf gleicher Höhe, in Kacheln ohne Strömung. */
  let ticks = 0
  for (let vy = JUMP_VY, y = 0; y <= 0; ticks++) {
    vy += GRAVITY * DT
    y += vy * DT
  }
  const weite = ((ticks - 1) * level.speed * DT) / TILE

  it('findet alte und neue', () => expect(luecken.length).toBeGreaterThanOrEqual(15))
  it.each(luecken)('Spalte %i bis %i verlangt höchstens 75 % und lässt 8 Ticks Spielraum', (kante, ende) => {
    const r = laufhoehe(kante - 1)!
    const k = level.tiles[r]![kante - 1]
    const schub = k === 'strom_vor' ? STROM_VOR : k === 'strom_zurueck' ? STROM_ZURUECK : 1
    expect(ende - kante - 1.25).toBeLessThanOrEqual(0.75 * weite * schub)

    // Ohne Geräte, damit nur die Lücke zählt.
    const leer: LevelDef = { ...ohne, entities: ohne.entities.filter((e) => e.kind === 'sofa') }
    let von = kante - 1
    while (von > kante - 8 && laufhoehe(von - 1) === r && level.tiles[r]![von - 1] === k) von--
    const fenster = [1, 40].map((haelt) => {
      let bestes = 0
      let lauf = 0
      for (let warte = 0; warte < 120; warte++) {
        let s = auf(leer, von * TILE + 30, r, schub)
        for (let i = 0; i < warte; i++) s = step(s, leer, { down: false, pressed: false })
        let gut = s.player.onGround || s.coyote > 0
        for (let i = 0; gut && i < 90; i++) {
          s = step(s, leer, { down: i < haelt, pressed: i === 0 })
          gut = !s.events.some((e) => e.type === 'sturz')
          if (s.events.some((e) => e.type === 'sofa') || (i > 0 && s.player.onGround)) break
        }
        lauf = gut && s.player.x > ende * TILE - 31 ? lauf + 1 : 0
        bestes = Math.max(bestes, lauf)
      }
      return bestes
    })
    expect(Math.max(...fenster), `kurz und lang ${fenster}`).toBeGreaterThanOrEqual(8)
  })
})

describe('Bach: Geräte', () => {
  const geraete = level.entities.filter((e) =>
    ['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen'].includes(e.kind),
  )
  const letzterMensch = level.entities.filter((e) => e.kind === 'checkpoint').at(-1)!.x

  it('kommen über das ganze Level, höchstens 18 Sekunden Laufweg auseinander', () => {
    expect(geraete.length).toBeGreaterThanOrEqual(9)
    expect(geraete.length).toBeLessThanOrEqual(12)
    const orte = [level.start.x, ...geraete.map((g) => g.x)]
    for (let i = 1; i < orte.length; i++)
      expect((orte[i]! - orte[i - 1]!) / level.speed, `vor Spalte ${orte[i]! / TILE}`).toBeLessThanOrEqual(18)
  })

  it('stehen weder an den Lehrstellen noch dort, wo man nach dem Wasser landet', () => {
    const lehre = level.hints.filter((h) => h.textKey === 'strom' || h.textKey === 'gegenstrom')
    expect(lehre).toHaveLength(2)
    for (const g of geraete) {
      for (const h of lehre) expect(g.x < h.fromX || g.x > h.fromX + 20 * TILE).toBe(true)
      if (g.x > letzterMensch) continue
      const c = Math.floor(g.x / TILE)
      for (let k = c - 6; k < c; k++) expect(level.tiles[10]![k], `Spalte ${k}`).not.toBe('wasser')
    }
  })
})
