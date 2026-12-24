// Prüfungen für Level 1 und 2: hohe Wege, die das Segeln brauchen, und Zeiten zwischen den Menschen.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { LevelDef, SimState } from '../../src/shared/types'
import { solve, spieleBand } from '../../src/sim/bot'
import { DT, GRAVITY, HZ, JUMP_VY, SIZE, TILE } from '../../src/sim/constants'
import { fest } from '../../src/sim/entities'
import { createSim, step } from '../../src/sim/sim'

const LANGE = 400_000
const PROBE = 9999
const HOECHSTENS_SEKUNDEN = 18

/** Eine Krone oder Leine, auf der Ronja nur mit Segeln landet. Spalten und Zeile ab 0. */
export interface HoherWeg {
  name: string
  von: number
  bis: number
  zeile: number
  /** Absprungstelle mit Zeile des Bodens, um den Spielraum zu messen. */
  ab: { spalte: number; zeile: number }
  /**
   * Der Absprung liegt selbst erhöht. Der Bot muss ihn ohne Segeln erreichen; den Flug von dort belegt der Spielraum,
   * denn über flachem Boden füllen gleichwertige Wege seinen Strahl, bevor er segelt.
   */
  ueberAbsprung?: boolean
}
/** Spalten eines Abschnitts mit sicherem Boden: Hier darf kein Segelversuch ein Herz kosten. */
export interface Strecke {
  name: string
  von: number
  bis: number
}

const hatPatzer = (s: SimState) => s.events.some((e) => e.type === 'sturz' || e.type === 'treffer')

/** Steht bei `spalte` auf dem Boden, alle Menschen haben schon geschmust. */
function stehtBei(level: LevelDef, spalte: number, zeile: number): SimState {
  const s = createSim(level)
  return {
    ...s,
    player: { ...s.player, x: spalte * TILE, y: zeile * TILE },
    entities: s.entities.map((e) => (e.kind === 'checkpoint' ? { ...e, phase: 'aktiv' } : e)),
  }
}

/** Springt nach `ab` Ticks, dreht `pirouette` Ticks später und hält dann bis zur Landung. */
function segelflug(level: LevelDef, start: SimState, ab: number, pirouette: number): SimState[] {
  const pfad: SimState[] = []
  let s = start
  for (let i = 0; i < 1500; i++) {
    const pressed = i === ab || i === ab + pirouette
    s = step(s, level, { down: i >= ab && i !== ab + pirouette - 1, pressed })
    pfad.push(s)
    if (hatPatzer(s) || (i > ab + pirouette && s.player.onGround)) break
  }
  return pfad
}

/** Längste Reihe von Pirouetten-Ticks, die bei einem günstigen Absprung zum Ziel führt. */
function spielraum(level: LevelDef, start: SimState, geschafft: (pfad: SimState[]) => boolean): number {
  let bester = 0
  for (let ab = 0; ab <= 60; ab += 6)
    for (let p = 6, reihe = 0; p <= 60; p++) {
      reihe = geschafft(segelflug(level, start, ab, p)) ? reihe + 1 : 0
      bester = Math.max(bester, reihe)
    }
  return bester
}
/** Eine Viertelsekunde für die Pirouette: genug für Kinder. */
const SPIELRAUM = 15

/** Ein einziges Kissen als Ziel für den Bot, so hoch, dass Ronja es nur berührt, wenn sie auf `zeile` steht oder höher ist. */
const mitZiel = (level: LevelDef, spalte: number, zeile: number): LevelDef => ({
  ...level,
  entities: [
    ...level.entities.filter((e) => e.kind !== 'kissen'),
    { id: PROBE, kind: 'kissen', x: spalte * TILE, y: zeile * TILE - 42 },
  ],
})

