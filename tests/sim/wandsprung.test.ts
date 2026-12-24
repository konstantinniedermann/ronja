import { describe, expect, it } from 'vitest'
import { solve, spieleBand } from '../../src/sim/bot'
import { SEGEL_TICKS, TILE, WAND_NACHSICHT } from '../../src/sim/constants'
import { AUS, BODEN, HALT, Lauf, START_X, TIPP, bau, fallend } from './hilfen'
import type { LevelDef, SimState, TileKind } from '../../src/shared/types'

const KANN = ['wandsprung'] as const
const BEIDES = ['segeln', 'wandsprung'] as const
/** Wand ab Spalte 12, Oberkante in Zeile 1: hoch genug, dass sie abstösst. */
const hoch = (r: number, c: number) => (c >= 12 && r >= 1 ? ('boden' as const) : undefined)
const AN_WAND = 12 * TILE - 30
/** Schacht: linke Wand bis Spalte 8, rechte ab Spalte 12, beide ab Zeile 1; kein Boden dazwischen. */
const schacht = (r: number, c: number): TileKind => (r >= 1 && (c <= 8 || c >= 12) ? 'boden' : 'leer')
const AN_LINKS = 9 * TILE + 30
const wand = bau({ kann: KANN, kachel: hoch })
/** Rutscht rechts an der Wand. */
const anWand = (y = 300, vy = 100) => ({ coyote: 0, player: { x: AN_WAND, y, vy, onGround: false } })

describe('Rutschen', () => {
  it('fällt an der Wand höchstens 140 px/s und zeigt die Pose', () => {
    const l = new Lauf(wand, fallend(AN_WAND - 10, 150)).bis((s) => s.wand).tick()
    expect(l.s.player).toMatchObject({ x: AN_WAND, vx: 0, vy: 140, anim: 'wand' })
    expect(l.tick(AUS, 10).s.player.vy).toBe(140)
    l.bis((s) => s.player.onGround)
    expect([l.s.wand, l.s.player.anim, l.s.hearts]).toEqual([false, 'sitz', 3])
  })
  it('nicht im Steigen', () => {
    const l = new Lauf(wand, anWand(300, -400)).tick()
    expect(l.s.player.vy).toBeCloseTo(-360)
    expect(l.s.wand).toBe(false)
  })
  it('nur, wenn die Wand mindestens die halbe Körperhöhe berührt', () => {
    // Wand nur in Zeile 5 (240 bis 288): Berührung = y − 240 von oben, 288 − (y − 44) unten.
    const block = bau({ kann: KANN, kachel: (r, c) => (r === 5 && c >= 12 ? 'boden' : undefined) })
    const vy = (y: number) => new Lauf(block, anWand(y, 300)).tick().s.player.vy
    expect(vy(261)).toBeCloseTo(340)
    expect(vy(262)).toBe(140)
    expect(vy(310)).toBe(140)
    expect(vy(311)).toBeCloseTo(340)
  })
  it('verbraucht gehalten keine Segelzeit', () => {
    const l = new Lauf(bau({ kann: BEIDES, kachel: hoch }), { ...anWand(), spinUsed: true }).tick(HALT, 10)
    expect([l.s.segelRest, l.s.player.anim, l.anzahl('segeln')]).toEqual([SEGEL_TICKS, 'wand', 0])
  })
  it('im Aufwind segelt sie auch an der Wand', () => {
    const level = bau({ kann: BEIDES, kachel: hoch, objekte: [['wind', AN_WAND, 400]] })
    const l = new Lauf(level, { ...anWand(), spinUsed: true }).tick(HALT, 10)
    expect(l.s.player.vy).toBeLessThan(0)
  })
})

