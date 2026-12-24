// Was nur die Berge haben: zwei Verfolgungen, Aufwind an der Felswand und Schächte für den Wandsprung.
import { describe, expect, it } from 'vitest'
import { level5 } from '../../src/levels/level5'
import type { EntityDef, EntityKind, LevelDef, SimState } from '../../src/shared/types'
import { loese, solve, spieleBand } from '../../src/sim/bot'
import { HZ, SCHNEEBALL_ABSTAND, SCHNEEBALL_WEG, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'

const LANGE = 400_000
const alle = (art: EntityKind) => level5.entities.filter((e) => e.kind === art)
const menschen = alle('checkpoint')
const pflicht: LevelDef = { ...level5, kann: [] }

const holt = (kissen: EntityDef, kann: LevelDef['kann']) =>
  solve({ ...level5, kann }, { noHit: true, slack: 0, pillowId: kissen.id }) !== null

/** Springt so viele Kacheln vor dem Aufwind ab, dreht `spaeter` Ticks danach und hält. Wo setzt Ronja auf? */
function fahreHinauf(kann: LevelDef['kann'], kacheln: number, spaeter: number): number {
  const level = { ...level5, kann }
  const s0 = createSim(level)
  const x = alle('wind')[0]!.x - kacheln * TILE
  let s: SimState = { ...s0, player: { ...s0.player, x, y: 9 * TILE } }
  for (let i = 0; i < 400; i++) {
    s = step(s, level, { down: i !== spaeter - 1, pressed: i === 0 || i === spaeter })
    if (s.player.onGround) return s.player.y / TILE
  }
  throw new Error('Ronja landet nicht')
}

describe('Level 5, hohe Wege', () => {
  it('trägt auf die Felswand, wer 4 bis 9 Kacheln vor dem Aufwind springt und segelt, sonst niemanden', () => {
    for (let kacheln = 4; kacheln <= 9; kacheln += 0.25)
      for (let spaeter = 6; spaeter <= 24; spaeter += 3) {
        const wie = `${kacheln} Kacheln, Pirouette nach ${spaeter} Ticks`
        expect(fahreHinauf(['segeln', 'wandsprung'], kacheln, spaeter), wie).toBe(3)
        for (const kann of [[], ['wandsprung']] as const)
          expect(fahreHinauf(kann, kacheln, spaeter), `${wie}, ohne Segeln`).toBe(9)
      }
  })

  it.each([
    ['Das zweite Kissen im Eiskamin', 1, ['wandsprung']],
    ['Das dritte Kissen hinter Kamin und Föhn', 2, ['segeln', 'wandsprung']],
  ] as const)(
    '%s holt nur, wer die Fähigkeit hat',
    (_, nummer, noetig) => {
      const kissen = alle('kissen')[nummer]!
      expect(holt(kissen, noetig)).toBe(true)
      expect(holt(kissen, [])).toBe(false)
      for (const f of noetig)
        expect(
          holt(
            kissen,
            level5.kann.filter((k) => k !== f),
          ),
          `ohne ${f}`,
        ).toBe(false)
    },
    LANGE,
  )
})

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
