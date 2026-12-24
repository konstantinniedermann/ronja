import { describe, expect, it } from 'vitest'
import type { TileKind } from '../../src/shared/types'
import { AUS, BODEN, HALT, Lauf, START_X, TIPP, bau, fallend } from './hilfen'

const abKante =
  (rand: TileKind = 'boden') =>
  (r: number, c: number): TileKind | undefined =>
    r < 9 ? undefined : c >= 8 && c < 30 ? 'leer' : c < 8 ? rand : undefined

describe('Sprung', () => {
  it('gehalten erreicht 145 bis 155 px', () => {
    const l = new Lauf(bau()).tick(TIPP)
    l.bis((s) => s.player.vy >= 0, HALT)
    expect(BODEN - l.s.player.y).toBeGreaterThanOrEqual(145)
    expect(BODEN - l.s.player.y).toBeLessThanOrEqual(155)
  })
  it('nach 3 Ticks losgelassen bleibt unter 80 px, aber über 48', () => {
    const l = new Lauf(bau()).tick(TIPP).tick(HALT, 2)
    l.bis((s) => s.player.vy >= 0)
    expect(BODEN - l.s.player.y).toBeLessThan(80)
    expect(BODEN - l.s.player.y).toBeGreaterThanOrEqual(48)
  })
  it('spät losgelassen kappt sofort auf −350', () => {
    const l = new Lauf(bau()).tick(TIPP).tick(HALT, 7)
    expect(l.s.player.vy).toBeLessThan(-350)
    expect(l.tick().s.player.vy).toBeCloseTo(-310)
  })
  it('ohne neuen Tipp springt ein gehaltener Finger nicht', () => {
    const l = new Lauf(bau()).tick(HALT, 30)
    expect(l.s.player.onGround).toBe(true)
  })
})

describe('Nachsicht nach der Kante', () => {
  // Die Kante ist der Tick, nach dem Ronja erstmals keinen Boden mehr hat.
  const nachKante = (ticks: number, rand?: TileKind) =>
    new Lauf(bau({ kachel: abKante(rand) }))
      .bis((s) => !s.player.onGround)
      .tick(AUS, ticks - 1)
      .tick(TIPP)
  it('Tipp 6 Ticks nach der Kante springt', () => {
    const l = nachKante(6)
    expect(l.anzahl('sprung')).toBe(1)
    expect(l.s.player.vy).toBeLessThan(-800)
  })
  it('nach 7 Ticks nicht mehr', () => {
    expect(nachKante(7).anzahl('sprung')).toBe(0)
  })
  it('auf Eis schon nach 1 Tick nicht', () => {
    expect(nachKante(1, 'eis').anzahl('sprung')).toBe(0)
  })
  it('auf Eis selbst springt sie normal', () => {
    const l = new Lauf(bau({ kachel: (r) => (r >= 9 ? 'eis' : undefined) })).tick(AUS, 5).tick(TIPP)
    expect(l.anzahl('sprung')).toBe(1)
  })
  it('gilt auch über Wasser', () => {
    const l = new Lauf(bau({ kachel: (r, c) => (r >= 9 && c >= 8 && c < 30 ? 'wasser' : undefined) }))
    l.bis((s) => !s.player.onGround)
      .tick(AUS, 5)
      .tick(TIPP)
    expect(l.anzahl('sturz')).toBe(0)
    expect(l.anzahl('sprung')).toBe(1)
  })
})

describe('Tipp-Puffer', () => {
  const start = () => fallend(START_X, BODEN - 160)
  const landung = () => new Lauf(bau(), start()).bis((s) => s.player.onGround).s.tick
  it('Tipp 6 Ticks vor der Landung wird zum Sprung von mindestens 48 px, keine Pirouette', () => {
    const l = new Lauf(bau(), start()).tick(AUS, landung() - 7).tick(TIPP)
    expect(l.anzahl('pirouette')).toBe(0)
    l.tick(AUS, 6)
    expect(l.s.player.onGround).toBe(true)
    l.tick()
    expect(l.anzahl('sprung')).toBe(1)
    l.bis((s) => s.player.vy >= 0)
    expect(BODEN - l.s.player.y).toBeGreaterThanOrEqual(48)
  })
  it('7 Ticks vorher ist es eine Pirouette', () => {
    const l = new Lauf(bau(), start()).tick(AUS, landung() - 8).tick(TIPP)
    expect(l.anzahl('pirouette')).toBe(1)
  })
})

