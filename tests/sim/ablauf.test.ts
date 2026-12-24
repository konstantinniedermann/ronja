import { describe, expect, it } from 'vitest'
import { continueRun, createSim, step, toResult } from '../../src/sim/sim'
import type { EntityKind, SimState } from '../../src/shared/types'
import { AUS, BODEN, HALT, Lauf, START_X, TIPP, bau, einfrieren, fallend } from './hilfen'

const grube = (r: number, c: number) => (r >= 9 && c >= 20 && c < 40 ? ('leer' as const) : undefined)

describe('Sturz', () => {
  it('kostet ein Herz und setzt an den Checkpoint; Gesammeltes und Besiegtes bleibt', () => {
    const level = bau({
      objekte: [
        ['checkpoint', 300],
        ['knochen', 400],
        ['kissen', 450],
        ['backofen', 700],
        ['tumbler', 1950],
        ['tumbler', 1250, 7 * 48],
      ],
      kachel: (r, c) => (r === 7 && c > 20 && c < 40 ? 'einweg' : grube(r, c)),
    })
    const start = new Lauf(level).bis((s) => s.pillows === 1)
    // Von oben auf den Backofen, dann in die Grube.
    let l = new Lauf(level, { ...start.s, ...fallend(680, BODEN - 80) }).bis((s) => s.kos === 1)
    l = new Lauf(level, { ...l.s, ...fallend(1100, BODEN + 40) }).tick()
    expect(l.s.entities[5]!.x).toBeLessThan(1250)
    l.bis((s) => s.events.some((e) => e.type === 'sturz'))
    expect(l.s.entities[5]).toEqual(createSim(level).entities[5])
    expect(l.s.hearts).toBe(2)
    expect(l.s.noHit).toBe(false)
    expect(l.s.status).toBe('laeuft')
    expect([l.s.player.x, l.s.player.y]).toEqual([300, BODEN])
    expect([l.s.bones, l.s.pillows, l.s.kos]).toEqual([1, 1, 1])
    expect(l.s.entities.map((e) => e.alive)).toEqual([true, false, false, false, true, true])
    l.tick(AUS, 30)
    expect(l.anzahl('checkpoint')).toBe(0)
  })
  it('Wasser zählt als Sturz', () => {
    const l = new Lauf(bau({ kachel: (r, c) => (r >= 9 && c >= 8 ? 'wasser' : undefined) }))
    l.bis((s) => s.hearts === 2)
    expect(l.anzahl('sturz')).toBe(1)
    expect(l.s.player.x).toBe(START_X)
  })
})

describe('Checkpoint', () => {
  it.each([
    [2, 3],
    [3, 3],
  ])('60 Ticks schmusen, Zeit steht, nur einmal; aus %i Herzen werden %i', (vorher, nachher) => {
    const l = new Lauf(bau({ objekte: [['checkpoint', 400]] }), { hearts: vorher })
    l.bis((s) => s.status === 'schmust')
    const zeit = l.s.timeMs
    let n = 0
    while (l.s.status === 'schmust') {
      expect(l.s.timeMs).toBe(zeit)
      expect(l.s.player.anim).toBe('schmusen')
      n++
      l.tick()
    }
    expect(n).toBe(60)
    expect(l.s.hearts).toBe(nachher)
    l.tick(AUS, 100)
    expect(l.anzahl('checkpoint')).toBe(1)
    expect(l.s.timeMs).toBeGreaterThan(zeit)
  })
  it('zählt auch, wenn Ronja darüber springt', () => {
    const l = new Lauf(bau({ objekte: [['checkpoint', 300]] }), fallend(240, 200)).tick(AUS, 5)
    expect(l.s.status).toBe('schmust')
    l.bis((s) => s.status === 'laeuft')
    expect([l.s.player.x, l.s.player.y]).toEqual([300, BODEN])
  })
  it.each(['checkpoint', 'ziel'] as const)('%s gewinnt gegen einen Treffer im selben Tick', (kind) => {
    const halb = kind === 'ziel' ? 72 : 24
    const objekte: [EntityKind, number][] = [
      ['backofen', 400],
      [kind, 400 - 30 + halb],
    ]
    const allein = new Lauf(bau({ objekte: objekte.slice(0, 1) })).bis((s) => s.hearts === 2)
    const l = new Lauf(bau({ objekte })).bis((s) => s.status === 'schmust')
    expect(l.s.tick).toBe(allein.s.tick)
    l.tick(AUS, 100)
    expect(l.s.hearts).toBe(3)
    expect(l.s.noHit).toBe(true)
  })
})

