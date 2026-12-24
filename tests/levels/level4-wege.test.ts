// Was nur das Dorf verspricht: die Lehrstelle, sichere Wände, kurze Lücken und Etappen, das Kissen im Keller.
// Landungen und die Kissen auf den Dächern stehen in eigenen Dateien.
import { describe, expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import type { LevelDef, SimState } from '../../src/shared/types'
import { amCheckpoint, loese, solve, spieleBand } from '../../src/sim/bot'
import { GRAVITY, HZ, JUMP_VY, SIZE, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'
import { LANGE, checkpoints, etappe, fenster, flaechen, hoheWaende, kissen, type Tipp } from './level4-hilfen'

const pflicht: LevelDef = { ...level, kann: [] }
const HALB = SIZE.ronja[0] / 2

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
    let s = amCheckpoint(level, checkpoints[0]!.id)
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

describe('Dorf: Kissen im Keller', () => {
  const { id } = kissen[1]!
  // Vorgeführter Weg ab dem Menschen davor: Tick und Dauer jedes Tipps. Nach Änderungen am Level neu suchen.
  const weg: Tipp[] = [[42, 144]]

  it(
    'geht ohne Fähigkeit und mit 2 Ticks Versatz',
    () => {
      expect(solve(etappe(id, []), { noHit: true, slack: 2, pillowId: id })).not.toBeNull()
    },
    LANGE,
  )
  it('lässt jedem Tipp mindestens 5 Ticks', () => {
    expect(Math.min(...fenster(etappe(id, []), id, weg))).toBeGreaterThanOrEqual(5)
  })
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
