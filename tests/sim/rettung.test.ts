import { describe, expect, it } from 'vitest'
import { INVULNERABLE_TICKS, RETTUNG_VY, SEGEL_TICKS } from '../../src/sim/constants'
import { continueRun, step, toResult } from '../../src/sim/sim'
import type { SimState } from '../../src/shared/types'
import { AUS, BODEN, HALT, Lauf, START_X, TIPP, bau, fallend } from './hilfen'

const grube = (r: number, c: number) => (r >= 9 && c >= 8 && c < 12 ? ('leer' as const) : undefined)
const wasser = (r: number, c: number) => (r >= 9 && c >= 8 && c < 12 ? ('wasser' as const) : undefined)
const BLASE = { patzer: 3, blase: true, helped: true, noHit: false }

describe('Rettungsblase bekommen', () => {
  it('nach «Nochmal!», wenn beim dritten Patzer kein Herz mehr da ist', () => {
    const level = bau({ kachel: grube })
    const l = new Lauf(level)
    for (const [hearts, patzer] of [
      [2, 1],
      [1, 2],
      [0, 3],
    ]) {
      l.bis((s) => s.hearts === hearts)
      expect([l.s.patzer, l.s.blase, l.s.helped]).toEqual([patzer, false, false])
    }
    expect([l.s.status, l.anzahl('blase')]).toEqual(['leer', 0])
    const w = continueRun(l.s, level)
    expect(w).toMatchObject({ hearts: 3, patzer: 3, blase: true, helped: true, status: 'laeuft' })
    expect(w.events).toEqual([{ type: 'blase', x: START_X, y: BODEN }])
    expect(step(w, level, AUS).events).toEqual([])
  })
  it('sofort beim dritten, wenn noch Herzen da sind; «Nochmal!» setzt nicht zurück', () => {
    const level = bau({ kachel: grube })
    const leer = new Lauf(level, { hearts: 1, patzer: 1 }).bis((s) => s.status === 'leer')
    const w = continueRun(leer.s, level)
    expect([w.patzer, w.blase, w.events]).toEqual([2, false, []])
    const l = new Lauf(level, w).bis((s) => s.hearts === 2)
    expect(l.s).toMatchObject({ patzer: 3, blase: true, helped: true, status: 'laeuft' })
    expect(l.s.events.map((e) => [e.type, e.x >= 8 * 48])).toEqual([
      ['sturz', true],
      ['blase', false],
    ])
  })
  it('auch durch einen Treffer', () => {
    const l = new Lauf(bau({ objekte: [['backofen', 500]] }), { patzer: 2 }).bis((s) => s.hearts === 2)
    expect(l.s.events.map((e) => e.type)).toEqual(['treffer', 'blase'])
    expect(l.s).toMatchObject({ patzer: 3, blase: true, helped: true })
    expect(toResult(l.s, l.level).helped).toBe(true)
  })
  it('der nächste Mensch nimmt die Blase und vergisst die Patzer, «geholfen» bleibt', () => {
    const level = bau({ objekte: [['checkpoint', 400]] })
    for (const start of [BLASE, { patzer: 2 }]) {
      const l = new Lauf(level, start).bis((s) => s.status === 'schmust')
      expect([l.s.patzer, l.s.blase, l.s.helped]).toEqual([0, false, start === BLASE])
    }
  })
})

