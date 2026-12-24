// Was nur das Dorf verspricht: die Lehrstelle, sichere Wände, hohe Wege mit Kissen und kurze Etappen.
import { describe, expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import type { LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint, loese, solve, spieleBand } from '../../src/sim/bot'
import { GRAVITY, HZ, JUMP_VY, ROWS, SIZE, TILE } from '../../src/sim/constants'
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

const traegt = (r: number, c: number) => fest(kachel(level, r, c)) || kachel(level, r, c) === 'einweg'
/** Zeilen in Spalte c, auf denen Ronja stehen kann, von oben nach unten. */
const flaechen = (c: number) =>
  Array.from({ length: ROWS }, (_, r) => r).filter((r) => traegt(r, c) && !fest(kachel(level, r - 1, c)))

/** Balken, Dächer und Wandkronen über einem Weg darunter oder einer Lücke: Zeile, erste und letzte Spalte. */
function hoheFlaechen(): { r: number; von: number; bis: number }[] {
  const gefunden: { r: number; von: number; bis: number }[] = []
  for (let r = 0; r <= 6; r++)
    for (let c = 0; c < level.width; c++) {
      // Was bis zum Rand hinunterreicht, ist Boden. Balken ab Zeile 5 gehören zum Pflichtweg.
      const hoch = (k: number) =>
        flaechen(k).includes(r) && (r <= 4 || (flaechen(k).at(-1)! > r && !traegt(r + 1, k)))
      if (!hoch(c)) continue
      const von = c
      while (hoch(c + 1)) c++
      gefunden.push({ r, von, bis: c })
    }
  return gefunden
}

it(
  'von jedem hohen Weg landet Ronja ohne Tipp und mit einem Tipp auf festem Boden',
  () => {
    const hohe = hoheFlaechen()
    expect(hohe.length).toBeGreaterThanOrEqual(8)
    const fallen = new Set<string>()
    for (const { r, von, bis } of hohe) {
      /** Läuft ab dem linken Rand; Tipp nach `tipp` Ticks. Liefert die Ticks bis unten, −1 nach einem Sturz. */
      const laufe = (tipp: number, halten: number): number => {
        const s0 = createSim(level)
        let s: SimState = { ...s0, player: { ...s0.player, x: von * TILE + 1, y: r * TILE } }
        for (let i = 0; i < 900; i++) {
          s = step(s, level, { down: i >= tipp && i < tipp + halten, pressed: i === tipp })
          if (s.events.some((e) => e.type === 'sturz')) return -1
          if (s.status === 'schmust') return i
          const unten = flaechen(Math.floor(s.player.x / TILE)).at(-1)
          if (s.player.onGround && s.player.y >= 7 * TILE && s.player.y === unten! * TILE) return i
        }
        throw new Error(`Zeile ${r}, Spalten ${von} bis ${bis}: kommt nie unten an`)
      }
      const ohne = laufe(Infinity, 0)
      if (ohne < 0) fallen.add(`Zeile ${r}, Spalten ${von} bis ${bis}, ohne Tipp`)
      for (let tipp = 0; tipp <= (ohne < 0 ? 200 : ohne); tipp++)
        for (const halten of [2, 12, 120])
          if (laufe(tipp, halten) < 0) fallen.add(`Zeile ${r}, Spalten ${von} bis ${bis}, Tipp`)
    }
    expect([...fallen]).toEqual([])
  },
  LANGE,
)

/** Lücken im Pflichtweg: Breite in Kacheln, Stufe hinauf (negativ hinab) und Anteil an der vollen Sprungweite. */
function luecken(): { ab: number; breite: number; stufe: number; anteil: number }[] {
  const gefunden = []
  for (let c = 1; c < level.width; c++) {
    if (flaechen(c).length) continue
    const ab = c
    while (!flaechen(c).length) c++
    const stufe = flaechen(ab - 1).at(-1)! - flaechen(c).at(-1)!
    // Flugzeit eines vollen Sprungs, bis Ronja auf der anderen Höhe aufsetzt.
    const zeit = (-JUMP_VY + Math.sqrt(JUMP_VY ** 2 - 2 * GRAVITY * stufe * TILE)) / GRAVITY
    const weg = (c - ab) * TILE - SIZE.ronja[0]
    gefunden.push({ ab, breite: c - ab, stufe, anteil: weg / (level.speed * zeit) })
  }
  return gefunden
}

it('jede Pflichtlücke braucht höchstens 75 % der vollen Sprungweite', () => {
  const alle = luecken()
  expect(alle.length).toBeGreaterThan(10)
  expect(alle.filter((l) => l.anteil > 0.75 || l.breite > 5)).toEqual([])
})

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
