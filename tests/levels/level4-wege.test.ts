// Was nur das Dorf verspricht: die Lehrstelle, sichere Wände, hohe Wege mit Kissen und kurze Etappen.
import { describe, expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import type { LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint, loese, solve, spieleBand } from '../../src/sim/bot'
import { HZ, ROWS, SIZE, TILE } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import { createSim, step } from '../../src/sim/sim'

const LANGE = 400_000
const pflicht: LevelDef = { ...level, kann: [] }
const checkpoints = level.entities.filter((e) => e.kind === 'checkpoint')
const kissen = level.entities.filter((e) => e.kind === 'kissen')
const anfaenge = [createSim(level), ...checkpoints.map((c) => amCheckpoint(level, c.id))]
const HALB = SIZE.ronja[0] / 2

/** Wände, die höher als eine Stufe sind: Spalte und oberste bis unterste Zeile, links davon ist frei. */
function hoheWaende(): { c: number; oben: number; unten: number }[] {
  const waende: { c: number; oben: number; unten: number }[] = []
  for (let c = 1; c < level.width; c++)
    for (let r = 0; r < ROWS; r++) {
      if (!fest(kachel(level, r, c)) || fest(kachel(level, r, c - 1))) continue
      const oben = r
      while (r + 1 < ROWS && fest(kachel(level, r + 1, c)) && !fest(kachel(level, r + 1, c - 1))) r++
      if (r - oben >= 3 && r < ROWS - 1) waende.push({ c, oben, unten: r })
    }
  return waende
}

describe('Dorf: Lehrstelle', () => {
  const hinweis = level.hints.find((h) => h.textKey === 'wandsprung')!
  const erste = Math.min(...hoheWaende().map((w) => w.c)) * TILE

  it('Tschiggi und der Hinweis kommen vor der ersten hohen Wand', () => {
    expect(level.lehrer?.name).toBe('tschiggi')
    expect(level.lehrer!.x).toBeLessThan(erste)
    expect(erste - level.lehrer!.x).toBeLessThan(10 * TILE)
    expect(erste - hinweis.fromX).toBeGreaterThan(level.speed)
  })

  it('wer gar nicht tippt, läuft unter dem Schacht durch', () => {
    let s = anfaenge[1]!
    const bis = erste + 15 * TILE
    for (let i = 0; i < 10 * HZ && s.player.x < bis; i++) s = step(s, level, { down: false, pressed: false })
    expect(s.player.x).toBeGreaterThanOrEqual(bis)
    expect(s.noHit).toBe(true)
  })
})

it('kein Wandsprung wirft Ronja in einen Abgrund', () => {
  const waende = hoheWaende()
  expect(waende.length).toBeGreaterThanOrEqual(6)
  for (const { c, oben, unten } of waende)
    for (let y = oben * TILE + SIZE.ronja[1]; y <= (unten + 1) * TILE + 20; y += 12)
      // Danach nichts mehr, eine Pirouette oder ein Segelflug zurück.
      for (const [tipp, halten] of [
        [0, 0],
        [10, 1],
        [20, 80],
      ] as const) {
        const s0 = createSim(level)
        let s: SimState = {
          ...s0,
          coyote: 0,
          player: { ...s0.player, x: c * TILE - HALB, y, vy: 100, onGround: false },
        }
        let gestuerzt = false
        for (let i = 0; i < 300 && !(i > 0 && s.player.onGround) && !gestuerzt; i++) {
          const down = i === 0 || (halten > 0 && i >= tipp && i < tipp + halten)
          s = step(s, level, { down, pressed: i === 0 || (halten > 0 && i === tipp) })
          gestuerzt = s.events.some((e) => e.type === 'sturz')
        }
        expect(gestuerzt, `Wand in Spalte ${c}, Höhe ${y}, Pirouette nach ${tipp}`).toBe(false)
      }
})

/** Nur die Etappe mit diesem Kissen: Ein vergeblicher Suchlauf dauert so lange, wie das Level breit ist. */
function etappe(kissenId: number, kann: LevelDef['kann']): LevelDef {
  const x = level.entities.find((e) => e.id === kissenId)!.x
  const start = checkpoints.filter((c) => c.x < x).at(-1)!
  const ende = checkpoints.find((c) => c.x > x)!
  const von = Math.floor(start.x / TILE)
  const bis = Math.ceil(ende.x / TILE) + 3
  return {
    ...level,
    kann,
    hints: [],
    width: bis - von,
    tiles: level.tiles.map((zeile) => zeile.slice(von, bis)),
    start: { x: start.x - von * TILE, y: start.y },
    entities: level.entities
      .filter((e) => e.x > start.x && e.x < bis * TILE)
      .map((e) => ({ ...e, x: e.x - von * TILE })),
  }
}

describe('Dorf: hohe Wege', () => {
  const ziel = (i: number) => ({ noHit: true, slack: 0, pillowId: kissen[i]!.id })
  const gezaehlt = new Map<number, { wandsprung: number; segeln: number }>()
  const zaehle = (i: number) => {
    const schon = gezaehlt.get(i)
    if (schon) return schon
    const davor = checkpoints.filter((c) => c.x < kissen[i]!.x).at(-1)!
    const anzahl = { wandsprung: 0, segeln: 0 }
    const band = solve(level, ziel(i))
    expect(band).not.toBeNull()
    spieleBand(level, band!, amCheckpoint(level, davor.id), (s) => {
      for (const e of s.events) if (e.type === 'wandsprung' || e.type === 'segeln') anzahl[e.type]++
    })
    gezaehlt.set(i, anzahl)
    return anzahl
  }

  it.each([0, 2])(
    'Kissen %i liegt auf den Dächern und braucht den Wandsprung',
    (i) => {
      const { id } = kissen[i]!
      // Gegenprobe: Im Ausschnitt ist es mit allen Fähigkeiten zu holen.
      expect(solve(etappe(id, level.kann), ziel(i))).not.toBeNull()
      expect(solve(etappe(id, []), ziel(i))).toBeNull()
      expect(solve(etappe(id, ['segeln']), ziel(i))).toBeNull()
      expect(zaehle(i).wandsprung).toBeGreaterThanOrEqual(2)
    },
    LANGE,
  )

  it(
    'das letzte Kissen braucht Segeln und Wandsprung zusammen',
    () => {
      expect(solve(etappe(kissen[2]!.id, ['wandsprung']), ziel(2))).toBeNull()
      expect(zaehle(2).segeln).toBeGreaterThanOrEqual(1)
    },
    LANGE,
  )

  it(
    'das mittlere Kissen geht ohne Fähigkeit',
    () => {
      expect(solve(pflicht, ziel(1))).not.toBeNull()
    },
    LANGE,
  )
})

it(
  'zwischen zwei Menschen liegen höchstens 18 Sekunden',
  () => {
    const band = loese(pflicht, { noHit: true, slack: 2 })!.band
    const zeiten = [0]
    spieleBand(pflicht, band, undefined, (s) => {
      if (s.events.some((e) => e.type === 'checkpoint' || e.type === 'ziel')) zeiten.push(s.timeMs / 1000)
    })
    expect(zeiten).toHaveLength(checkpoints.length + 2)
    for (let i = 1; i < zeiten.length; i++) expect(zeiten[i]! - zeiten[i - 1]!).toBeLessThanOrEqual(18)
  },
  LANGE,
)