describe('Abstossen', () => {
  it('springt mit −760 ab, nach links, und gibt Pirouette und Segeln frei', () => {
    const l = new Lauf(wand, { ...anWand(), spinUsed: true, segelRest: 3, gesegelt: true, chain: 2 })
    l.tick(TIPP)
    expect(l.s.player.vy).toBeCloseTo(-720)
    expect(l.s.player.x).toBeCloseTo(AN_WAND - 4)
    expect(l.s).toMatchObject({
      richtung: -1,
      wand: false,
      spinUsed: false,
      segelRest: SEGEL_TICKS,
      chain: 2,
    })
    expect([l.s.gesegelt, l.s.player.vx, l.s.player.anim]).toEqual([false, -240, 'sprung'])
    expect(l.anzahl('wandsprung')).toBe(1)
    // Loslassen kappt ihn nicht.
    expect(l.tick(AUS, 5).s.player.vy).toBeCloseTo(-520)
    expect(l.tick(TIPP).anzahl('pirouette')).toBe(1)
  })
  it('auch im Steigen, aber nie langsamer als vorher', () => {
    expect(new Lauf(wand, anWand(300, -300)).tick(TIPP).anzahl('wandsprung')).toBe(1)
    const schnell = new Lauf(wand, anWand(400, -1000)).tick(TIPP)
    expect(schnell.anzahl('wandsprung')).toBe(0)
    expect(schnell.s.player.vy).toBeLessThan(-900)
  })
  it('läuft nach der Landung wieder nach rechts', () => {
    const l = new Lauf(wand, anWand()).tick(TIPP).bis((s) => s.player.onGround)
    expect([l.s.richtung, l.s.player.x < AN_WAND]).toEqual([1, true])
    const x = l.s.player.x
    expect(l.tick().s.player.x).toBeCloseTo(x + 4)
  })
  it('links gilt alles spiegelbildlich, dort geht es wieder nach rechts', () => {
    const l = new Lauf(bau({ kann: KANN, kachel: schacht }), anWand()).tick(TIPP)
    l.bis((s) => s.player.x === AN_LINKS, AUS, 60).bis((s) => s.wand)
    l.tick(AUS, 3)
    expect(l.s.player).toMatchObject({ x: AN_LINKS, vx: 0, vy: 140, anim: 'wand' })
    l.tick(TIPP)
    expect([l.s.richtung, l.s.player.x, l.anzahl('wandsprung')]).toEqual([1, AN_LINKS + 4, 2])
  })
  it('von Wand zu Wand gewinnt sie Höhe', () => {
    const l = new Lauf(bau({ kann: KANN, kachel: schacht, speed: 335 }), anWand(400))
    l.tick(TIPP).bis((s) => s.player.x === AN_LINKS)
    l.tick(TIPP).bis((s) => s.player.x === AN_WAND)
    expect(l.s.player.y).toBeLessThan(300)
  })
  it(`geht noch ${WAND_NACHSICHT} Ticks, nachdem sie unten weggerutscht ist`, () => {
    // Die Wand hängt: Unterkante bei Zeile 6.
    const haengt = bau({ kann: KANN, kachel: (r, c) => (r < 6 && c >= 12 ? 'boden' : undefined) })
    const nach = (n: number) => {
      const l = new Lauf(haengt, anWand(250)).bis((s) => s.wand).bis((s) => !s.wand)
      return l.tick(AUS, n - 1).tick(TIPP)
    }
    for (let n = 1; n <= 6; n++) {
      const l = nach(n)
      expect([l.anzahl('wandsprung'), l.s.richtung], `${n} Ticks`).toEqual([1, -1])
      expect(l.s.player.vy, `${n} Ticks`).toBeCloseTo(-720)
      expect(l.tick(AUS, 3).s.player.vy, `${n} Ticks, Kopf frei`).toBeCloseTo(-600)
    }
    expect(nach(7).anzahl('wandsprung')).toBe(0)
  })
  it('die Nachsicht gilt nicht, wenn sie oben über die Wand kommt', () => {
    const stufe = bau({ kann: KANN, kachel: (r, c) => (c >= 12 && r >= 5 ? 'boden' : undefined) })
    const l = new Lauf(stufe, anWand(5 * TILE + 30, -500)).bis((s) => s.player.x > AN_WAND)
    l.tick(TIPP)
    expect([l.anzahl('wandsprung'), l.anzahl('pirouette')]).toEqual([0, 1])
  })
  it('Vorrang: Boden und Nachsicht nach der Kante, dann Wand, dann Pirouette', () => {
    const boden = new Lauf(wand, { player: { x: AN_WAND } }).tick(TIPP)
    expect(boden.ereignisse.map((e) => e.type)).toEqual(['sprung'])
    const nachsicht = new Lauf(wand, { ...anWand(), coyote: 3 }).tick(TIPP)
    expect(nachsicht.ereignisse.map((e) => e.type)).toEqual(['sprung'])
    expect(new Lauf(wand, anWand()).tick(TIPP).ereignisse.map((e) => e.type)).toEqual(['wandsprung'])
  })
  it('ein gemerkter Tipp kurz vor der Wand oder der Landung geht nie verloren', () => {
    const l = new Lauf(wand, { ...fallend(AN_WAND - 14, 200), spinUsed: true }).tick(TIPP).tick(AUS, 6)
    expect(l.anzahl('wandsprung')).toBe(1)
    for (let vor = 1; vor <= 6; vor++) {
      const frei = new Lauf(wand, { ...anWand(380, 140), spinUsed: true }).bis((s) => s.player.onGround)
      const t = new Lauf(wand, { ...anWand(380, 140), spinUsed: true }).tick(AUS, frei.s.tick - vor)
      t.tick(TIPP).tick(AUS, 8)
      expect(t.anzahl('sprung') + t.anzahl('wandsprung'), `${vor} Ticks vorher`).toBe(1)
    }
  })
  it('das Sofa dreht sie nach rechts, ein Gerät nicht: Ohne Tippen geht es nie zurück in den Abgrund', () => {
    const links = { richtung: -1 as const, ...fallend(470, BODEN - 120) }
    const kachel = (r: number, c: number) => (r >= 9 && c < 8 ? ('leer' as const) : undefined)
    const sofa = new Lauf(bau({ kann: KANN, kachel, objekte: [['sofa', 440]] }), links)
    expect(sofa.bis((s) => s.player.vy < 0).anzahl('sofa')).toBe(1)
    expect(sofa.s.richtung).toBe(1)
    expect(sofa.tick(AUS, 120).anzahl('sturz')).toBe(0)
    const geraet = new Lauf(bau({ kann: KANN, objekte: [['waschmaschine', 440]] }), links)
    expect(geraet.bis((s) => s.kos === 1).s.richtung).toBe(-1)
  })
  it('Mensch, Ziel, Sturz und Rettung drehen sie wieder nach rechts', () => {
    const links = { richtung: -1 as const, ...fallend(500, 200) }
    for (const kind of ['checkpoint', 'ziel'] as const) {
      const l = new Lauf(bau({ kann: KANN, objekte: [[kind, 440]] }), links)
      expect(l.bis((s) => s.status === 'schmust').s.richtung).toBe(1)
    }
    const tief = { kann: KANN, kachel: (r: number) => (r >= 9 ? ('leer' as const) : undefined) }
    const sturz = new Lauf(bau(tief), links).bis((s) => s.hearts === 2)
    expect([sturz.s.richtung, sturz.s.player.x]).toEqual([1, START_X])
    const blase = new Lauf(bau(tief), { ...links, blase: true }).bis((s) => s.player.vy < 0)
    expect(blase.s.richtung).toBe(1)
  })
})

