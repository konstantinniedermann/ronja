// Blindes Tippen: Ohne Blase bleibt niemand hängen, ohne Herzen zu verlieren.
// So kommt jedes Kind durch: Mit der Rettungsblase genügt stures Tippen bis zum nächsten Menschen.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { SimState } from '../../src/shared/types'
import { amCheckpoint } from '../../src/sim/bot'
import { BLASE_AB, HZ, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'

const TAKT = 40
/** Reichlich, denn an Wänden darf es mehrere Anläufe brauchen. */
const HOECHSTENS = 90 * HZ

describe.each(Object.values(LEVELS).map((level) => [level.id, level] as const))(
  'Level %i blind getippt',
  (_, level) => {
    const anfaenge: [string, SimState][] = [
      ['Start', createSim(level)],
      ...level.entities
        .filter((e) => e.kind === 'checkpoint')
        .map((e): [string, SimState] => [`Spalte ${Math.floor(e.x / TILE)}`, amCheckpoint(level, e.id)]),
    ]
    it.each(anfaenge)('ab %s hängt niemand ohne Blase fest, auch mit sehr kurzen Tipps', (_, start) => {
      for (const takt of [17, 30, 40, 47])
        for (const halten of [1, 2, 4])
          for (let versatz = 0; versatz < takt; versatz += 6) {
            let s = start
            for (let i = versatz; s.status !== 'schmust' && s.hearts === start.hearts && i < HOECHSTENS; i++)
              s = step(s, level, {
                down: i % takt < halten,
                pressed: i % takt === 0,
              })
            const ende = s.status === 'schmust' || s.hearts < start.hearts
            expect(
              ende,
              `Takt ${takt}, halten ${halten}, Versatz ${versatz}, Spalte ${s.player.x / TILE}`,
            ).toBe(true)
          }
    })
    it.each(anfaenge)(
      'mit Rettungsblase: ab %s kommt blindes Tippen alle 40 Ticks bis zum nächsten Menschen',
      (_, start) => {
        for (const halten of [1, 10, 25])
          for (let versatz = 0; versatz < TAKT; versatz += 5) {
            let s: SimState = {
              ...start,
              patzer: BLASE_AB,
              blase: true,
              helped: true,
              noHit: false,
              hearts: 1,
            }
            for (let i = versatz; s.status !== 'schmust' && i < HOECHSTENS; i++)
              s = step(s, level, { down: i % TAKT < halten, pressed: i % TAKT === 0 })
            expect(s.status, `halten ${halten}, Versatz ${versatz}, Spalte ${s.player.x / TILE}`).toBe(
              'schmust',
            )
            expect(s.hearts).toBeGreaterThanOrEqual(1)
          }
      },
    )
  },
)
