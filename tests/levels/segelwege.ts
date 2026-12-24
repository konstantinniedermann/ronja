// Prüfungen für Level 1 und 2: hohe Wege, die das Segeln brauchen, und Zeiten zwischen den Menschen.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint, solve, spieleBand } from '../../src/sim/bot'
import { HZ, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'

const LANGE = 400_000
const PROBE = 9999
const HOECHSTENS_SEKUNDEN = 18

/** Eine Krone oder Leine, auf der Ronja nur mit Segeln landet. Spalten und Zeile ab 0. */
export interface HoherWeg {
  name: string
  von: number
  bis: number
  zeile: number
  /** So viele Ticks darf jeder Tipp des Bots daneben liegen; ohne Angabe misst `ab` den Spielraum. */
  slack?: number
  /** Absprungstelle mit Zeile des Bodens, um den Spielraum zu messen. */
  ab?: { spalte: number; zeile: number }
  /**
   * Der Absprung liegt selbst erhöht. Der Bot muss ihn ohne Segeln erreichen; den Flug von dort belegt der Spielraum,
   * denn über flachem Boden füllen gleichwertige Wege seinen Strahl, bevor er segelt.
   */
  ueberAbsprung?: boolean
}
/** Spalten eines Abschnitts mit sicherem Boden: Hier darf kein Segelversuch ein Herz kosten. */
export interface Strecke {
  name: string
  von: number
  bis: number
}

const hatPatzer = (s: SimState) => s.events.some((e) => e.type === 'sturz' || e.type === 'treffer')

/** Steht bei `spalte` auf dem Boden, alle Menschen haben schon geschmust. */
function stehtBei(level: LevelDef, spalte: number, zeile: number): SimState {
  const s = createSim(level)
  return {
    ...s,
    player: { ...s.player, x: spalte * TILE, y: zeile * TILE },
    entities: s.entities.map((e) => (e.kind === 'checkpoint' ? { ...e, phase: 'aktiv' } : e)),
  }
}

/** Springt nach `ab` Ticks, dreht `pirouette` Ticks später und hält dann bis zur Landung. */
function segelflug(level: LevelDef, start: SimState, ab: number, pirouette: number): SimState[] {
  const pfad: SimState[] = []
  let s = start
  for (let i = 0; i < 1500; i++) {
    const pressed = i === ab || i === ab + pirouette
    s = step(s, level, { down: i >= ab && i !== ab + pirouette - 1, pressed })
    pfad.push(s)
    if (hatPatzer(s) || (i > ab + pirouette && s.player.onGround)) break
  }
  return pfad
}

/** Längste Reihe von Pirouetten-Ticks, die bei einem günstigen Absprung zum Ziel führt. */
function spielraum(level: LevelDef, start: SimState, geschafft: (pfad: SimState[]) => boolean): number {
  let bester = 0
  for (let ab = 0; ab <= 60; ab += 6)
    for (let p = 6, reihe = 0; p <= 60; p++) {
      reihe = geschafft(segelflug(level, start, ab, p)) ? reihe + 1 : 0
      bester = Math.max(bester, reihe)
    }
  return bester
}
/** Eine Viertelsekunde für die Pirouette: genug für Kinder. */
const SPIELRAUM = 15

/** Ein einziges Kissen als Ziel für den Bot, so hoch, dass Ronja es nur berührt, wenn sie auf `zeile` steht oder höher ist. */
const mitZiel = (level: LevelDef, spalte: number, zeile: number): LevelDef => ({
  ...level,
  entities: [
    ...level.entities.filter((e) => e.kind !== 'kissen'),
    { id: PROBE, kind: 'kissen', x: spalte * TILE, y: zeile * TILE - 42 },
  ],
})

export function pruefeHoheWege(id: 1 | 2, wege: readonly HoherWeg[]): void {
  const level = LEVELS[id]
  describe.each(wege.map((w) => [w.name, w] as const))('Hoher Weg «%s»', (_, weg) => {
    it(
      'ist mit Segeln zu erreichen, ohne nicht',
      () => {
        const slack = weg.slack ?? 0
        const ziel = mitZiel(level, (weg.von + weg.bis + 1) / 2, weg.zeile)
        expect(solve({ ...ziel, kann: [] }, { noHit: true, slack: 0, pillowId: PROBE })).toBeNull()
        if (weg.ueberAbsprung) {
          const { spalte, zeile } = weg.ab!
          const davor = { ...mitZiel(level, spalte, zeile), kann: [] }
          expect(solve(davor, { noHit: true, slack: 2, pillowId: PROBE })).not.toBeNull()
        } else expect(solve(ziel, { noHit: true, slack, pillowId: PROBE })).not.toBeNull()
      },
      LANGE,
    )
    it.runIf(weg.ab)('lässt der Pirouette reichlich Spielraum', () => {
      const start = stehtBei(level, weg.ab!.spalte, weg.ab!.zeile)
      const oben = (pfad: SimState[]) => {
        const { x, y, onGround } = pfad.at(-1)!.player
        return onGround && y === weg.zeile * TILE && x >= (weg.von - 1) * TILE && x <= (weg.bis + 2) * TILE
      }
      expect(spielraum(level, start, oben)).toBeGreaterThanOrEqual(SPIELRAUM)
      expect(spielraum({ ...level, kann: [] }, start, oben), 'ohne Segeln').toBe(0)
    })
  })
}

/** Eine halbe Sekunde nach der Landung bleibt Zeit, sich umzusehen. */
const VERSCHNAUFEN = HZ / 2

/** Wer auf einem hohen Weg nicht mehr tippt, fällt irgendwann hinunter und landet dort ohne Gefahr. */
export function pruefeAbgang(id: 1 | 2, wege: readonly Pick<HoherWeg, 'name' | 'von' | 'zeile'>[]): void {
  const level = LEVELS[id]
  it.each(wege.map((w) => [w.name, w] as const))('von «%s» fällt Ronja sicher', (_, { von, zeile }) => {
    let s = stehtBei(level, von + 1, zeile)
    let unten = 0
    for (let i = 0; unten < VERSCHNAUFEN && i < 1500; i++) {
      s = step(s, level, { down: false, pressed: false })
      expect(hatPatzer(s), `Spalte ${s.player.x / TILE}`).toBe(false)
      if (s.player.onGround && s.player.y === 9 * TILE) unten++
    }
    expect(unten).toBe(VERSCHNAUFEN)
  })
}

/** Spätester Absprung vor dem Ende einer Strecke: Ein Segelflug vom Boden aus endet noch darin. */
const REICHWEITE = 12

/** Wer beim Segeln etwas falsch macht, landet sicher: viele Absprünge, Pirouetten und Haltezeiten. */
export function pruefeSichereStrecken(id: 1 | 2, strecken: readonly Strecke[]): void {
  const level = LEVELS[id]
  it.each(strecken.map((s) => [s.name, s] as const))(
    '«%s» kostet auch bei missglücktem Segeln kein Herz',
    (_, { von, bis }) => {
      const start = stehtBei(level, von + 1, 9)
      for (let ab = 0; ab < ((bis - von - REICHWEITE) * TILE * HZ) / level.speed; ab += 6)
        for (const pirouette of [8, 16, 24, 32, 44])
          for (const halten of [4, 30, 60, 200]) {
            let s = start
            let hilfe = 0
            // Nach dem Ende der Strecke noch bis zur Landung.
            for (let i = 0; (s.player.x < bis * TILE || !s.player.onGround) && i < 1500; i++) {
              // An einer Stufe hilft ein weiterer Sprung, sonst bliebe der Lauf dort stehen.
              const steht = s.player.onGround && s.player.vx === 0 && i > 0
              if (steht) hilfe = 20
              const pressed = i === ab || i === ab + pirouette || steht
              const imSprung = i > ab && i < ab + pirouette - 1
              const segelt = i > ab + pirouette && i < ab + pirouette + halten
              s = step(s, level, { down: pressed || imSprung || segelt || hilfe-- > 0, pressed })
              expect(hatPatzer(s), `ab ${ab}, Pirouette ${pirouette}, halten ${halten}`).toBe(false)
            }
            expect(s.player.x).toBeGreaterThanOrEqual(bis * TILE)
          }
    },
    LANGE,
  )
}

/** Laufzeit von Mensch zu Mensch auf dem Pflichtweg; das Schmusen zählt nicht. */
export function pruefeZeiten(id: 1 | 2): void {
  it(
    `zwischen zwei Menschen liegen höchstens ${HOECHSTENS_SEKUNDEN} Sekunden`,
    () => {
      const level: LevelDef = { ...LEVELS[id], kann: [] }
      const band = solve(level, { noHit: true, slack: 2 })
      expect(band).not.toBeNull()
      const zeiten: number[] = []
      let ticks = 0
      spieleBand(level, band!, createSim(level), (s) => {
        if (s.status !== 'schmust') ticks++
        if (!s.events.some((e) => e.type === 'checkpoint' || e.type === 'ziel')) return
        zeiten.push(ticks / HZ)
        ticks = 0
      })
      expect(zeiten).toHaveLength(level.entities.filter((e) => e.kind === 'checkpoint').length + 1)
      expect(Math.max(...zeiten)).toBeLessThanOrEqual(HOECHSTENS_SEKUNDEN)
    },
    LANGE,
  )
}

/** Dieses Kissen (von links, ab 1) ist nur segelnd zu holen, vom Absprung `ab` aus mit Spielraum. */
export function pruefeSegelKissen(id: 1 | 2, nummer: number, ab: { spalte: number; zeile: number }): void {
  const level = LEVELS[id]
  const kissen = level.entities.filter((e) => e.kind === 'kissen')[nummer - 1]!
  it(
    `Kissen ${nummer} braucht das Segeln`,
    () => {
      const band = solve(level, { noHit: true, slack: 0, pillowId: kissen.id })
      expect(band).not.toBeNull()
      const davor = level.entities.filter((e) => e.kind === 'checkpoint' && e.x < kissen.x).at(-1)!
      let gesegelt = false
      spieleBand(level, band!, amCheckpoint(level, davor.id), (s) => {
        gesegelt ||= s.events.some((e) => e.type === 'segeln')
      })
      expect(gesegelt).toBe(true)
      expect(solve({ ...level, kann: [] }, { noHit: true, slack: 0, pillowId: kissen.id })).toBeNull()
    },
    LANGE,
  )
  it(`Kissen ${nummer} lässt der Pirouette reichlich Spielraum`, () => {
    const start = stehtBei(level, ab.spalte, ab.zeile)
    const geholt = (pfad: SimState[]) => pfad.some((s) => s.pillows > 0) && !hatPatzer(pfad.at(-1)!)
    expect(spielraum(level, start, geholt)).toBeGreaterThanOrEqual(SPIELRAUM)
    expect(spielraum({ ...level, kann: [] }, start, geholt), 'ohne Segeln').toBe(0)
  })
}