describe('Pirouette', () => {
  it('geht genau einmal pro Sprung und hebt auf vy ≤ −396', () => {
    const l = new Lauf(bau()).tick(TIPP)
    l.bis((s) => s.player.vy > 0, HALT)
    l.tick(TIPP)
    expect(l.s.player.vy).toBeLessThanOrEqual(-396 + 1e-9)
    l.tick(AUS, 5).tick(TIPP)
    expect(l.anzahl('pirouette')).toBe(1)
    l.bis((s) => s.player.onGround)
      .tick(TIPP)
      .tick(HALT, 10)
      .tick(TIPP)
    expect(l.anzahl('pirouette')).toBe(2)
  })
  it('dauert 27 Ticks', () => {
    const l = new Lauf(bau()).tick(TIPP).tick(HALT, 10).tick(TIPP)
    let n = 0
    while (l.s.player.anim === 'pirouette') {
      n++
      l.tick(HALT)
    }
    expect(n).toBe(27)
    expect(l.s.player.onGround).toBe(false)
  })
  it('früh ausgelöst trägt sie rund 236 px hoch und wird nicht gekappt', () => {
    const l = new Lauf(bau()).tick(TIPP).tick(TIPP)
    l.bis((s) => s.player.vy >= 0)
    expect(Math.round(BODEN - l.s.player.y)).toBe(236)
  })
})

describe('Gelände', () => {
  const wand = bau({ kachel: (r, c) => (r >= 7 && c >= 8 ? 'boden' : undefined) })
  it('vor der Wand steht Ronja ohne Herzverlust und kommt aus dem Stand über 2 Kacheln', () => {
    const l = new Lauf(wand).tick(AUS, 120)
    expect(l.s.player.x).toBe(8 * 48 - 30)
    expect(l.s.player.vx).toBe(0)
    expect(l.s.hearts).toBe(3)
    l.tick(TIPP).bis((s) => s.player.onGround, HALT)
    expect(l.s.player.y).toBe(7 * 48)
    expect(l.s.player.x).toBeGreaterThan(8 * 48 - 30)
    expect(l.s.player.vx).toBe(240)
  })
  it.each([1, 2])('aus dem Stand vor einer Stufe von %i geht auch ein kurzer Tipp auf volle Höhe', (hoch) => {
    const level = bau({ kachel: (r, c) => (r >= 9 - hoch && c >= 8 ? 'boden' : undefined) })
    for (const halten of [1, 2, 4]) {
      const l = new Lauf(level).tick(AUS, 120).tick(TIPP)
      l.tick(HALT, halten - 1).bis((s) => s.player.vy >= 0)
      expect(BODEN - l.s.player.y).toBeGreaterThan(140)
      expect(l.bis((s) => s.player.onGround).s.player.y).toBe(BODEN - hoch * 48)
    }
  })
  it('gilt nur im Stand: Im Laufen und gleich nach dem Schmusen kappt Loslassen wie immer', () => {
    const hoehe = (l: Lauf) => BODEN - l.tick(TIPP).bis((s) => s.player.vy >= 0).s.player.y
    expect(hoehe(new Lauf(wand, { player: { x: 8 * 48 - 100 } }))).toBeLessThan(80)
    const mensch = new Lauf(bau({ objekte: [['checkpoint', 260]] })).bis((s) => s.status === 'schmust')
    expect(hoehe(mensch.bis((s) => s.status === 'laeuft'))).toBeLessThan(80)
  })
  it('stösst sich den Kopf an festem Boden', () => {
    const l = new Lauf(bau({ kachel: (r) => (r === 6 ? 'boden' : undefined) })).tick(TIPP)
    l.bis((s) => s.player.vy >= 0, HALT)
    expect(l.s.player.y).toBe(7 * 48 + 44)
  })
  it('Einweg-Plattform ist von unten durchlässig und trägt von oben', () => {
    const l = new Lauf(bau({ kachel: (r) => (r === 7 ? 'einweg' : undefined) })).tick(TIPP)
    l.bis((s) => s.player.onGround, HALT)
    expect(l.s.player.y).toBe(7 * 48)
    expect(l.tick(AUS, 20).s.player.y).toBe(7 * 48)
  })
  it('bewegte Plattform trägt Ronja mit', () => {
    const level = bau({
      objekte: [['plattform', 700, 300]],
      kachel: (r) => (r >= 9 ? 'leer' : undefined),
    })
    const l = new Lauf(level, fallend(640, 270)).bis((s) => s.player.onGround)
    expect(l.s.player.y).toBe(276)
    const vorher = l.s
    l.tick()
    const plattform = l.s.entities[0]!.x - vorher.entities[0]!.x
    expect(plattform).toBeGreaterThan(1)
    expect(l.s.player.x - vorher.player.x).toBeCloseTo(4 + plattform)
    expect(l.s.player.onGround).toBe(true)
  })
  it('bewegte Plattform pendelt ±96 px in 180 Ticks', () => {
    const l = new Lauf(bau({ objekte: [['plattform', 700, 200]], speed: 0 }))
    const xs: number[] = []
    for (let i = 0; i < 180; i++) xs.push(l.tick().s.entities[0]!.x)
    expect(Math.max(...xs)).toBeCloseTo(796, 1)
    expect(Math.min(...xs)).toBeCloseTo(604, 1)
    expect(xs.at(-1)).toBe(700)
  })
  it('Sofa schleudert auch ohne Finger über 200 px hoch', () => {
    const l = new Lauf(bau({ objekte: [['sofa', 260]] }), fallend(220, 340))
    l.bis((s) => s.events.some((e) => e.type === 'sofa'))
    expect(l.hoehe()).toBeGreaterThan(200)
  })
})
