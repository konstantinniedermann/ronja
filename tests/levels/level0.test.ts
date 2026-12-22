import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import { amCheckpoint } from '../../src/sim/bot'
import { createSim, step } from '../../src/sim/sim'
import type { SimEvent, SimState } from '../../src/shared/types'
import { pruefeLevel } from './pruefung'

pruefeLevel(0)

describe('Lehrstellen im Tutorial', () => {
  const level = LEVELS[0]
  const wartepunkte = level.hints.filter((h) => h.waitForTap)
  /** Tippt nur, wenn das Spiel wartet, und hält dann `halten` Ticks. */
  const spiele = (s: SimState, halten: number, bisX: number) => {
    const ereignisse: SimEvent['type'][] = []
    for (let i = 0, taste = 0; i < 2000 && s.player.x < bisX; i++) {
      const pressed = s.status === 'wartet'
      if (pressed) taste = halten
      s = step(s, level, { down: taste-- > 0, pressed })
      ereignisse.push(...s.events.map((e) => e.type))
    }
    return { s, ereignisse }
  }
  const ab = (x: number): SimState => {
    const s = createSim(level)
    return { ...s, player: { ...s.player, x, y: s.player.y - 48 } }
  }

  it('warten bei Lücke, Absprung, Pirouette und Waschmaschine', () => {
    expect(wartepunkte.map((h) => h.textKey)).toEqual(['tippen', 'springen', 'pirouette', 'waschmaschine'])
  })
  it.each([1, 5, 40])('gelingen mit einem Tipp von %i Ticks', (halten) => {
    const luecke = spiele(createSim(level), halten, wartepunkte[0]!.fromX + 300)
    expect(luecke.ereignisse).not.toContain('sturz')

    const vorSprung = wartepunkte[1]!.fromX
    const pirouette = spiele(ab(vorSprung - 100), halten, vorSprung + 400)
    expect(pirouette.ereignisse).not.toContain('sturz')
    expect(pirouette.ereignisse).toContain('pirouette')

    const mensch = level.entities.find((e) => e.kind === 'checkpoint')!
    const geraet = spiele(amCheckpoint(level, mensch.id), halten, wartepunkte[3]!.fromX + 300)
    expect(geraet.ereignisse).toContain('ko')
    expect(geraet.s.noHit).toBe(true)
  })
  it('geht bei der Lehrstelle nicht ohne Pirouette', () => {
    const vorSprung = wartepunkte[1]!.fromX
    const ohne = { ...level, hints: level.hints.filter((h) => h.textKey !== 'pirouette') }
    let s = ab(vorSprung - 100)
    for (let i = 0; i < 150 && s.noHit; i++)
      s = step(s, ohne, { down: s.player.x >= vorSprung, pressed: s.status === 'wartet' })
    expect(s.noHit).toBe(false)
  })
})
