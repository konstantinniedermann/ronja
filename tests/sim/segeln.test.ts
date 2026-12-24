import { describe, expect, it } from 'vitest'
import { solve, spieleBand } from '../../src/sim/bot'
import { SEGEL_FALL, SEGEL_TICKS, SIZE, SPIN_TICKS, TILE, WIND_STEIGT } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'
import { AUS, BODEN, HALT, Lauf, TIPP, bau, fallend } from './hilfen'
import type { EntityKind, LevelDef, SimState } from '../../src/shared/types'

const KANN = ['segeln'] as const
/** Kein Boden, damit der Flug lange dauert. */
const luft = (r: number) => (r >= 9 ? ('leer' as const) : undefined)
/** Fällt nach verbrauchter Pirouette mit 300 px/s. */
const nachPirouette = (y: number, x = 400) => ({ ...fallend(x, y), spinUsed: true })
const segelt = (s: SimState) => s.player.anim === 'segeln'

describe('Segeln', () => {
  const level = bau({ kann: KANN, kachel: luft })

  it('bremst gehalten sofort auf 110 px/s und zeigt die Pose', () => {
    const l = new Lauf(level, nachPirouette(100)).tick(HALT)
    expect(l.s.player.vy).toBe(110)
    expect(SEGEL_FALL).toBe(110)
    expect(l.s.player.anim).toBe('segeln')
  })
  it('hält genau 50 Ticks je Flug, danach fällt sie normal', () => {
    const l = new Lauf(level, nachPirouette(50))
    for (let i = 1; i <= 50; i++) {
      expect(l.tick(HALT).s.player.vy).toBe(110)
      expect(l.s.segelRest).toBe(50 - i)
    }
    l.tick(HALT)
    expect(l.s.player.vy).toBeCloseTo(150)
    expect([l.s.player.anim, l.s.segelRest]).toEqual(['fall', 0])
  })
  it('lässt sich aufteilen: Loslassen fällt normal und verbraucht nichts', () => {
    const l = new Lauf(level, nachPirouette(50)).tick(HALT, 10).tick(AUS, 3)
    expect(l.s.player.vy).toBeCloseTo(230)
    expect([l.s.segelRest, l.s.player.anim]).toEqual([40, 'fall'])
    l.tick(HALT)
    expect([l.s.player.vy, l.s.segelRest]).toEqual([110, 39])
    expect(l.anzahl('segeln')).toBe(1)
  })
  it('beginnt erst nach der Pirouette und erst im Fallen', () => {
    const l = new Lauf(bau({ kann: KANN })).tick(TIPP).tick(HALT, 3).tick(TIPP)
    const ab = l.s.tick
    l.bis((s) => segelt(s) || s.segelRest < SEGEL_TICKS, HALT, 100)
    expect(l.s.tick - ab).toBeGreaterThanOrEqual(SPIN_TICKS)
    expect(l.s.player.vy).toBeGreaterThan(0)
    expect(l.anzahl('segeln')).toBe(1)
  })
  it('gilt nicht ohne Pirouette, nicht während ihr und nicht im Steigen', () => {
    const start = nachPirouette(100)
    expect(new Lauf(level, { ...start, spinUsed: false }).tick(HALT).s.player.vy).toBeCloseTo(340)
    expect(new Lauf(level, { ...start, spinTicks: 5 }).tick(HALT).s.player.vy).toBeCloseTo(324)
    const steigt = new Lauf(level, { ...start, player: { ...start.player, vy: -200 } }).tick(HALT)
    expect(steigt.s.player.vy).toBeCloseTo(-160)
    expect(steigt.s.segelRest).toBe(SEGEL_TICKS)
  })
  it('die Landung füllt auf und gibt das Ereignis wieder frei', () => {
    const l = new Lauf(bau({ kann: KANN }), nachPirouette(BODEN - 40)).tick(HALT, 5)
    expect(l.s.segelRest).toBe(45)
    l.bis((s) => s.player.onGround, HALT)
    expect([l.s.segelRest, l.s.player.anim]).toEqual([SEGEL_TICKS, 'lauf'])
    l.tick(TIPP).tick(HALT, 3).tick(TIPP).bis(segelt, HALT)
    expect(l.anzahl('segeln')).toBe(2)
  })
  it.each(['sofa', 'waschmaschine'] as const)(
    'der Abprall von %s füllt auf und beendet das Segeln',
    (kind) => {
      const l = new Lauf(bau({ kann: KANN, objekte: [[kind, 440]] }), {
        ...nachPirouette(BODEN - 100),
        segelRest: 40,
      })
      l.bis((s) => s.player.vy < 0, HALT)
      expect(l.anzahl(kind === 'sofa' ? 'sofa' : 'ko')).toBe(1)
      expect([l.s.segelRest, l.s.spinUsed, l.s.player.anim]).toEqual([SEGEL_TICKS, false, 'sprung'])
    },
  )
  it('nach einem Sturz ist die Segelzeit wieder voll', () => {
    const l = new Lauf(level, { ...nachPirouette(500), segelRest: 3 }).bis((s) => s.hearts === 2)
    expect(l.s.segelRest).toBe(SEGEL_TICKS)
  })
})