it.each(['checkpoint', 'ziel'] as const)('%s gewinnt gegen einen Sturz im selben Tick', (kind) => {
  const kachel = (r: number) => (r >= 9 ? ('wasser' as const) : undefined)
  const start = fallend(300, BODEN + 14)
  expect(new Lauf(bau({ kachel }), start).tick().anzahl('sturz')).toBe(1)
  const l = new Lauf(bau({ kachel, objekte: [[kind, 300]] }), start).tick()
  expect(l.s.status).toBe('schmust')
  expect([l.s.hearts, l.s.noHit, l.anzahl('sturz')]).toEqual([3, true, 0])
})

it('nach dem Schmusen bleibt immer Zeit zum Reagieren, wo auch immer das Gerät steht', () => {
  for (const speed of [240, 360]) {
    for (let abstand = 100; abstand <= 480; abstand += 10) {
      // Verschiedene Anläufe, damit der Backofen in jeder Phase angetroffen wird.
      for (let x = 400; x < 900; x += 20) {
        const objekte: [EntityKind, number][] = [
          ['checkpoint', 1000],
          ['backofen', 1000 + abstand],
        ]
        const l = new Lauf(bau({ objekte, speed }), { player: { x } })
        l.bis((s) => s.status === 'schmust').bis((s) => s.status === 'laeuft')
        expect(l.tick(AUS, 45).s.hearts).toBe(3)
      }
    }
  }
})

it('Ziel: erst schmusen, dann Status ziel; die Zeit steht ab Berührung, im Resultat ganzzahlig', () => {
  const level = bau({
    objekte: [
      ['knochen', 300],
      ['ziel', 700],
    ],
  })
  const l = new Lauf(level).bis((s) => s.status === 'schmust')
  const zeit = l.s.timeMs
  l.bis((s) => s.status === 'ziel').tick(TIPP, 20)
  expect(l.s.status).toBe('ziel')
  expect(l.s.timeMs).toBe(zeit)
  expect(l.anzahl('ziel')).toBe(1)
  expect(toResult(l.s, level)).toEqual({
    level: 1,
    timeMs: Math.round(zeit),
    bones: 1,
    pillows: 0,
    kissen: [],
    kos: 0,
    serie: 0,
    hearts: 3,
    noHit: true,
    helped: false,
  })
})

it.each(['Treffer', 'Sturz'])('%s mit letztem Herz: leer, dann weiter mit 3 Herzen', (art) => {
  const level = bau(art === 'Sturz' ? { kachel: grube } : { objekte: [['backofen', 500]] })
  const l = new Lauf(level, { hearts: 1 }).bis((s) => s.status === 'leer')
  expect(l.s.hearts).toBe(0)
  expect(l.anzahl('leer')).toBe(1)
  const ort = l.s.player
  expect(l.tick(TIPP, 10).s.player).toEqual(ort)
  expect(l.anzahl('leer')).toBe(1)
  const w = continueRun(l.s, level)
  expect(w).toMatchObject({ status: 'laeuft', hearts: 3, helped: true, noHit: false, events: [] })
  expect(w.player.x).toBe(START_X)
  expect(step(w, level, AUS).player.x).toBeGreaterThan(START_X)
})