export function pruefeHoheWege(id: 1 | 2, wege: readonly HoherWeg[]): void {
  const level = LEVELS[id]
  describe.each(wege.map((w) => [w.name, w] as const))('Hoher Weg «%s»', (_, weg) => {
    it(
      'ist mit Segeln zu erreichen, ohne nicht',
      () => {
        const ziel = mitZiel(level, (weg.von + weg.bis + 1) / 2, weg.zeile)
        expect(solve({ ...ziel, kann: [] }, { noHit: true, slack: 0, pillowId: PROBE })).toBeNull()
        if (weg.ueberAbsprung) {
          const { spalte, zeile } = weg.ab
          const davor = { ...mitZiel(level, spalte, zeile), kann: [] }
          expect(solve(davor, { noHit: true, slack: 2, pillowId: PROBE })).not.toBeNull()
        } else expect(solve(ziel, { noHit: true, slack: 0, pillowId: PROBE })).not.toBeNull()
      },
      LANGE,
    )
    it('lässt der Pirouette reichlich Spielraum', () => {
      const start = stehtBei(level, weg.ab.spalte, weg.ab.zeile)
      const oben = (pfad: SimState[]) => {
        const { x, y, onGround } = pfad.at(-1)!.player
        return onGround && y === weg.zeile * TILE && x >= (weg.von - 1) * TILE && x <= (weg.bis + 2) * TILE
      }
      expect(spielraum(level, start, oben)).toBeGreaterThanOrEqual(SPIELRAUM)
      expect(spielraum({ ...level, kann: [] }, start, oben), 'ohne Segeln').toBe(0)
    })
  })
}

/** Flächen über sicherem Boden: jeder Steg und jede Kuppe. Die Halter der Geräte (1 Kachel) zählen nicht. */
export function hoheFlaechen(level: LevelDef): [von: number, bis: number, zeile: number][] {
  const boden = (c: number) => level.tiles.findIndex((z) => fest(z[c]!))
  const liste: [number, number, number][] = []
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < level.width; c++) {
      const hoch = (k: number) =>
        boden(k) >= 0 && (level.tiles[r]![k] === 'einweg' || (boden(k) === r && r <= 9 - 2))
      if (!hoch(c)) continue
      const von = c
      while (hoch(c + 1)) c++
      if (c > von) liste.push([von, c, r])
    }
  return liste
}

/** So viele Ticks nach der Landung bleiben, bevor der nächste Tipp nötig wird. */
const LANDEZEIT = 30

/** Wer auf einer hohen Fläche nichts oder irgendwo einmal tippt, landet sicher und wird eine Sekunde lang nicht getroffen. */
export function pruefeAbgang(id: 1 | 2): void {
  const ganz = LEVELS[id]
  it.each(hoheFlaechen(ganz))(
    'von Spalte %i bis %i, Zeile %i, kommt Ronja sicher weiter',
    (von, bis, zeile) => {
      // Nur was in Reichweite steht, damit es schnell geht. Ein Gerät auf der Fläche selbst ist schon k.o.
      const entities = ganz.entities.filter(
        (e) =>
          e.x > (von - 5) * TILE &&
          e.x < (bis + 30) * TILE &&
          !(e.y === zeile * TILE && e.x < (bis + 1) * TILE),
      )
      const level: LevelDef = { ...ganz, entities }
      const takte = entities.some((e) => e.kind === 'geschirrspueler') ? [0, 60] : [0]
      const fehler: string[] = []
      const schritt = level.speed / HZ
      for (const takt of takte)
        for (const halten of [0, 2, 12, 30, 60, 90])
          // Auch noch nach der Kante: Dort ist der Tipp eine Pirouette, und wer hält, segelt.
          for (let x = von * TILE; x <= (bis + 3) * TILE; x += 3 * schritt) {
            let s = stehtBei(level, von, zeile)
            s = {
              ...s,
              player: { ...s.player, x: Math.min(x, (bis + 1) * TILE) },
              entities: s.entities.map((e) => (e.kind === 'geschirrspueler' ? { ...e, timer: takt } : e)),
            }
            for (let i = 0; i < 20 && s.player.x < x; i++) s = step(s, level, { down: false, pressed: false })
            let danach = -1
            for (let i = 0; i < 600 && danach < HZ && s.status === 'laeuft'; i++) {
              s = step(s, level, { down: i < halten, pressed: halten > 0 && i === 0 })
              const sturz = danach < LANDEZEIT && s.events.some((e) => e.type === 'sturz')
              if (sturz || s.events.some((e) => e.type === 'treffer')) {
                fehler.push(
                  `Tipp bei ${(x / TILE).toFixed(1)}, ${halten} Ticks, Takt ${takt}: ${(s.player.x / TILE).toFixed(1)}`,
                )
                break
              }
              if (danach >= 0) danach++
              else if (s.player.onGround && s.player.y > zeile * TILE) danach = 0
            }
          }
      expect(fehler).toEqual([])
    },
  )
}