describe('Ein Tipp kurz vor der Landung bleibt ein Sprung', () => {
  /** Sprung, Pirouette, dann ein Tipp `vor` Ticks vor der Landung. */
  const sprung = (level: LevelDef, vor: number, halten: number) => {
    const bisPirouette = () => new Lauf(level).tick(TIPP).tick(HALT, 6).tick(TIPP)
    const frei = bisPirouette().bis((s) => s.player.onGround)
    const l = bisPirouette()
    l.tick(AUS, frei.s.tick - l.s.tick - vor)
    l.tick(TIPP)
      .tick(HALT, halten - 1)
      .tick(AUS, 12)
    return [l.anzahl('sprung'), l.anzahl('segeln')]
  }
  const wind = [200, 400, 600].map((x): [EntityKind, number] => ['wind', x])
  for (const [ort, objekte] of [
    ['ohne Wind', []],
    ['im Aufwind', wind],
  ] as const)
    for (const halten of [2, 4, 10])
      it.each([1, 2, 3, 4, 5, 6])(`${ort}, ${halten} Ticks gehalten, %i Ticks davor`, (vor) => {
        expect(sprung(bau({ kann: KANN, objekte: [...objekte] }), vor, halten)).toEqual([2, 0])
      })
  it('hoch in der Luft segelt ein neuer Tipp, sobald er nicht mehr als Sprung zählt', () => {
    const l = new Lauf(bau({ kann: KANN, kachel: luft }), nachPirouette(50)).tick(TIPP)
    l.tick(HALT, 6)
    expect(l.s.player.vy).toBeGreaterThan(300)
    l.tick(HALT)
    expect(l.s.player.vy).toBe(110)
  })
})