describe('Hinweise', () => {
  const hinweis = (waitForTap: boolean, fromX = 300) => [{ fromX, textKey: 'tippen', waitForTap }]
  it('waitForTap hält alles an, bis getippt wird; der Tipp ist ein normaler Sprung', () => {
    const l = new Lauf(bau({ hints: hinweis(true), objekte: [['waschmaschine', 900]] }))
    l.bis((s) => s.status === 'wartet')
    expect(l.s.hintsDone).toEqual([0])
    const { player, timeMs, entities } = l.s
    l.tick(HALT, 200)
    expect(l.s.status).toBe('wartet')
    expect([l.s.player.x, l.s.player.y, l.s.timeMs]).toEqual([player.x, player.y, timeMs])
    expect(l.s.entities).toBe(entities)
    l.tick(TIPP)
    expect(l.s.status).toBe('laeuft')
    expect(l.anzahl('sprung')).toBe(1)
  })
  it.each([
    ['hoch', 200],
    ['knapp über dem Boden', BODEN - 10],
  ])('mitten in der Luft (%s) löst der Tipp die Pirouette aus', (_, y) => {
    const l = new Lauf(bau({ hints: hinweis(true) }), fallend(298, y)).tick()
    expect(l.s.status).toBe('wartet')
    const hoehe = l.s.player.y
    expect(l.tick(AUS, 50).s.player.y).toBe(hoehe)
    l.tick(TIPP)
    expect(l.anzahl('pirouette')).toBe(1)
    expect(l.s.status).toBe('laeuft')
  })
  it('ohne waitForTap läuft das Spiel weiter', () => {
    const l = new Lauf(bau({ hints: hinweis(false) })).bis((s) => s.player.x > 320)
    expect(l.s.hintsDone).toEqual([0])
    expect(l.s.status).toBe('laeuft')
  })
  it('zwei wartende Hinweise am selben Ort kommen nacheinander', () => {
    const hints = [...hinweis(true, 299), ...hinweis(true, 300)]
    const l = new Lauf(bau({ hints })).bis((s) => s.status === 'wartet')
    expect(l.s.hintsDone).toEqual([0])
    l.tick(TIPP)
    expect(l.s.status).toBe('wartet')
    expect(l.s.hintsDone).toEqual([0, 1])
  })
  it('kommt nach einem Sturz nochmals', () => {
    const l = new Lauf(bau({ hints: hinweis(true, 850), kachel: grube })).bis((s) => s.status === 'wartet')
    l.tick(TIPP).bis((s) => s.hearts === 2)
    expect(l.s.hintsDone).toEqual([])
    l.bis((s) => s.status === 'wartet')
    expect(l.s.hintsDone).toEqual([0])
  })
})

const ARTEN: EntityKind[] = [
  'knochen',
  'waschmaschine',
  'knochen',
  'tumbler',
  'plattform',
  'geschirrspueler',
  'kissen',
  'backofen',
  'sofa',
  'checkpoint',
]
const viele = () =>
  bau({
    objekte: Array.from({ length: 80 }, (_, i): [EntityKind, number, number] => {
      const kind = ARTEN[i % ARTEN.length]!
      return [kind, 500 + i * 100, kind === 'plattform' ? BODEN - 70 : BODEN]
    }),
    kachel: (r, c) => (r >= 9 && c % 23 === 22 ? 'leer' : undefined),
  })
/** Wiederholbare, bunte Eingabefolge. */
const eingabe = (i: number) => ({ down: i % 37 < 12, pressed: i % 37 === 0 || i % 111 === 20 })

it('3000 Ticks mit gleicher Eingabe ergeben zweimal denselben Zustand', () => {
  const level = einfrieren(viele())
  const spiele = () => {
    let s = createSim(level)
    for (let i = 0; i < 3000; i++) {
      s = step(s, level, eingabe(i))
      if (s.status === 'leer') s = continueRun(s, level)
    }
    return s
  }
  const a = spiele()
  expect(a).toEqual(spiele())
  expect(a.kos + a.bones).toBeGreaterThan(3)
})

it('unveränderte Objekte werden geteilt statt kopiert', () => {
  const level = viele()
  const a = createSim(level)
  const b = step(a, level, AUS)
  expect(b.entities.filter((e, i) => e !== a.entities[i]).length).toBeLessThan(15)
})

it('ein Tick kostet bei 80 Objekten im Mittel höchstens 10 µs', () => {
  const level = viele()
  const messen = (n: number) => {
    let s: SimState = createSim(level)
    // Rechenzeit dieses Prozesses statt Wanduhr: Fremde Last auf dem Rechner zählt nicht mit.
    const t = process.cpuUsage()
    for (let i = 0; i < n; i++) {
      s = step(s, level, eingabe(i))
      if (s.status === 'leer') s = continueRun(s, level)
      if (s.player.x > 9000) s = createSim(level)
    }
    const { user, system } = process.cpuUsage(t)
    return (user + system) / n
  }
  messen(20_000)
  const us = Math.min(...Array.from({ length: 6 }, () => messen(20_000)))
  console.info(`step: ${us.toFixed(2)} µs`)
  // CI-Rechner sind langsamer.
  expect(us).toBeLessThanOrEqual(process.env.CI ? 50 : 10)
})