/**
 * Jede Lücke im Pflichtweg: Der Weg der Körpermitte braucht höchstens 75 % der vollen Sprungweite, und ein
 * einfacher Sprung ohne Pirouette lässt genug Zeit für den Absprung.
 */
export function pruefePflichtluecken(id: 1 | 2, mindestens: number, anzahl: number): void {
  const level: LevelDef = { ...LEVELS[id], kann: [] }
  // Ohne Geräte, damit nur die Lücke zählt.
  const leer: LevelDef = { ...level, entities: level.entities.filter((e) => e.kind === 'sofa') }
  const laufhoehe = (c: number): number | null => {
    const spalte = level.tiles.map((z) => z[c]!)
    const r = spalte.findIndex(fest)
    if (r >= 0) return r
    const steg = spalte.lastIndexOf('einweg')
    return steg >= 0 ? steg : null
  }
  const luecken: [number, number][] = []
  for (let c = 1; c < level.width; c++) {
    if (laufhoehe(c) !== null) continue
    const kante = c
    while (laufhoehe(c) === null) c++
    luecken.push([kante, c])
  }
  let ticks = 0
  for (let vy = JUMP_VY, y = 0; y <= 0; ticks++) {
    vy += GRAVITY * DT
    y += vy * DT
  }
  const weite = ((ticks - 1) * level.speed * DT) / TILE

  it('findet alle Pflichtlücken', () => expect(luecken).toHaveLength(anzahl))
  it.each(luecken)(`Lücke von Spalte %i bis %i lässt ${mindestens} Ticks für den Absprung`, (kante, ende) => {
    const r = laufhoehe(kante - 1)!
    expect(ende - kante - 1.25).toBeLessThanOrEqual(0.75 * weite)
    let von = kante - 1
    while (von > kante - 8 && laufhoehe(von - 1) === r) von--
    const fenster = [1, 40].map((halten) => {
      let bestes = 0
      let reihe = 0
      let vor = stehtBei(leer, von, r)
      vor = { ...vor, player: { ...vor.player, x: von * TILE + SIZE.ronja[0] / 2 } }
      while (vor.player.onGround || vor.coyote > 0) {
        let s = vor
        for (let i = 0; i < 90; i++) {
          s = step(s, leer, { down: i < halten, pressed: i === 0 })
          if (hatPatzer(s) || s.events.some((e) => e.type === 'sofa') || (i > 0 && s.player.onGround)) break
        }
        const drueben = !hatPatzer(s) && s.player.x > ende * TILE - SIZE.ronja[0] / 2 - 1
        reihe = drueben ? reihe + 1 : 0
        bestes = Math.max(bestes, reihe)
        vor = step(vor, leer, { down: false, pressed: false })
      }
      return bestes
    })
    expect(Math.max(...fenster), `kurz und lang ${fenster}`).toBeGreaterThanOrEqual(mindestens)
  })
}

type Flaeche = Omit<Strecke, 'name'> & { zeile: number }

/**
 * Sofatreppe: Ein einziger Tipp auf dem Stamm, egal wie kurz, trägt Ronja über alle Sofas bis zum Kissen in der
 * Krone. Wer irgendwo sonst einmal tippt, verliert kein Herz und kommt auf dem Boden weiter.
 */
