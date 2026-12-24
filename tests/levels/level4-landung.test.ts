// Wer einen hohen Weg verfehlt, landet sicher.
import { expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import type { SimState } from '../../src/shared/types'
import { TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'
import { LANGE, flaechen, hoheFlaechen } from './level4-hilfen'

it(
  'von jedem hohen Weg landet Ronja ohne Tipp und mit einem Tipp auf festem Boden',
  () => {
    const hohe = hoheFlaechen()
    expect(hohe.length).toBeGreaterThanOrEqual(8)
    const fallen = new Set<string>()
    for (const { r, von, bis } of hohe) {
      /** Läuft ab dem linken Rand; Tipp nach `tipp` Ticks. Liefert die Ticks bis unten, −1 nach einem Sturz. */
      const laufe = (tipp: number, halten: number): number => {
        const s0 = createSim(level)
        let s: SimState = { ...s0, player: { ...s0.player, x: von * TILE + 1, y: r * TILE } }
        for (let i = 0; i < 900; i++) {
          s = step(s, level, { down: i >= tipp && i < tipp + halten, pressed: i === tipp })
          if (s.events.some((e) => e.type === 'sturz')) return -1
          if (s.status === 'schmust') return i
          const unten = flaechen(Math.floor(s.player.x / TILE)).at(-1)
          if (s.player.onGround && s.player.y >= 7 * TILE && s.player.y === unten! * TILE) return i
        }
        throw new Error(`Zeile ${r}, Spalten ${von} bis ${bis}: kommt nie unten an`)
      }
      const ohne = laufe(Infinity, 0)
      if (ohne < 0) fallen.add(`Zeile ${r}, Spalten ${von} bis ${bis}, ohne Tipp`)
      for (let tipp = 0; tipp <= (ohne < 0 ? 200 : ohne); tipp++)
        for (const halten of [2, 12, 120])
          if (laufe(tipp, halten) < 0) fallen.add(`Zeile ${r}, Spalten ${von} bis ${bis}, Tipp`)
    }
    expect([...fallen]).toEqual([])
  },
  LANGE,
)
