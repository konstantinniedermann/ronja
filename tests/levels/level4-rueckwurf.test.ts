// Wer eine hohe Wand zu früh anspringt und dort tippt, fliegt nach links zurück. Auch dort ist es sicher.
import { expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import type { SimState } from '../../src/shared/types'
import { SIZE, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'
import { LANGE, hoheWaende } from './level4-hilfen'

/** So lange nach der Landung darf noch nichts passieren. */
const DANACH = 60
const HALTEN = [1, 12, 80]

/** Spielt weiter bis 60 Ticks nach der Landung. `ab` 0 heisst: kein zweiter Tipp. */
function geschieht(anfang: SimState, ab: number, halten: number): string | null {
  let s = anfang
  let gelandet = -1
  for (let i = 1; i < 500; i++) {
    s = step(s, level, { down: ab > 0 && i >= ab && i < ab + halten, pressed: ab > 0 && i === ab })
    const schlimm = s.events.find((e) => e.type === 'sturz' || e.type === 'treffer')
    if (schlimm) return schlimm.type
    if (s.status === 'schmust') return null
    if (gelandet < 0 && s.player.onGround) gelandet = i
    if (gelandet >= 0 && i >= gelandet + DANACH) return null
  }
  return 'keine Landung'
}

it(
  'nach einem Wandtipp und einem zweiten Tipp gibt es weder Sturz noch Treffer',
  () => {
    const waende = hoheWaende()
    expect(waende.length).toBeGreaterThanOrEqual(6)
    const schlimm = new Map<string, number>()
    let faelle = 0
    for (const { c, oben, unten } of waende)
      for (let y = oben * TILE + SIZE.ronja[1] / 2; y <= (unten + 1) * TILE + 20; y += 12) {
        const s0 = createSim(level)
        const s = step(
          {
            ...s0,
            coyote: 0,
            player: { ...s0.player, x: c * TILE - SIZE.ronja[0] / 2, y, vy: 100, onGround: false },
          },
          level,
          { down: true, pressed: true },
        )
        expect(s.events.map((e) => e.type)).toContain('wandsprung')
        const pruefe = (ab: number, halten: number) => {
          faelle++
          const was = geschieht(s, ab, halten)
          if (was) schlimm.set(`Wand ${c}: ${was}`, (schlimm.get(`Wand ${c}: ${was}`) ?? 0) + 1)
        }
        pruefe(0, 0)
        for (let ab = 2; ab <= 70; ab += 2) for (const halten of HALTEN) pruefe(ab, halten)
      }
    expect(faelle).toBeGreaterThan(5000)
    expect([...schlimm]).toEqual([])
  },
  LANGE,
)
