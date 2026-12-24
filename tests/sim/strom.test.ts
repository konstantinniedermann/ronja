import { describe, expect, it } from 'vitest'
import { laufzeit, loese, spieleBand } from '../../src/sim/bot'
import { TILE } from '../../src/sim/constants'
import { stromGegenprobe } from '../levels/pruefung'
import { AUS, BODEN, HALT, Lauf, TIPP, bau, fallend } from './hilfen'
import { createSim } from '../../src/sim/sim'
import type { LevelDef, TileKind } from '../../src/shared/types'

/** Grundtempo der Testlevels in px je Tick. */
const SCHRITT = 240 / 60
/** Strömung ab Spalte 8, bis Spalte `bis` (ohne), sonst normaler Boden. */
const strom = (art: TileKind, bis = 200) =>
  bau({ kachel: (r, c) => (r >= 9 && c >= 8 && c < bis ? art : undefined) })
const AB = 8 * TILE

describe('Strömung', () => {
  it.each([
    ['strom_vor', 1.4],
    ['strom_zurueck', 0.7],
  ] as const)('%s trägt wie Boden und ändert das Tempo × %f', (art, faktor) => {
    const l = new Lauf(strom(art), { player: { x: AB + 100 } }).tick()
    expect([l.s.schub, l.s.player.onGround, l.s.player.y]).toEqual([faktor, true, BODEN])
    const x = l.s.player.x
    l.tick()
    expect(l.s.player.x - x).toBeCloseTo(SCHRITT * faktor)
    expect(l.s.player.vx).toBeCloseTo(240 * faktor)
    expect(l.tick(AUS, 60).s.hearts).toBe(3)
  })
  it('gilt erst, wenn keine normale Bodenkachel mehr unter Ronja ist', () => {
    const l = new Lauf(strom('strom_vor')).bis((s) => s.schub !== 1)
    expect(l.s.player.x - 30).toBeGreaterThanOrEqual(AB)
    expect(l.s.player.x - 30).toBeLessThan(AB + SCHRITT)
    const raus = new Lauf(strom('strom_vor', 14), { player: { x: AB + 60 }, schub: 1.4 })
    raus.bis((s) => s.schub === 1)
    expect(raus.s.player.x + 30).toBeGreaterThan(14 * TILE)
    expect(raus.s.player.x + 30).toBeLessThan(14 * TILE + 6)
  })
  it('zwischen Strömung und Gegenströmung gilt das normale Tempo', () => {
    const level = bau({
      kachel: (r, c) => (r >= 9 ? (c < 12 ? 'strom_vor' : 'strom_zurueck') : undefined),
    })
    expect(new Lauf(level, { player: { x: 12 * TILE } }).tick().s.schub).toBe(1)
  })
  it.each([
    ['strom_vor', 1.4],
    ['strom_zurueck', 0.7],
  ] as const)('%s: das Tempo beim Absprung gilt bis zur Landung', (art, faktor) => {
    // Der Strom endet kurz nach dem Absprung, gelandet wird auf normalem Boden.
    const l = new Lauf(strom(art, 11), { player: { x: AB + 60 }, schub: faktor }).tick(TIPP)
    while (!l.s.player.onGround) {
      expect(l.s.schub).toBe(faktor)
      const x = l.s.player.x
      l.tick(HALT)
      expect(l.s.player.x - x).toBeCloseTo(SCHRITT * faktor)
    }
    expect(l.s.schub).toBe(1)
  })
  it('bleibt beim Abprall vom Sofa und nach der Kante', () => {
    const sofa = new Lauf(bau({ objekte: [['sofa', 440]] }), { ...fallend(400, 340), schub: 1.4 })
    expect(sofa.bis((s) => s.player.vy < 0).s.schub).toBe(1.4)
    const kante = new Lauf(
      bau({ kachel: (r, c) => (r >= 9 ? (c < 12 ? 'strom_vor' : 'leer') : undefined) }),
      { player: { x: 11 * TILE }, schub: 1.4 },
    ).bis((s) => !s.player.onGround)
    expect(kante.tick(AUS, 3).s.schub).toBe(1.4)
    // Die Nachsicht nach der Kante gilt wie sonst.
    expect(kante.tick(TIPP).anzahl('sprung')).toBe(1)
  })
  it('Sturz und Mensch setzen das Tempo zurück', () => {
    const sturz = new Lauf(
      bau({ kachel: (r, c) => (r >= 9 ? (c < 12 ? 'strom_vor' : 'leer') : undefined) }),
      { player: { x: 11 * TILE } },
    )
    // Der Start liegt selbst im Strom; im Tick des Sturzes gilt trotzdem 1.
    expect(sturz.bis((s) => s.hearts === 2).s.schub).toBe(1)
    const mensch = new Lauf(bau({ objekte: [['checkpoint', 500]] }), { ...fallend(400, 200), schub: 1.4 })
    expect(mensch.bis((s) => s.status === 'schmust').s.schub).toBe(1)
  })
  it('der gepufferte Tipp kurz vor der Landung bleibt auch bei anderem Tempo ein Sprung', () => {
    const l = new Lauf(strom('strom_vor'), { ...fallend(AB + 200, BODEN - 30), schub: 1.4 }).tick(TIPP)
    expect(l.tick(AUS, 8).ereignisse.map((e) => e.type)).toEqual(['landung', 'sprung'])
  })
})

