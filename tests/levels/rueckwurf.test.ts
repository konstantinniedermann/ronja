// Prüft die Hilfsfunktion an kleinen gebauten Levels. Der Boden liegt in Zeile 9, die Wand hängt in Spalte 60.
import { describe, expect, it } from 'vitest'
import type { EntityKind } from '../../src/shared/types'
import { TILE } from '../../src/sim/constants'
import { bau } from '../sim/hilfen'
import { haengendeWaende, rueckwurf } from './rueckwurf'

const WAND = 60
const mit = (luecke: number | null, objekte: [EntityKind, number][] = []) =>
  bau({
    speed: 360,
    kann: ['segeln', 'wandsprung'],
    objekte,
    kachel: (r, c) => {
      if (c === WAND && r >= 1 && r < 6) return 'boden'
      return luecke !== null && c >= luecke && c < luecke + 3 && r >= 9 ? 'leer' : undefined
    },
  })

describe('Rückwurf an hängenden Wänden', () => {
  it('findet hängende Wände, aber keine Stufen und keine Wände hinter einem Abgrund', () => {
    expect(haengendeWaende(mit(null))).toEqual([WAND])
    expect(haengendeWaende(mit(WAND - 3))).toEqual([])
    const stufe = bau({ kachel: (r, c) => (c >= 30 && r >= 7 ? 'boden' : undefined) })
    expect(haengendeWaende(stufe)).toEqual([])
  })
  it('lässt ebenen Boden gelten', () => {
    const { geworfen, schaden } = rueckwurf(mit(null), WAND)
    expect(geworfen).toBeGreaterThan(100)
    expect(schaden).toEqual([])
  })
  it('meldet eine Lücke und ein Gerät im Rückwurf', () => {
    expect(rueckwurf(mit(WAND - 9), WAND).schaden.join()).toContain('sturz')
    const geraet = mit(null, [['waschmaschine', (WAND - 7) * TILE]])
    expect(rueckwurf(geraet, WAND).schaden.join()).toContain('treffer')
  })
})
