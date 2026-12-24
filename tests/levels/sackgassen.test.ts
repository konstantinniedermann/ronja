// Prüft die Prüfung: Was als Sackgasse gilt und was nicht. Der Boden liegt in Zeile 9, die Wand beginnt in Spalte 20.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { TileKind } from '../../src/shared/types'
import { TILE } from '../../src/sim/constants'
import { AUS, bau, Lauf, TIPP } from '../sim/hilfen'
import { sackgassen } from './pruefung'

const WAND = 20
/** Ersetzt in den Spalten von bis bis die Zeilen oben bis unten. */
type Block = [von: number, bis: number, oben: number, unten: number, art?: TileKind]
const mit = (...bloecke: Block[]) =>
  bau({
    kachel: (r, c) => {
      const b = bloecke.find(([von, bis, oben, unten]) => c >= von && c <= bis && r >= oben && r <= unten)
      return b && (b[4] ?? 'boden')
    },
  })

describe('Sackgassen', () => {
  it.each<[string, Block[]]>([
    ['ebener Boden', []],
    ['eine Stufe von 2 Kacheln', [[WAND, 30, 7, 8]]],
    ['eine hängende Wand mit einer freien Kachel darunter', [[WAND, 21, 1, 7]]],
    [
      'ein Schacht aus zwei hängenden Wänden',
      [
        [WAND, 20, 1, 5],
        [24, 25, 2, 6],
      ],
    ],
    [
      'eine hängende Wand, unter der der Boden 2 Kacheln ansteigt',
      [
        [WAND, 21, 1, 5],
        [WAND, 30, 7, 8],
      ],
    ],
    [
      'eine hohe Wand hinter einem Abgrund',
      [
        [17, 19, 9, 10, 'leer'],
        [WAND, 30, 5, 8],
      ],
    ],
  ])('erlaubt: %s', (_, bloecke) => {
    const level = mit(...bloecke)
    expect(sackgassen(level)).toEqual([])
  })

  it.each<[string, Block[], number]>([
    ['eine Wand von 3 Kacheln ab Boden', [[WAND, 30, 6, 8]], WAND],
    [
      'eine hängende Wand, unter der der Boden 3 Kacheln ansteigt',
      [
        [WAND, 21, 1, 4],
        [WAND, 30, 6, 8],
      ],
      WAND,
    ],
    [
      'eine Wand bis zum Boden unter einem Dach',
      [
        [15, 30, 1, 2],
        [WAND, 30, 3, 8],
      ],
      WAND,
    ],
    [
      'eine Stufe, vor der das Dach den Sprung aufhält',
      [
        [15, 19, 3, 7],
        [WAND, 30, 7, 8],
      ],
      WAND,
    ],
    [
      'eine Stufe, über der kein Platz bleibt',
      [
        [WAND, 21, 1, 6],
        [WAND, 30, 7, 8],
      ],
      WAND,
    ],
    [
      'eine Wand von 3 Kacheln hinter dem Durchgang',
      [
        [WAND, 21, 1, 7],
        [26, 30, 6, 8],
      ],
      26,
    ],
    [
      'eine Wand von 3 Kacheln oben auf dem Dach',
      [
        [WAND, 30, 5, 5],
        [26, 30, 2, 4],
      ],
      26,
    ],
  ])('meldet: %s', (_, bloecke, spalte) => {
    expect(sackgassen(mit(...bloecke))).toEqual([spalte])
  })

  it('Ronja läuft unter der hängenden Wand wirklich durch, ohne zu tippen', () => {
    const l = new Lauf(mit([WAND, 21, 1, 7]))
    l.bis((s) => s.player.x > 24 * TILE, AUS)
    expect(l.s.player.onGround).toBe(true)
  })

  it('Ronja kommt auch unter der hängenden Wand die 2 Kacheln hinauf', () => {
    const l = new Lauf(mit([WAND, 21, 1, 5], [WAND, 30, 7, 8]))
    l.bis((s) => s.player.vx === 0 && s.player.x > 18 * TILE)
    l.tick(TIPP).bis((s) => s.player.x > 24 * TILE, { down: true, pressed: false })
    expect(l.s.player.y).toBeLessThanOrEqual(7 * TILE)
  })

  it.each(Object.values(LEVELS).map((l) => [l.id, l] as const))('Level %i hat keine', (_, level) => {
    expect(sackgassen(level)).toEqual([])
  })
})
