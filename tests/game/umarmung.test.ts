import { expect, test } from 'vitest'
import { kontakt, umarmung } from '../../src/game/umarmung'
import { createSim, step } from '../../src/sim/sim'
import type { SimState } from '../../src/shared/types'
import { minilevel } from '../fixtures/minilevel'

const RUHE = { down: false, pressed: false }

/** Alle Zustände vom Auslösen bis nach der Umarmung. `hoehe` über dem Boden, wenn Ronja den Menschen erreicht. */
function schmuse(art: 'checkpoint' | 'ziel', hoehe: number): SimState[] {
  const mensch = minilevel.entities.find((e) => e.kind === art)!
  let s = createSim(minilevel)
  s = { ...s, player: { ...s.player, x: mensch.x - 90, y: mensch.y - hoehe, onGround: hoehe === 0 } }
  const folge: SimState[] = []
  for (let i = 0; i < 200; i++) {
    s = step(s, minilevel, RUHE)
    if (s.status === 'schmust' || folge.length) folge.push(s)
    if (folge.length && s.status !== 'schmust') break
  }
  return folge
}

for (const art of ['checkpoint', 'ziel'] as const)
  for (const [von, hoehe] of [
    ['vom Boden', 0],
    ['aus der Luft', 150],
  ] as const)
    test(`${art} ${von}: Anflug, genau ein Kontakt, erst dann Arme und Herzen`, () => {
      const ort = minilevel.entities.find((e) => e.kind === art)!
      const folge = schmuse(art, hoehe)
      const treffer = folge.filter(kontakt)
      expect(treffer).toHaveLength(1)
      const i = folge.indexOf(treffer[0]!)
      expect(i).toBeGreaterThan(8)
      // Beim Kontakt ist Ronja wirklich da, auch im geglätteten Bild davor.
      for (const s of [folge[i - 1]!, folge[i]!]) {
        expect(s.player.x).toBeCloseTo(ort.x)
        expect(s.player.y).toBeCloseTo(ort.y)
      }
      const phasen = folge.map((s) => umarmung(s, 0)?.phase)
      expect(new Set(phasen.slice(0, i))).toEqual(new Set(['anflug']))
      expect(phasen[i]).toBe('arme')
      const danach = phasen.slice(i)
      if (art === 'ziel') expect(new Set(danach)).toEqual(new Set(['arme']))
      else expect([...new Set(danach)]).toEqual(['arme', 'los', undefined])
      const wege = folge.slice(0, i).flatMap((s) => [umarmung(s, 0)!.weg, umarmung(s, 1)!.weg])
      expect(wege).toEqual([...wege].sort((a, b) => a - b))
      expect(wege.at(-1)).toBe(1)
    })
