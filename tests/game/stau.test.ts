import { describe, expect, test } from 'vitest'
import { Stau } from '../../src/game/stau'
import { LEVELS } from '../../src/levels/index'
import { TILE } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import { createSim, step } from '../../src/sim/sim'
import type { LevelDef, LevelId } from '../../src/shared/types'

/** Erste Stufe, an der man vom Boden davor nicht weiterkommt: Ort zum Danebenstellen. */
function stufe(l: LevelDef): { x: number; y: number } | null {
  for (let c = 3; c < l.width; c++)
    for (let r = 1; r < l.tiles.length; r++)
      if (fest(kachel(l, r - 1, c)) && fest(kachel(l, r, c - 1)) && !fest(kachel(l, r - 1, c - 1)))
        return { x: c * TILE - 60, y: r * TILE }
  return null
}

describe.each([0, 1, 2, 3, 4, 5] as LevelId[])('Level %i', (id) => {
  const l: LevelDef = { ...LEVELS[id], entities: [], hints: [] }
  const ort = stufe(l)
  test.skipIf(!ort)('Hinweis nach zwei Sekunden an der Stufe, nach zu kurzem Sprung ein anderer', () => {
    const stau = new Stau()
    let s = createSim(l)
    s = { ...s, player: { ...s.player, ...ort! } }
    const tick = (down = false, pressed = false) => {
      s = step(s, l, { down, pressed })
      stau.tick(s)
    }
    while (s.player.vx !== 0) tick()
    for (let i = 0; i < 118; i++) tick()
    expect(stau.hilfe).toBeNull()
    for (let i = 0; i < 2; i++) tick()
    expect(stau.hilfe).toBe('stufe')
    tick(true, true)
    expect(stau.hilfe).toBeNull()
    // Kurzer Tipp: Reicht er nicht, hilft «länger halten».
    const x = s.player.x
    for (let i = 0; i < 200; i++) tick()
    if (s.player.x === x) expect(stau.hilfe).toBe('halten')
  })
})

test('Laufen, Warten und Schmusen lösen nichts aus', () => {
  const stau = new Stau()
  const s = createSim(LEVELS[1])
  for (let i = 0; i < 300; i++) stau.tick(s)
  for (const status of ['wartet', 'schmust'] as const)
    for (let i = 0; i < 300; i++) stau.tick({ ...s, status, player: { ...s.player, vx: 0 } })
  expect(stau.hilfe).toBeNull()
})
