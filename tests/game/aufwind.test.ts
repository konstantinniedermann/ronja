import { expect, test } from 'vitest'
import { saeulen, schwebt } from '../../src/game/aufwind'
import { SIZE } from '../../src/sim/constants'
import type { EntityDef } from '../../src/shared/types'
import { minilevel } from '../fixtures/minilevel'

const mit = (...orte: [number, number][]) => ({
  ...minilevel,
  entities: orte.map(([x, y], id): EntityDef => ({ id, kind: 'wind', x, y })),
})

test('Säulen nebeneinander werden eine, in anderer Höhe oder mit Abstand nicht', () => {
  expect(saeulen(mit([600, 432], [744, 432], [888, 432]))).toEqual([
    { von: 528, bis: 960, unten: 432, winde: [600, 744, 888] },
  ])
  expect(saeulen(mit([600, 432], [744, 384]))).toHaveLength(2)
  expect(saeulen(mit([600, 432], [900, 432]))).toHaveLength(2)
  expect(saeulen(minilevel)).toEqual([])
})

test('Teilchen steigen, bleiben in der Säule und füllen sie auch im Stillstand', () => {
  const [breit, hoch] = SIZE.wind
  const n = 11
  for (let i = 0; i < n; i++)
    for (let t = 0; t < 6; t += 0.05) {
      const p = schwebt(i, n, t, 3)
      const danach = schwebt(i, n, t + 0.01, 3)
      expect(Math.abs(p.x)).toBeLessThan(breit / 2)
      expect(p.hoch).toBeGreaterThanOrEqual(0)
      expect(p.hoch).toBeLessThanOrEqual(hoch)
      // Oben angekommen beginnt es unsichtbar wieder unten.
      if (danach.hoch < p.hoch) expect(p.alpha).toBeLessThan(0.1)
    }
  const stehend = Array.from({ length: n }, (_, i) => schwebt(i, n, 0))
  for (const drittel of [0, 1, 2])
    expect(
      stehend.filter((p) => Math.floor((p.hoch / hoch) * 3) === drittel && p.alpha > 0.5).length,
    ).toBeGreaterThan(1)
})