describe('Gewöhnliche Stufen', () => {
  const stufe = (hoehe: number, davor: (c: number) => TileKind | undefined = () => undefined) =>
    bau({
      kann: KANN,
      speed: 335,
      kachel: (r, c) => (c >= 14 ? (r >= 9 - hoehe ? 'boden' : 'leer') : r >= 9 ? davor(c) : undefined),
    })
  it('eine Wand bis 2 Kacheln über den Füssen: gerade hinauf und darüber', () => {
    const l = new Lauf(wand, anWand(1 * TILE + 96, 50)).tick(TIPP)
    expect([l.s.richtung, l.s.player.x, l.s.player.vy]).toEqual([1, AN_WAND, -720])
    l.bis((s) => s.player.onGround)
    expect([l.s.player.y, l.s.player.x > AN_WAND, l.anzahl('wandsprung')]).toEqual([TILE, true, 1])
    expect(new Lauf(wand, anWand(1 * TILE + 97, 50)).tick(TIPP).s.richtung).toBe(-1)
  })
  it.each([1, 2])('Stufe von %i Kacheln: kein Tipp wirft sie nach links', (hoehe) => {
    for (let ab = 0; ab < 90; ab += 2)
      for (let zweiter = 1; zweiter < 50; zweiter++) {
        const l = new Lauf(stufe(hoehe)).tick(AUS, ab).tick(TIPP).tick(HALT, zweiter).tick(TIPP)
        for (let i = 0; i < 60; i++) expect(l.tick().s.richtung).toBe(1)
      }
  })
  it.each([
    [1, 3],
    [2, 3],
    [1, 6],
    [2, 6],
  ])('Stufe von %i nach einer Lücke von %i: Ein Tipp macht es nie schlimmer', (hoehe, breite) => {
    const level = stufe(hoehe, (c) => (c >= 14 - breite ? 'leer' : undefined))
    const stuerzt = (l: Lauf) => l.tick(AUS, 100).anzahl('sturz') > 0
    let gerettet = 0
    for (let ab = 0; ab < 90; ab += 2)
      for (let zweiter = 1; zweiter < 60; zweiter++) {
        const l = new Lauf(level).tick(AUS, ab).tick(TIPP).tick(HALT, zweiter)
        const ohne = new Lauf(level, l.s)
        l.tick(TIPP)
        // Nach links geht es höchstens, wenn sie schon unter dem Rand in der Lücke hängt.
        if (ohne.s.richtung === 1 && l.s.richtung === -1) expect(ohne.s.player.y).toBeGreaterThan(BODEN)
        const mitTipp = stuerzt(l)
        const ohneTipp = stuerzt(ohne)
        if (l.anzahl('wandsprung') && !ohneTipp) expect(mitTipp, `ab ${ab}, zweiter ${zweiter}`).toBe(false)
        if (l.anzahl('wandsprung') && ohneTipp && !mitTipp) gerettet++
      }
    expect(gerettet).toBeGreaterThan(0)
  })
})