export function pruefeSofatreppe(id: 2, stamm: Flaeche, krone: Flaeche): void {
  const ganz = LEVELS[id]
  // Nur was in Reichweite steht, damit es schnell geht.
  const nah = (e: { x: number }) => e.x > (stamm.von - 5) * TILE && e.x < (krone.bis + 25) * TILE
  const level: LevelDef = { ...ganz, entities: ganz.entities.filter(nah) }
  const HALTEN = [1, 6, 12, 30]
  const TAKTE = [0, 30, 60, 90]

  /** Läuft von links heran, tippt bei x und danach nie mehr, bis sie eine halbe Sekunde auf dem Boden ist. */
  const huepfe = (vorher: SimState, halten: number) => {
    let s = vorher
    let sofas = 0
    let aufKrone = false
    let patzer = false
    let unten = 0
    for (let i = 0; i < 900 && unten <= LANDEZEIT && s.status === 'laeuft'; i++) {
      s = step(s, level, { down: i < halten, pressed: i === 0 && halten > 0 })
      sofas += s.events.filter((e) => e.type === 'sofa').length
      aufKrone ||= s.player.onGround && s.player.y === krone.zeile * TILE
      if (hatPatzer(s)) {
        patzer = true
        break
      }
      // Vor dem Stamm bleibt stehen, wer nicht tippt: auch das ist gefahrlos.
      if (s.player.onGround && s.player.y >= 8 * TILE && i > 0) unten++
    }
    return { sofas, oben: aufKrone && s.pillows > 0, patzer, x: s.player.x }
  }
  /** Zustand je Tick auf dem Weg von Spalte `von` bis `bis` ohne Tippen. */
  const weg = (von: number, zeile: number, bis: number, takt: number): SimState[] => {
    let s = stehtBei(level, von, zeile)
    s = { ...s, entities: s.entities.map((e) => (e.kind === 'geschirrspueler' ? { ...e, timer: takt } : e)) }
    const liste: SimState[] = []
    while (s.player.x < bis * TILE && (liste.length === 0 || s.player.vx !== 0)) {
      liste.push(s)
      s = step(s, level, { down: false, pressed: false })
    }
    return liste
  }

  it('ein Tipp genügt für alle Sofas und das Kissen, mit mindestens 12 Ticks Spielraum am Stück', () => {
    for (const takt of TAKTE) {
      let reihe = 0
      let bestes = 0
      // Alle Haltedauern müssen vom selben Ort aus gelingen: Ein Kind weiss nicht, wie lange es drückt.
      for (const s of weg(stamm.von, stamm.zeile, stamm.bis + 3, takt)) {
        const gut = HALTEN.every((halten) => {
          const { sofas, oben } = huepfe(s, halten)
          return sofas === 3 && oben
        })
        reihe = gut ? reihe + 1 : 0
        bestes = Math.max(bestes, reihe)
      }
      expect(bestes, `Takt ${takt}`).toBeGreaterThanOrEqual(12)
    }
  })

  it('kein einzelner Tipp kostet ein Herz, vor, auf und nach dem Stamm bis unter die Krone', () => {
    const fehler: string[] = []
    for (const takt of TAKTE)
      for (const s of [
        ...weg(stamm.von - 4, 9, stamm.von, takt),
        ...weg(stamm.von, stamm.zeile, krone.bis + 1, takt),
      ])
        for (const halten of [0, ...HALTEN]) {
          const { patzer, x } = huepfe(s, halten)
          if (patzer) fehler.push(`Tipp bei ${s.player.x / TILE}, ${halten} Ticks, Takt ${takt}: ${x / TILE}`)
        }
    expect(fehler).toEqual([])
  })

  it('wer nicht tippt, läuft unten durch', () => {
    const letzter = weg(stamm.von, stamm.zeile, krone.bis + 1, 0).at(-1)!
    expect(letzter.player.x).toBeGreaterThan(krone.bis * TILE)
    expect(letzter.player.y).toBe(9 * TILE)
  })
}

/** Kurze Tipps reichen, um von Spalte `von` über alle Stufen bis Spalte `bis` zu kommen. */
export function pruefeStufen(id: 1 | 2, von: number, bis: number): void {
  const level = LEVELS[id]
  it.each([1, 3, 6])(`Stufen ab Spalte ${von} gelingen mit Tipps von %i Ticks`, (halten) => {
    let s = stehtBei(level, von, 9)
    let taste = 0
    for (let i = 0; i < 300 && s.player.x < bis * TILE; i++) {
      const pressed = i > 0 && taste <= 0 && s.player.onGround && s.player.vx === 0
      if (pressed) taste = halten
      s = step(s, level, { down: taste-- > 0, pressed })
      expect(hatPatzer(s)).toBe(false)
    }
    expect(s.player.x).toBeGreaterThanOrEqual(bis * TILE)
  })
}

