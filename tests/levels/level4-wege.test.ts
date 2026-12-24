// Was nur das Dorf verspricht: die Lehrstelle, sichere Wände, kurze Lücken und Etappen, das Kissen im Keller.
// Landungen und die Kissen auf den Dächern stehen in eigenen Dateien.
import { describe, expect, it } from 'vitest'
import { level4 as level } from '../../src/levels/level4'
import type { LevelDef } from '../../src/shared/types'
import { amCheckpoint, loese, solve, spieleBand } from '../../src/sim/bot'
import { GRAVITY, HZ, JUMP_VY, SIZE, TILE } from '../../src/sim/constants'
import { step } from '../../src/sim/sim'
import {
  LANGE,
  checkpoints,
  etappe,
  fenster,
  flaechen,
  haltefenster,
  hoheWaende,
  kissen,
  type Tipp,
} from './level4-hilfen'

const pflicht: LevelDef = { ...level, kann: [] }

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
    // Über die breite Lücke fährt ein Brett: Ob der Umstieg Zeit lässt, prüft level4-pflicht.
    const brett = level.entities.some((e) => e.kind === 'plattform' && e.x > ab * TILE && e.x < c * TILE)
    if (!brett) gefunden.push({ ab, breite: c - ab, stufe, anteil: weg / (level.speed * zeit) })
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
  const weg: Tipp[] = [[42, 128]]

  it(
    'geht ohne Fähigkeit und mit 2 Ticks Versatz',
    () => {
      expect(solve(etappe(id, []), { noHit: true, slack: 2, pillowId: id })).not.toBeNull()
    },
    LANGE,
  )
  it('lässt jedem Tipp mindestens 5 Ticks', () => {
    expect(Math.min(...fenster(etappe(id, []), id, weg))).toBeGreaterThanOrEqual(5)
    expect(Math.min(...haltefenster(etappe(id, []), id, weg))).toBeGreaterThanOrEqual(5)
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
