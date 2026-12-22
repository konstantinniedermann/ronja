import { describe, expect, it } from 'vitest'
import { amCheckpoint, loese, solve, spieleBand, vollesBand } from '../../src/sim/bot'
import { minilevel } from '../fixtures/minilevel'
import { bau } from './hilfen'

const kissen = minilevel.entities.find((e) => e.kind === 'kissen')!
const checkpoint = minilevel.entities.find((e) => e.kind === 'checkpoint')!

describe('Bot', () => {
  it('liefert ein Band vom Start bis ins Ziel, jedes Mal dasselbe', () => {
    const band = vollesBand(minilevel)
    const ende = spieleBand(minilevel, band)
    expect([ende.status, ende.noHit]).toEqual(['ziel', true])
    expect(vollesBand(minilevel)).toEqual(band)
  })
  it.each([-4, 4])('übersteht mit slack 4 alle Tipps um %i Ticks verschoben', (n) => {
    const band = solve(minilevel, { noHit: true, slack: 4 })!
    const verschoben = n < 0 ? band.slice(-n) : [...Array<boolean>(n).fill(false), ...band]
    const ende = spieleBand(minilevel, [...verschoben, ...Array<boolean>(10).fill(false)])
    expect([ende.status, ende.noHit]).toEqual(['ziel', true])
  })
  describe('mit einer Stufe im Weg, an der sich die Läufe einholen', () => {
    // Stufe von 2 Kacheln in Spalte 12, danach eine Lücke von 7 Kacheln: zu eng für ±8 Ticks, weit genug für ±4.
    const stufe = bau({
      kachel: (r, c) => (c >= 16 && c < 23 ? 'leer' : c >= 12 && r >= 7 ? 'boden' : undefined),
      objekte: [['ziel', 40 * 48, 7 * 48]],
    })
    it('gilt der Versatz auch danach', () => {
      expect(solve(stufe, { noHit: true, slack: 0 })).not.toBeNull()
      expect(solve(stufe, { noHit: true, slack: 8 })).toBeNull()
    })
    it('hat jeder Tipp danach den vollen Versatz', () => {
      const { tipps } = loese(stufe, { noHit: true, slack: 4 })!
      const danach = tipps.filter((t) => t.x > 12 * 48)
      expect(danach.length).toBeGreaterThan(0)
      for (const t of danach) {
        expect(t.versatz[1]).toBeLessThanOrEqual(-3)
        expect(t.versatz[2]).toBeGreaterThanOrEqual(3)
      }
    })
  })
  it('beginnt am Checkpoint', () => {
    const band = solve(minilevel, { noHit: true, slack: 2, fromCheckpoint: checkpoint.id })!
    expect(band.length).toBeLessThan(vollesBand(minilevel).length)
    expect(spieleBand(minilevel, band, amCheckpoint(minilevel, checkpoint.id)).status).toBe('ziel')
  })
  it('holt ein Kissen', () => {
    const band = solve(minilevel, { noHit: true, slack: 0, pillowId: kissen.id })!
    expect(spieleBand(minilevel, band, amCheckpoint(minilevel, checkpoint.id)).pillows).toBe(1)
  })
  it('gibt auf, wo es keinen Weg gibt', () => {
    const zuBreit = bau({
      kachel: (r, c) => (r >= 9 && c >= 20 && c < 32 ? 'leer' : undefined),
      objekte: [['ziel', 60 * 48]],
    })
    expect(solve(zuBreit, { noHit: true, slack: 0 })).toBeNull()
  })
  it('meldet unbekannte ids', () => {
    expect(() => solve(minilevel, { noHit: true, slack: 0, pillowId: checkpoint.id })).toThrow(/Kissen/)
    expect(() => solve(minilevel, { noHit: true, slack: 0, fromCheckpoint: kissen.id })).toThrow(/Checkpoint/)
  })
})
