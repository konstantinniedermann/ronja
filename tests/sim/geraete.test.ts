import { describe, expect, it } from 'vitest'
import type { EntityKind } from '../../src/shared/types'
import { AUS, BODEN, HALT, Lauf, START_X, TIPP, bau, fallend } from './hilfen'

const spin = { spinTicks: 27, spinUsed: true, coyote: 0 }
const phase = (l: Lauf) => l.s.entities[0]!.phase

describe('Treffer und k.o.', () => {
  it.each(['waschmaschine', 'tumbler', 'geschirrspueler', 'backofen'] as EntityKind[])(
    '%s von oben: k.o. und Abprall ohne Finger',
    (kind) => {
      const l = new Lauf(bau({ objekte: [[kind, 260]] }), fallend(230, BODEN - 80))
      l.bis((s) => s.kos === 1, AUS, 30)
      expect(l.s.player.vy).toBeLessThanOrEqual(-580)
      expect(l.tick().s.player.vy).toBeCloseTo(-580)
      expect(l.s.hearts).toBe(3)
      expect(l.s.entities[0]!.alive).toBe(false)
    },
  )
  it('seitlich: ein Herz weniger und 90 Ticks unverwundbar', () => {
    const objekte: [EntityKind, number][] = [
      ['backofen', 300],
      ['backofen', 420],
    ]
    const l = new Lauf(bau({ objekte })).bis((s) => s.hearts === 2)
    expect(l.s.noHit).toBe(false)
    expect(l.s.player.invulnerable).toBe(90)
    l.tick(AUS, 89)
    expect(l.s.player.invulnerable).toBe(1)
    expect(l.s.hearts).toBe(2)
    expect(l.s.player.x).toBeGreaterThan(450)
  })
  it('nach 90 Ticks trifft es wieder', () => {
    const wand = bau({
      objekte: [['backofen', 354]],
      kachel: (r, c) => (r >= 7 && c >= 8 ? 'boden' : undefined),
    })
    const l = new Lauf(wand).bis((s) => s.hearts === 2)
    const t = l.s.tick
    l.bis((s) => s.hearts === 1)
    expect(l.s.tick - t).toBe(91)
  })
  it('in der Pirouette: k.o. auch von der Seite', () => {
    const l = new Lauf(bau({ objekte: [['waschmaschine', 265]] }), {
      ...spin,
      player: { y: BODEN - 20, vy: -100, onGround: false },
    }).tick(AUS, 5)
    expect(l.s.kos).toBe(1)
    expect(l.s.hearts).toBe(3)
  })
  it('drei k.o. ohne Bodenkontakt geben Serie 3, mit Landung dazwischen 0', () => {
    const reihe = (abstand: number) =>
      bau({ objekte: [0, 1, 2].map((i): [EntityKind, number] => ['backofen', 260 + i * abstand]) })
    const a = new Lauf(reihe(125), fallend(240, BODEN - 80)).bis((s) => s.kos === 3, AUS, 200)
    expect(a.anzahl('landung')).toBe(0)
    expect(a.s.serie).toBe(3)
    expect(a.s.chain).toBe(3)
    expect(a.bis((s) => s.player.onGround).s.chain).toBe(0)

    // Dazwischen am Boden: jedes Mal frisch von oben angesetzt.
    let b = new Lauf(reihe(500), fallend(240, BODEN - 80)).bis((s) => s.kos === 1)
    for (const i of [1, 2]) {
      b.bis((s) => s.player.onGround)
      const oben = fallend(240 + i * 500, BODEN - 80)
      b = new Lauf(b.level, { ...b.s, ...oben }).bis((s) => s.kos === i + 1, AUS, 30)
    }
    expect(b.s.serie).toBe(0)
  })
  it('zwei Geräte dicht nebeneinander: der Abprall trifft nicht am Nachbarn', () => {
    const objekte: [EntityKind, number][] = [
      ['backofen', 260],
      ['backofen', 322],
    ]
    const l = new Lauf(bau({ objekte }), fallend(235, BODEN - 80)).tick(AUS, 30)
    expect(l.s.kos).toBeGreaterThanOrEqual(1)
    expect(l.s.hearts).toBe(3)
  })
})

it('im 2 Kacheln hohen Gang wirft ein k.o. Ronja nicht zurück', () => {
  let kos = 0
  for (const kind of ['geschirrspueler', 'tumbler', 'waschmaschine', 'backofen'] as const) {
    const level = bau({ objekte: [[kind, 620]], kachel: (r, c) => (r === 6 && c >= 3 ? 'boden' : undefined) })
    for (let t = 1; t < 100; t += 3) {
      const l = new Lauf(level).tick(AUS, t).tick(TIPP)
      for (let i = t; i < 130; i++) {
        const vorher = l.s
        l.tick(HALT)
        expect(l.s.player.x).toBeGreaterThanOrEqual(vorher.player.x)
        if (l.s.kos === vorher.kos) continue
        kos++
        expect(l.s.player.vy).toBe(-620)
        expect(l.s.player.y).toBeGreaterThanOrEqual(7 * 48 + 44)
        expect(l.tick(HALT).s.player.vx).toBe(240)
      }
    }
  }
  expect(kos).toBeGreaterThan(10)
})