describe('Mit Rettungsblase', () => {
  it.each([
    ['Abgrund', grube],
    ['Wasser', wasser],
  ])('%s: federt genau einmal mit −1250 zurück, ohne Herzverlust und Sturz', (_, kachel) => {
    const l = new Lauf(bau({ kachel }), { ...BLASE, hearts: 1 })
    l.bis((s) => s.events.some((e) => e.type === 'gerettet'))
    expect(RETTUNG_VY).toBe(-1250)
    expect(l.s.player.vy).toBe(-1250)
    expect(l.s).toMatchObject({ hearts: 1, patzer: 3, blase: true, status: 'laeuft' })
    expect(l.s.player.anim).toBe('sprung')
    l.bis((s) => s.player.onGround)
    expect(l.s.player.y).toBe(BODEN)
    expect(l.s.player.x).toBeGreaterThan(12 * 48)
    expect([l.anzahl('gerettet'), l.anzahl('sturz'), l.anzahl('leer')]).toEqual([1, 0, 0])
  })
  it.each([
    ['Abgrund', 'leer'],
    ['Wasser', 'wasser'],
  ] as const)('%s: kommt auch dicht vor einer Wand hoch', (_, art) => {
    // Rechts von der Lücke liegt der Boden 2 Kacheln höher.
    const kachel = (r: number, c: number) =>
      c >= 12 && r >= 7 ? ('boden' as const) : c >= 8 && r >= 9 ? art : undefined
    const l = new Lauf(bau({ kachel }), { ...BLASE, ...fallend(12 * 48 - 30, 380) })
    l.bis((s) => s.player.onGround)
    expect([l.s.player.y, l.s.hearts]).toEqual([7 * 48, 3])
    expect(l.anzahl('gerettet')).toBe(1)
  })
  it.each([
    ['Abgrund', grube, 572.5],
    ['Wasser', wasser, 448],
  ] as const)('%s: auch beim schnellsten und tiefsten Fall nur einmal', (_, kachel, ab) => {
    for (let y = ab - 15; y < ab; y += 0.5) {
      const l = new Lauf(bau({ kachel, speed: 0 }), {
        ...BLASE,
        player: { x: 480, y, vy: 900, onGround: false },
      })
      expect(l.tick(AUS, 40).anzahl('gerettet'), `y ${y}`).toBe(1)
    }
  })
  it('gibt Pirouette und Segelzeit frei; Loslassen kappt den Schwung nicht', () => {
    const start = {
      ...BLASE,
      ...fallend(480, 560),
      spinUsed: true,
      segelRest: 0,
      ownJump: true,
      chain: 2,
      buffer: 6,
    }
    const l = new Lauf(bau({ kachel: grube }), start).bis((s) => s.player.vy < 0)
    expect(l.s).toMatchObject({
      spinUsed: false,
      segelRest: SEGEL_TICKS,
      ownJump: false,
      chain: 0,
      buffer: 0,
    })
    expect(l.tick().s.player.vy).toBeCloseTo(-1210)
    expect(l.tick(TIPP).tick(HALT).anzahl('pirouette')).toBe(1)
  })
  it('jeder Sprung geht auf volle Höhe, damit auch ein kurzer Tipp über eine Stufe hilft', () => {
    const hoehe = (start: object) => {
      const l = new Lauf(bau(), start).tick(TIPP)
      l.bis((s) => s.player.vy >= 0)
      return BODEN - l.s.player.y
    }
    expect(hoehe(BLASE)).toBeGreaterThanOrEqual(145)
    expect(hoehe({})).toBeLessThan(80)
  })
  it('meldet unter einer niedrigen Decke höchstens alle 20 Ticks eine Rettung', () => {
    const kachel = (r: number, c: number) =>
      c >= 8 && c < 20 ? (r >= 9 ? ('wasser' as const) : r === 7 ? ('boden' as const) : undefined) : undefined
    const l = new Lauf(bau({ kachel }), BLASE)
    const ticks: number[] = []
    let federn = 0
    l.bis((s) => {
      if (s.events.some((e) => e.type === 'gerettet')) ticks.push(s.tick)
      if (s.player.vy === RETTUNG_VY) federn++
      return s.player.x > 21 * 48
    })
    expect(ticks.length).toBeGreaterThan(1)
    expect(federn).toBeGreaterThan(ticks.length)
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBeGreaterThanOrEqual(20)
  })
  it('Treffer kosten kein Herz, machen aber unverwundbar', () => {
    const l = new Lauf(bau({ objekte: [['backofen', 500]] }), { ...BLASE, hearts: 1 })
    l.bis((s) => s.events.some((e) => e.type === 'treffer'))
    expect(l.s).toMatchObject({ hearts: 1, patzer: 3, blase: true, status: 'laeuft' })
    expect(l.s.player.invulnerable).toBe(INVULNERABLE_TICKS)
    expect(l.tick(AUS, 60).anzahl('treffer')).toBe(1)
  })
})

it('Kissen werden von links nummeriert, egal in welcher Reihenfolge sie im Level stehen', () => {
  const objekte = [
    ['kissen', 900],
    ['knochen', 300],
    ['kissen', 400],
    ['kissen', 600, 100],
  ] as ['kissen', number, number?][]
  const l = new Lauf(bau({ objekte }))
  const nummern: SimState['kissen'][] = []
  l.bis((s) => {
    if (nummern.at(-1)?.length !== s.kissen.length) nummern.push(s.kissen)
    return s.player.x > 1000
  })
  expect(nummern).toEqual([[], [0], [0, 2]])
  expect(toResult(l.s, l.level)).toMatchObject({ pillows: 2, kissen: [0, 2] })
})
