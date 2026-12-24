// Bach: Wer ein Gerät überwunden hat, braucht vor dem nächsten Wasser Zeit zum Schauen und Tippen.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { EntityDef, LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint } from '../../src/sim/bot'
import { ROWS, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'

const level = LEVELS[3]
const nichts = { down: false, pressed: false }
/** So viele Spalten vor dem Gerät beginnt der Lauf höchstens: Dann schläft auch ein Tumbler noch. */
const ANLAUF = 15
/** Von weiter weg erreicht kein einzelner Sprung das Gerät. */
const SPRUNGWEIT = 11 * TILE
/** Klappe und Waschmaschine in verschiedenen Augenblicken. */
const TAKTE = [0, 30, 60, 90]

const menschen = level.entities.filter((e) => e.kind === 'checkpoint')
const geraete = level.entities.filter((e) =>
  ['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen'].includes(e.kind),
)
const boden = (c: number) => {
  for (let r = 0; r < ROWS; r++) if (level.tiles[r]![c] !== 'leer') return r
  return ROWS
}

/** Zwei Anfänge: im Lauf von weiter vorn und, wo der Mensch nahe ist, neu ab dort nach einem Sturz. */
function anfaenge(l: LevelDef, g: EntityDef): SimState[] {
  const s = createSim(l)
  const r = g.y / TILE
  let c = Math.floor(g.x / TILE)
  const erste = c - ANLAUF
  while (c > erste && boden(c - 1) === r) c--
  const mensch = menschen.filter((m) => m.x < g.x && m.x >= c * TILE).at(-1)
  return [
    ...TAKTE.map((timer) => ({
      ...s,
      entities: s.entities.map((e) => ({ ...e, timer })),
      player: { ...s.player, x: (c + 0.7) * TILE, y: g.y },
    })),
    ...(mensch ? [amCheckpoint(l, mensch.id)] : []),
  ]
}

interface Weg {
  /** Ticks von der Landung bis zum letzten möglichen Absprung; unendlich, wo länger kein Wasser kommt. */
  ticks: number
  spalte: number
}
/** Alle Wege mit einem einzigen Tipp über dieses Gerät, getrennt nach «drauf» und «drüber». */
function wege(g: EntityDef): { drauf: Weg[]; drueber: Weg[] } {
  // Nur dieses Gerät, damit allein der Boden dahinter zählt; was weit weg ist, kostet nur Rechenzeit.
  const l: LevelDef = {
    ...level,
    entities: level.entities.filter(
      (e) => e === g || (!geraete.includes(e) && Math.abs(e.x - g.x) < 20 * TILE),
    ),
  }
  const i = l.entities.indexOf(g)
  const liste = { drauf: [] as Weg[], drueber: [] as Weg[] }
  for (const anfang of anfaenge(l, g)) {
    let ab = anfang
    for (let n = 0; n < 300 && ab.noHit && ab.player.x < g.x; n++, ab = step(ab, l, nichts)) {
      if (ab.status !== 'laeuft' || g.x - ab.player.x > SPRUNGWEIT) continue
      for (const haelt of [1, 12, 40]) {
        let s = ab
        let gelandet = false
        for (let t = 0; t < 200 && s.noHit && !gelandet; t++) {
          s = step(s, l, { down: t < haelt, pressed: t === 0 })
          gelandet = s.player.onGround
        }
        if (!s.noHit || !gelandet || s.player.x < s.entities[i]!.x) continue
        const weg: Weg = { ticks: 0, spalte: s.player.x / TILE }
        const drauf = !s.entities[i]!.alive
        for (let t = 0; t < 60 && s.noHit; t++) {
          if (s.player.onGround || s.coyote > 0) weg.ticks = t
          s = step(s, l, nichts)
        }
        if (s.noHit) weg.ticks = Infinity
        liste[drauf ? 'drauf' : 'drueber'].push(weg)
      }
    }
  }
  return liste
}

/** Nach dem vierten Menschen kommt gleich ein Tumbler: Hier lernt man, ihn von oben zu nehmen. */
const lehrstelle = geraete.find((g) => g.kind === 'tumbler' && g.x > menschen[3]!.x)!

describe('Bach: Zeit zwischen Gerät und Wasser', () => {
  it.each(geraete.map((g) => [g.kind, Math.floor(g.x / TILE), g] as const))(
    '%s in Spalte %i: drauf und drüber lassen genug Ticks bis zum letzten Absprung',
    (_art, _spalte, g) => {
      const mindestens = g === lehrstelle ? 30 : 20
      for (const [art, liste] of Object.entries(wege(g))) {
        expect(liste.length, art).toBeGreaterThan(20)
        const knapp = liste.reduce((a, b) => (b.ticks < a.ticks ? b : a), { ticks: Infinity, spalte: 0 })
        expect
          .soft(knapp.ticks, `${art}, Landung bei Spalte ${knapp.spalte.toFixed(1)}`)
          .toBeGreaterThanOrEqual(mindestens)
      }
    },
  )
})