it('Sofa und Gerät zugleich in der Pirouette: Die Reihenfolge der Objekte ist egal', () => {
  const objekte: [EntityKind, number][] = [
    ['sofa', 300],
    ['backofen', 385],
  ]
  for (const o of [objekte, objekte.toReversed()]) {
    const l = new Lauf(bau({ objekte: o }), { ...fallend(326, BODEN - 50), ...spin })
    l.bis((s) => s.events.some((e) => e.type === 'sofa'), AUS, 3)
    expect([l.s.hearts, l.s.kos, l.s.player.vy]).toEqual([3, 1, -1050])
  }
})

describe('Verhalten', () => {
  it('Waschmaschine hüpft alle 90 Ticks 48 px hoch, 30 Ticks lang', () => {
    const l = new Lauf(bau({ objekte: [['waschmaschine', 900]], speed: 0 }))
    const ys: number[] = []
    for (let i = 0; i < 180; i++) ys.push(l.tick().s.entities[0]!.y)
    expect(Math.min(...ys)).toBeCloseTo(BODEN - 48)
    expect(ys.filter((y) => y < BODEN)).toHaveLength(2 * 29)
    expect(ys.slice(0, 90)).toEqual(ys.slice(90))
  })
  it('Tumbler rollt erst unter 672 px mit 80 px/s entgegen und hält vor der Lücke', () => {
    const kachel = (r: number, c: number) => (r >= 9 && c === 14 ? ('leer' as const) : undefined)
    const fern = new Lauf(bau({ objekte: [['tumbler', START_X + 672]], speed: 0, kachel })).tick(AUS, 60)
    expect(fern.s.entities[0]!.x).toBe(START_X + 672)
    const nah = new Lauf(bau({ objekte: [['tumbler', START_X + 671]], speed: 0, kachel })).tick(AUS, 60)
    expect(nah.s.entities[0]!.x).toBeCloseTo(START_X + 671 - 80)
    nah.tick(AUS, 600)
    expect(nah.s.entities[0]!.x).toBeGreaterThanOrEqual(15 * 48 + 28)
    expect(nah.s.entities[0]!.x).toBeLessThan(15 * 48 + 30)
  })
  it('Geschirrspüler: 60 zu, 60 offen; die offene Klappe trifft auch von oben, das Gerät geht immer k.o.', () => {
    const level = bau({ objekte: [['geschirrspueler', 500]], speed: 0 })
    const l = new Lauf(level).tick(AUS, 59)
    expect(phase(l)).toBe('ruhe')
    expect(phase(l.tick())).toBe('aktiv')
    expect(phase(l.tick(AUS, 59))).toBe('aktiv')
    expect(phase(l.tick())).toBe('ruhe')

    const objekt = (phase: 'ruhe' | 'aktiv') => [
      { ...l.s.entities[0]!, phase, timer: phase === 'aktiv' ? 60 : 0 },
    ]
    const aufKlappe = fallend(500 - 28 - 45, BODEN - 30)
    expect(new Lauf(level, { ...aufKlappe, entities: objekt('aktiv') }).tick(AUS, 10).s.hearts).toBe(2)
    expect(new Lauf(level, { ...aufKlappe, entities: objekt('ruhe') }).tick(AUS, 10).s.hearts).toBe(3)
    // Mitten aufs Gerät und auf dessen Kante über der Klappe.
    for (const x of [500, 450]) {
      const offen = new Lauf(level, { ...fallend(x, BODEN - 80), entities: objekt('aktiv') }).tick(AUS, 10)
      expect([offen.s.hearts, offen.s.kos]).toEqual([3, 1])
    }
    const wirbel = new Lauf(level, { ...aufKlappe, ...spin, entities: objekt('aktiv') }).tick(AUS, 10)
    expect([wirbel.s.hearts, wirbel.s.kos]).toEqual([3, 1])
  })
  it('Backofen: 20 Ticks Warnung, dann 45 aktiv; nur aktiv trifft der Hitzestoss', () => {
    const x = START_X + 30 + 30 + 60 // Die Hitze reicht bis zu Ronja, das Gerät selbst nicht.
    const l = new Lauf(bau({ objekte: [['backofen', x]], speed: 0 }))
    const phasen: string[] = []
    for (let i = 0; i < 120; i++) {
      phasen.push(phase(l.tick()))
      expect(l.s.hearts).toBe(phasen.includes('aktiv') ? 2 : 3)
    }
    const zahl = (p: string) => phasen.filter((q) => q === p).length
    expect([zahl('ruhe'), zahl('warnung'), zahl('aktiv')]).toEqual([55, 20, 45])
    const an = phasen.indexOf('aktiv')
    expect(phasen.slice(an - 20, an).every((p) => p === 'warnung')).toBe(true)
  })
})