it('ohne «wandsprung» in kann verhält sich eine Wand genau wie bisher', () => {
  const level = bau({ kachel: hoch })
  const l = new Lauf(level, { ...anWand(200, 100), spinUsed: true })
  let vy = 100
  for (let i = 0; i < 10; i++) {
    vy = Math.min(vy + 40, 900)
    expect(l.tick(AUS).s.player.vy).toBeCloseTo(vy)
    expect([l.s.wand, l.s.player.anim, l.s.player.vx]).toEqual([false, 'fall', 0])
  }
  const t = new Lauf(level, anWand()).tick(TIPP)
  expect(t.ereignisse.map((e) => e.type)).toEqual(['pirouette'])
  expect(t.s.richtung).toBe(1)
})

describe('Wurfgrenze', () => {
  it.each([
    [false, 5],
    [true, 3],
  ])(
    'Blase %s: Dieselbe Stelle wirft sie %i-mal nach links, dann ist die Wand wie ohne Wandsprung',
    (blase, grenze) => {
      let s: SimState = { ...new Lauf(wand).s, blase }
      for (let i = 1; i <= grenze + 2; i++) {
        const l = new Lauf(wand, { ...s, ...anWand() }).tick(TIPP)
        expect([l.anzahl('wandsprung'), l.s.richtung], `Wurf ${i}`).toEqual(i <= grenze ? [1, -1] : [0, 1])
        s = l.bis((z) => z.player.onGround).s
      }
    },
  )
  it('weiter rechts und nach einem Sturz zählt sie neu', () => {
    const voll = { wurfX: AN_WAND, wuerfe: 5 }
    expect(new Lauf(wand, { ...voll, ...anWand() }).tick(TIPP).s.richtung).toBe(1)
    expect(new Lauf(wand, { ...voll, wurfX: AN_WAND - 48, ...anWand() }).tick(TIPP).s.wuerfe).toBe(1)
    const tief = bau({ kann: KANN, kachel: (r) => (r >= 9 ? 'leer' : undefined) })
    const l = new Lauf(tief, { ...voll, ...fallend(500, 400) }).bis((s) => s.hearts === 2)
    expect([l.s.wurfX, l.s.wuerfe]).toEqual([0, 0])
  })
})