/** Spätester Absprung vor dem Ende einer Strecke: Ein Segelflug vom Boden aus endet noch darin. */
const REICHWEITE = 12

/** Wer beim Segeln etwas falsch macht, landet sicher: viele Absprünge, Pirouetten und Haltezeiten. */
export function pruefeSichereStrecken(id: 1 | 2, strecken: readonly Strecke[]): void {
  const level = LEVELS[id]
  it.each(strecken.map((s) => [s.name, s] as const))(
    '«%s» kostet auch bei missglücktem Segeln kein Herz',
    (_, { von, bis }) => {
      const start = stehtBei(level, von + 1, 9)
      for (let ab = 0; ab < ((bis - von - REICHWEITE) * TILE * HZ) / level.speed; ab += 6)
        for (const pirouette of [8, 16, 24, 32, 44])
          for (const halten of [4, 30, 60, 200]) {
            let s = start
            let hilfe = 0
            // Nach dem Ende der Strecke noch bis zur Landung.
            for (let i = 0; (s.player.x < bis * TILE || !s.player.onGround) && i < 1500; i++) {
              // An einer Stufe hilft ein weiterer Sprung, sonst bliebe der Lauf dort stehen.
              const steht = s.player.onGround && s.player.vx === 0 && i > 0
              if (steht) hilfe = 20
              const pressed = i === ab || i === ab + pirouette || steht
              const imSprung = i > ab && i < ab + pirouette - 1
              const segelt = i > ab + pirouette && i < ab + pirouette + halten
              s = step(s, level, { down: pressed || imSprung || segelt || hilfe-- > 0, pressed })
              expect(hatPatzer(s), `ab ${ab}, Pirouette ${pirouette}, halten ${halten}`).toBe(false)
            }
            expect(s.player.x).toBeGreaterThanOrEqual(bis * TILE)
          }
    },
    LANGE,
  )
}

/** Laufzeit von Mensch zu Mensch auf dem Pflichtweg; das Schmusen zählt nicht. */
export function pruefeZeiten(id: 1 | 2): void {
  it(
    `zwischen zwei Menschen liegen höchstens ${HOECHSTENS_SEKUNDEN} Sekunden`,
    () => {
      const level: LevelDef = { ...LEVELS[id], kann: [] }
      const band = solve(level, { noHit: true, slack: 2 })
      expect(band).not.toBeNull()
      const zeiten: number[] = []
      let ticks = 0
      spieleBand(level, band!, createSim(level), (s) => {
        if (s.status !== 'schmust') ticks++
        if (!s.events.some((e) => e.type === 'checkpoint' || e.type === 'ziel')) return
        zeiten.push(ticks / HZ)
        ticks = 0
      })
      expect(zeiten).toHaveLength(level.entities.filter((e) => e.kind === 'checkpoint').length + 1)
      expect(Math.max(...zeiten)).toBeLessThanOrEqual(HOECHSTENS_SEKUNDEN)
    },
    LANGE,
  )
}

/** Dieses Kissen (von links, ab 1) ist nur segelnd zu holen, vom Absprung `ab` aus mit Spielraum. Dass der Bot es holt, prüft pruefung.ts. */
export function pruefeSegelKissen(id: 1 | 2, nummer: number, ab: { spalte: number; zeile: number }): void {
  const level = LEVELS[id]
  const kissen = level.entities.filter((e) => e.kind === 'kissen')[nummer - 1]!
  it(
    `Kissen ${nummer} braucht das Segeln`,
    () => {
      expect(solve({ ...level, kann: [] }, { noHit: true, slack: 0, pillowId: kissen.id })).toBeNull()
    },
    LANGE,
  )
  it(`Kissen ${nummer} lässt der Pirouette reichlich Spielraum`, () => {
    const start = stehtBei(level, ab.spalte, ab.zeile)
    const geholt = (pfad: SimState[]) => pfad.some((s) => s.pillows > 0) && !hatPatzer(pfad.at(-1)!)
    expect(spielraum(level, start, geholt)).toBeGreaterThanOrEqual(SPIELRAUM)
    expect(spielraum({ ...level, kann: [] }, start, geholt), 'ohne Segeln').toBe(0)
  })
}