describe('Aufwind', () => {
  const level = bau({ kann: KANN, kachel: luft, objekte: [['wind', 440, 400]] })

  it('hat 144 × 288 px und schadet nie', () => {
    expect(SIZE.wind).toEqual([144, 288])
    const l = new Lauf(bau({ kann: KANN, objekte: [['wind', 440]] })).tick(AUS, 120)
    expect([l.s.hearts, l.s.noHit, l.s.entities[0]!.alive, l.s.player.x]).toEqual([3, true, true, 680])
  })
  it('hebt gehalten mit 1800 px/s² bis −300 px/s und füllt die Segelzeit', () => {
    const l = new Lauf(level, { ...nachPirouette(350), segelRest: 0 }).tick(HALT)
    expect(l.s.player.vy).toBeCloseTo(110 - 30)
    expect([l.s.segelRest, l.s.player.anim]).toEqual([SEGEL_TICKS, 'segeln'])
    for (let vy = 50; vy >= -300; vy -= 30) expect(l.tick(HALT).s.player.vy).toBeCloseTo(vy)
    l.tick(HALT, 2)
    expect(l.s.player.vy).toBe(WIND_STEIGT)
    expect([l.s.segelRest, l.s.player.anim, l.anzahl('segeln')]).toEqual([SEGEL_TICKS, 'segeln', 1])
  })
  it('gilt auch im Steigen und bremst Schnelleres nur mit der Schwerkraft', () => {
    const mit = (vy: number) =>
      new Lauf(level, { ...nachPirouette(300), player: { x: 440, y: 300, vy, onGround: false } }).tick(HALT).s
        .player.vy
    expect(mit(-100)).toBeCloseTo(-130)
    expect(mit(-600)).toBeCloseTo(-560)
    expect(mit(-310)).toBe(-300)
  })
  it('ist wirkungslos ohne Taste, ohne Pirouette und ausserhalb', () => {
    expect(new Lauf(level, nachPirouette(300)).tick(AUS).s.player.vy).toBeCloseTo(340)
    expect(new Lauf(level, fallend(400, 300)).tick(HALT).s.player.vy).toBeCloseTo(340)
    expect(new Lauf(level, nachPirouette(300, 700)).tick(HALT).s.player.vy).toBe(110)
    expect(new Lauf(level, { ...nachPirouette(300, 700), segelRest: 0 }).tick(HALT).s.player.vy).toBeCloseTo(
      340,
    )
  })
  it('meldet das Segeln auch dann nur einmal je Flug, wenn sie im Wind neu ansetzt', () => {
    const l = new Lauf(level, nachPirouette(300)).tick(HALT, 4).tick(AUS, 2).tick(HALT, 4)
    expect(l.anzahl('segeln')).toBe(1)
  })
})

it('ohne «segeln» in kann ändern Halten und Aufwind nichts', () => {
  const objekte = [['wind', 440, 400]] as ['wind', number, number][]
  const gehalten = new Lauf(bau({ kachel: luft, objekte }), nachPirouette(100))
  const los = new Lauf(bau({ kachel: luft }), nachPirouette(100))
  for (let i = 0; i < 25; i++) {
    expect(gehalten.tick(HALT).s.player).toEqual(los.tick(AUS).s.player)
    expect(gehalten.s.segelRest).toBe(SEGEL_TICKS)
  }
  expect(gehalten.anzahl('segeln')).toBe(0)
})

describe('Bot', () => {
  const ohne = (l: LevelDef): LevelDef => ({ ...l, kann: [] })
  it('segelt über eine Lücke, die ohne Segeln zu breit ist', () => {
    const level = bau({
      kann: KANN,
      kachel: (r, c) => (r >= 9 && c >= 20 && c < 30 ? 'leer' : undefined),
      objekte: [['ziel', 45 * TILE]],
    })
    expect(solve(ohne(level), { noHit: true, slack: 0 })).toBeNull()
    const band = solve(level, { noHit: true, slack: 2 })
    expect(band).not.toBeNull()
    expect(spieleBand(level, band!)).toMatchObject({ status: 'ziel', noHit: true })
  })
  it('findet durch den Aufwind ein Kissen, das sonst zu hoch hängt', () => {
    const level = bau({
      kann: KANN,
      objekte: [
        ['wind', 25 * TILE],
        ['kissen', 28 * TILE, 2 * TILE],
        ['ziel', 45 * TILE],
      ],
    })
    const ziel = { noHit: true, slack: 0, pillowId: 1 }
    expect(solve(ohne(level), ziel)).toBeNull()
    expect(solve({ ...level, entities: level.entities.filter((e) => e.kind !== 'wind') }, ziel)).toBeNull()
    const band = solve(level, ziel)
    expect(band).not.toBeNull()
    expect(spieleBand(level, band!).kissen).toEqual([0])
  })
})

it('gleiche Eingaben mit Segeln und Wind ergeben denselben Zustand', () => {
  const level = bau({ kann: KANN, objekte: [500, 900, 1300, 1700].map((x) => ['wind', x]) })
  const spiele = () => {
    let s = createSim(level)
    for (let i = 0; i < 600; i++)
      s = step(s, level, { down: i % 50 < 45, pressed: i % 50 === 0 || i % 50 === 8 })
    return s
  }
  expect(spiele()).toEqual(spiele())
})