describe('Laufzeit über eine Stufe', () => {
  /** Zustand am Boden bei x auf Höhe y. */
  const steht = (level: LevelDef, x: number, y: number, schub: number) =>
    new Lauf(level, { player: { x, y }, schub }).s
  const kante = 12 * TILE
  it('hinauf in die Strömung: Es zählt der Boden, auf dem der vordere Lauf steht', () => {
    const level = bau({
      kachel: (r, c) => (c >= 12 && r >= 8 ? (r === 8 ? 'strom_vor' : 'boden') : undefined),
    })
    const hinten = steht(level, kante - 30, BODEN, 1)
    const vorn = steht(level, kante + 30, 8 * TILE, 1.4)
    // Ein Schritt mit dem eigenen Tempo, der Rest im Strom.
    expect(laufzeit(level, hinten, vorn)).toBeCloseTo(1 + (60 - SCHRITT) / (SCHRITT * 1.4))
    expect(laufzeit(level, vorn, hinten)).toBeCloseTo(-1 - (60 - SCHRITT) / (SCHRITT * 1.4))
  })
  it('hinunter aus der Strömung: Sie gilt bis zur Kante, danach der untere Boden', () => {
    const level = bau({
      kachel: (r, c) => (c < 12 && r >= 8 ? (r === 8 ? 'strom_zurueck' : 'boden') : undefined),
    })
    const hinten = steht(level, kante, 8 * TILE, 0.7)
    const vorn = steht(level, kante + 58, BODEN, 1)
    const oben = Math.ceil(30 / (SCHRITT * 0.7))
    expect(laufzeit(level, hinten, vorn)).toBeCloseTo(oben + (58 - oben * SCHRITT * 0.7) / SCHRITT)
  })
})

describe('Bot in der Strömung', () => {
  // Strom, dann eine Lücke, die nur mit dem richtigen Tempo passt.
  const mit = (art: TileKind, breite: number) =>
    bau({
      kachel: (r, c) =>
        r < 9 ? undefined : c >= 10 && c < 26 ? art : c >= 26 && c < 26 + breite ? 'leer' : undefined,
      objekte: [['ziel', 50 * TILE]],
    })
  it('nutzt den Schwung für eine Lücke, die sonst zu breit ist', () => {
    // 7 Kacheln gehen mit der Pirouette noch, mit slack 4 aber nur im Strom.
    const ziel = { noHit: true, slack: 4 }
    expect(loese(mit('boden', 8), ziel)).toBeNull()
    const loesung = loese(mit('strom_vor', 8), ziel)
    expect(loesung).not.toBeNull()
    expect(spieleBand(mit('strom_vor', 8), loesung!.band).status).toBe('ziel')
  })
  it.each([
    ['strom_vor', 6],
    ['strom_zurueck', 3],
  ] as const)('%s: jeder Tipp kommt wirklich um slack Ticks zu früh und zu spät', (art, breite) => {
    const slack = 4
    const level = mit(art, breite)
    const loesung = loese(level, { noHit: true, slack })!
    const imStrom = loesung.tipps.filter((t) => t.x > 12 * TILE && t.x < 27.5 * TILE)
    expect(imStrom.length).toBeGreaterThan(0)
    for (const t of imStrom) {
      expect(Math.abs(t.versatz[1]! + slack)).toBeLessThan(1)
      expect(Math.abs(t.versatz[2]! - slack)).toBeLessThan(1)
    }
    expect(stromGegenprobe(level, loesung.band, createSim(level), slack)).toEqual({
      abschnitte: 1,
      fehler: [],
    })
    // Gegenprobe ohne den Bot: das ganze Band im Strom um ±slack Ticks verschoben.
    const start = { player: { x: 12 * TILE }, schub: art === 'strom_vor' ? 1.4 : 0.7 }
    const abStrom = new Lauf(level, start).s
    const band = loese({ ...level, start: { x: 12 * TILE, y: BODEN } }, { noHit: true, slack })!.band
    for (const n of [-slack, 0, slack]) {
      const v = n < 0 ? band.slice(-n) : [...Array<boolean>(n).fill(false), ...band]
      const ende = spieleBand(level, [...v, ...Array<boolean>(200).fill(false)], abStrom)
      expect([ende.status, ende.noHit], `Versatz ${n}`).toEqual(['ziel', true])
    }
  })
  it('die Gegenprobe der Leveltests findet ein zu knappes Band in jedem Stromabschnitt', () => {
    // Zwei Ströme, je mit einer Lücke von 8 Kacheln: im Takt knapp zu schaffen.
    const level = bau({
      kachel: (r, c) => {
        const k = c >= 40 ? c - 30 : c
        return r < 9 ? undefined : k >= 10 && k < 26 ? 'strom_vor' : k >= 26 && k < 34 ? 'leer' : undefined
      },
      objekte: [['ziel', 80 * TILE]],
    })
    const { band } = loese(level, { noHit: true, slack: 0 })!
    const { abschnitte, fehler } = stromGegenprobe(level, band, createSim(level), 20)
    expect(abschnitte).toBe(2)
    expect(fehler.length).toBeGreaterThanOrEqual(2)
  })
})
