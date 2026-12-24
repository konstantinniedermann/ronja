import { expect, test } from 'vitest'
import { streueDeko } from '../../src/game/deko'
import { TILE } from '../../src/sim/constants'
import { minilevel } from '../fixtures/minilevel'

test('Deko ist wiederholbar, steht auf Boden und nie bei Lücken oder Objekten', () => {
  const a = streueDeko(minilevel, 3)
  expect(a).toEqual(streueDeko(minilevel, 3))
  expect(a.length).toBeGreaterThan(3)
  for (const d of a) {
    const c = Math.floor(d.x / TILE)
    const r = d.y / TILE
    for (const k of [c - 1, c, c + 1]) {
      expect(minilevel.tiles[r]![k]).toBe('boden')
      expect(minilevel.tiles[r - 1]![k]).toBe('leer')
    }
    for (const e of minilevel.entities) expect(Math.abs(e.x - d.x)).toBeGreaterThan(TILE)
    expect(d.art).toBeLessThan(3)
  }
})

test('ohne Deko-Bilder keine Deko', () => {
  expect(streueDeko(minilevel, 0)).toEqual([])
})

test('neben dem Lehrerhund bleibt Platz', () => {
  const dort = streueDeko(minilevel, 3)[2]!
  const mit = streueDeko({ ...minilevel, lehrer: { name: 'hera', x: dort.x, y: dort.y } }, 3)
  expect(mit.filter((d) => Math.abs(d.x - dort.x) < 90)).toEqual([])
})
