import { describe, expect, it } from 'vitest'
import { SCHNEEBALL_ABSTAND, SCHNEEBALL_WEG, SIZE, TILE } from '../../src/sim/constants'
import { AUS, BODEN, Lauf, bau, fallend } from './hilfen'
import type { LevelDef, SimState } from '../../src/shared/types'

const BALL_X = 300
const ball = (s: SimState) => s.entities[0]!
const mit = (rest: Parameters<typeof bau>[0] = {}): LevelDef =>
  bau({ ...rest, objekte: [['schneeball', BALL_X], ...(rest.objekte ?? [])] })
/** Ball rollt schon, Ronja ist `abstand` px voraus. */
const verfolgt = (level: LevelDef, abstand: number, ronja: object = {}): Lauf => {
  const l = new Lauf(level)
  const entities = l.s.entities.map((e, i) => (i === 0 ? { ...e, phase: 'aktiv' as const } : e))
  return new Lauf(level, { entities, player: { x: BALL_X + abstand, ...ronja } })
}

describe('Schneeball', () => {
  it('ruht und ist harmlos, bis Ronja 240 px rechts davon ist, dann rollt er los', () => {
    expect([...SIZE.schneeball]).toEqual([96, 96])
    const l = new Lauf(mit())
    while (l.s.player.x < BALL_X + SCHNEEBALL_ABSTAND) {
      expect([ball(l.s).x, ball(l.s).phase]).toEqual([BALL_X, 'ruhe'])
      l.tick()
    }
    l.tick()
    expect(ball(l.s).phase).toBe('aktiv')
    expect(ball(l.s).x - BALL_X).toBeCloseTo((0.97 * 240) / 60)
    expect(l.s.hearts).toBe(3)
    expect(l.ereignisse).toEqual([{ type: 'schneeball', x: BALL_X, y: BODEN, id: 0 }])
    expect(l.tick(AUS, 60).anzahl('schneeball')).toBe(1)
  })
  it('zerfällt nach 28 Kacheln, ohne Ronja einzuholen', () => {
    const l = new Lauf(mit()).bis((s) => !ball(s).alive)
    expect(SCHNEEBALL_WEG).toBe(28 * TILE)
    expect(ball(l.s).x - BALL_X).toBeGreaterThanOrEqual(SCHNEEBALL_WEG)
    expect(ball(l.s).x - BALL_X).toBeLessThan(SCHNEEBALL_WEG + 5)
    expect([l.s.hearts, l.s.noHit, l.anzahl('treffer')]).toEqual([3, true, 0])
  })
  it('rollt weiter, auch wenn Ronja weit voraus ist', () => {
    const l = verfolgt(mit(), 900).tick(AUS, 10)
    expect(ball(l.s).x).toBeGreaterThan(BALL_X + 30)
  })
  it('holt sie an einer Wand ein: ein Herz, und er zerplatzt', () => {
    const l = new Lauf(mit({ kachel: (r, c) => (r >= 7 && c >= 16 ? 'boden' : undefined) }))
    l.bis((s) => s.hearts === 2).tick(AUS, 150)
    expect(ball(l.s).alive).toBe(false)
    expect([l.s.hearts, l.s.noHit, l.s.patzer, l.s.kos, l.s.serie]).toEqual([2, false, 1, 0, 0])
    expect(l.anzahl('treffer')).toBe(1)
    expect(l.anzahl('ko')).toBe(0)
  })
  it.each([
    ['in der Pirouette', { spinTicks: 20, spinUsed: true }, { y: BODEN - 40, onGround: false, vy: 0 }],
    ['von oben', { coyote: 0 }, { y: BODEN - 100, onGround: false, vy: 300 }],
  ])('%s: nicht besiegt, genau ein Herz, keine Punkte', (_, zustand, ronja) => {
    const l = verfolgt(mit({ speed: 0 }), 40, ronja)
    const s = new Lauf(l.level, { ...l.s, ...zustand })
    s.bis((z) => !ball(z).alive).tick(AUS, 200)
    expect([s.s.hearts, s.s.kos, s.s.chain, s.s.serie]).toEqual([2, 0, 0, 0])
    expect([s.anzahl('treffer'), s.anzahl('ko')]).toEqual([1, 0])
  })
  it('zerplatzt an einer unverwundbaren Ronja oder an der Rettungsblase, ohne ein Herz zu kosten', () => {
    const geschuetzt = verfolgt(mit(), 60, { invulnerable: 50 }).tick()
    expect([ball(geschuetzt.s).alive, geschuetzt.s.hearts]).toEqual([false, 3])
    const v = verfolgt(mit(), 60)
    const blase = new Lauf(v.level, { ...v.s, blase: true }).tick()
    expect([ball(blase.s).alive, blase.s.hearts]).toEqual([false, 3])
  })
  it('folgt der Bodenoberkante hinauf und hinunter, über Lücken geradeaus', () => {
    // Ebene, Stufe hinauf (2), Lücke, gleiche Höhe, wieder hinunter.
    const level = mit({
      kachel: (r, c) =>
        c >= 24 ? undefined : c >= 16 && c < 19 ? 'leer' : c >= 12 && r >= 7 ? 'boden' : undefined,
    })
    const l = verfolgt(level, 2000, { y: 0, onGround: false })
    const y: Record<number, number> = {}
    for (let i = 0; i < 300; i++) {
      const vorher = ball(l.s).y
      l.tick()
      const e = ball(l.s)
      // Nie ein Satz: höchstens 15 px je Tick, damit es rollend aussieht.
      expect(Math.abs(e.y - vorher)).toBeLessThanOrEqual(15)
      y[Math.floor(e.x / TILE)] = e.y
    }
    expect([y[9], y[13], y[17], y[21], y[27]]).toEqual([BODEN, 7 * TILE, 7 * TILE, 7 * TILE, BODEN])
  })
  it('rollt unter Brücken durch und fällt nicht ins Wasser', () => {
    const level = mit({
      kachel: (r, c) => (r === 5 && c > 9 ? 'einweg' : r >= 9 && c >= 12 && c < 16 ? 'wasser' : undefined),
    })
    const l = verfolgt(level, 2000, { y: 0, onGround: false })
    for (let i = 0; i < 200; i++) expect(ball(l.tick().s).y).toBe(BODEN)
  })
  it('steht nach einem Sturz wieder am Platz, ein verbrauchter bleibt weg', () => {
    const grube = (r: number, c: number) => (r >= 9 && c >= 16 && c < 30 ? ('leer' as const) : undefined)
    const l = new Lauf(mit({ kachel: grube })).bis((s) => s.hearts === 2)
    expect(ball(l.s)).toMatchObject({ x: BALL_X, y: BODEN, alive: true, phase: 'ruhe' })
    const weg = verfolgt(mit({ kachel: grube }), 60).bis((s) => s.events.some((e) => e.type === 'sturz'))
    expect(ball(weg.s).alive).toBe(false)
  })
  it('zählt nicht als Gerät für die Serie: Abprall und k.o. bleiben, wie sie sind', () => {
    const l = new Lauf(bau({ objekte: [['waschmaschine', 440]] }), fallend(400, BODEN - 100))
    expect(l.bis((s) => s.kos === 1).s.chain).toBe(1)
  })
})