describe('Blindes Tippen bleibt nirgends hängen', () => {
  type Kachel = (r: number, c: number) => TileKind | undefined
  const leer = 'leer' as const
  const boden = 'boden' as const
  const levels: [string, LevelDef][] = (
    [
      // Schacht über sicherem Boden, unten offen; darüber je nach Breite Decke oder frei.
      ...[3, 4, 5, 6].map((b): [string, Kachel] => [
        `Schacht ${b} breit, unten offen`,
        (r, c) => ((c === 14 || c === 15 + b) && r >= 1 && r < 7 ? boden : undefined),
      ]),
      [
        'Treppe aus Stufen von 2 Kacheln',
        (r, c) =>
          c >= 12 && c < 40 && r >= 9 - 2 * Math.min(3, Math.floor((c - 5) / 7)) ? boden : undefined,
      ],
      ['hängende Wand allein', (r, c) => (c >= 20 && c < 23 && r < 7 ? boden : undefined)],
      [
        'Schacht über einem Abgrund mit Stufe dahinter',
        (r, c) =>
          c === 14 && r < 6
            ? boden
            : c >= 15 && c < 20 && r >= 9
              ? leer
              : c >= 20 && c < 24 && r >= 7
                ? boden
                : undefined,
      ],
      [
        'zwei Lücken mit Stufen',
        (r, c) =>
          (c >= 12 && c < 16) || (c >= 20 && c < 25)
            ? leer
            : c >= 16 && c < 20 && r >= 7
              ? boden
              : c >= 25 && c < 30 && r >= 8
                ? boden
                : undefined,
      ],
      [
        'Strömung gegen eine Stufe und eine Lücke',
        (r, c) =>
          c >= 10 && c < 16 && r >= 9
            ? 'strom_zurueck'
            : c >= 16 && c < 20
              ? leer
              : c >= 20 && c < 26 && r >= 7
                ? r === 7
                  ? 'strom_zurueck'
                  : boden
                : c >= 26 && c < 32 && r >= 9
                  ? 'strom_vor'
                  : undefined,
      ],
    ] as [string, Kachel][]
  ).map(([name, kachel]) => [
    name,
    bau({
      kann: BEIDES,
      speed: 335,
      kachel,
      objekte: [
        ['schneeball', 6 * TILE],
        ['checkpoint', 45 * TILE],
      ],
    }),
  ])
  it.each(levels)('ohne Blase, ausser sie verliert Herzen: %s', (_, level) => {
    for (const takt of [11, 17, 23, 30, 40, 47, 60])
      for (const halten of [1, 2, 3, 4])
        for (let versatz = 0; versatz < takt; versatz += 3) {
          const l = new Lauf(level)
          for (let i = versatz; l.s.status !== 'schmust' && l.s.hearts === 3 && i < 60 * 60; i++)
            l.tick({ down: i % takt < halten, pressed: i % takt === 0 })
          const ende = l.s.status === 'schmust' || l.s.hearts < 3
          expect(ende, `Takt ${takt}, halten ${halten}, Versatz ${versatz}, x ${l.s.player.x}`).toBe(true)
        }
  })
  it.each(levels)('mit Blase: %s', (_, level) => {
    let laengster = 0
    for (const takt of [17, 30, 40, 47, 60])
      for (const halten of [1, 10, 25].filter((h) => h < takt))
        for (let versatz = 0; versatz < takt; versatz += 3) {
          const l: SimState = { ...new Lauf(level).s, blase: true, patzer: 3, helped: true, noHit: false }
          const lauf = new Lauf(level, l)
          for (let i = versatz; lauf.s.status !== 'schmust' && i < 60 * 60; i++)
            lauf.tick({ down: i % takt < halten, pressed: i % takt === 0 })
          expect(lauf.s.status, `Takt ${takt}, halten ${halten}, Versatz ${versatz}`).toBe('schmust')
          laengster = Math.max(laengster, lauf.s.tick)
        }
    expect(laengster / 60).toBeLessThan(30)
  })
})

describe('Bot', () => {
  const ohne = (l: LevelDef): LevelDef => ({ ...l, kann: [] })
  /** Mauer (Spalte 25 und 26) bis Zeile `top`, davor ein Schacht mit hängender linker Wand. */
  const mauer = (top: number) =>
    bau({
      kann: BEIDES,
      speed: 335,
      kachel: (r, c) =>
        c >= 25 && c < 27 && r >= top ? 'boden' : c === 20 && r >= top && r < 7 ? 'boden' : undefined,
      objekte: [['ziel', 45 * TILE]],
    })
  it.each([0, 2])(
    'findet mit slack %i über eine Mauer, die zwei Wandsprünge braucht',
    (slack) => {
      const level = mauer(2)
      expect(solve(ohne(level), { noHit: true, slack: 0 })).toBeNull()
      const band = solve(level, { noHit: true, slack })
      expect(band).not.toBeNull()
      let spruenge = 0
      const ende = spieleBand(level, band!, undefined, (s) => {
        if (s.events.some((e) => e.type === 'wandsprung')) spruenge++
      })
      expect(ende).toMatchObject({ status: 'ziel', noHit: true })
      expect(spruenge).toBeGreaterThanOrEqual(2)
    },
    60_000,
  )
  it('holt ein Kissen oben im Schacht, obwohl unten durch der Weg frei ist', () => {
    const level = bau({
      kann: BEIDES,
      speed: 335,
      kachel: (r, c) => ((c === 20 || c === 25) && r >= 2 && r < 7 ? 'boden' : undefined),
      objekte: [
        ['kissen', 25.5 * TILE, 2 * TILE],
        ['ziel', 45 * TILE],
      ],
    })
    const ziel = { noHit: true, slack: 0, pillowId: 0 }
    expect(solve(ohne(level), ziel)).toBeNull()
    const band = solve(level, ziel)
    expect(band).not.toBeNull()
    expect(spieleBand(level, band!).kissen).toEqual([0])
  })
})
