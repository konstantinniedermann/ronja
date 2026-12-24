import { describe, expect, it } from 'vitest'
import { parseLevel } from '../../src/levels/parser'

const leer = (n: number) => '.'.repeat(n)
/** 11 Zeilen; `unten` ersetzt die letzten. */
const abschnitt = (breite: number, unten: string[] = []) => [
  ...Array.from({ length: 11 - unten.length }, () => leer(breite)),
  ...unten,
]
const gut = abschnitt(8, ['S.o.^M.Z', '==##II~~', '########'])

describe('parseLevel', () => {
  it('liest Kacheln und Objekte', () => {
    const l = parseLevel({ id: 1 }, [gut])
    expect([l.id, l.world, l.speed, l.width, l.height]).toEqual([1, 'garten', 260, 8, 11])
    expect(l.tiles).toHaveLength(11)
    expect(l.tiles[9]).toEqual(['einweg', 'einweg', 'boden', 'boden', 'eis', 'eis', 'wasser', 'wasser'])
    expect(l.tiles[8]!.every((k) => k === 'leer')).toBe(true)
    expect(l.start).toEqual({ x: 24, y: 432 })
    expect(l.entities.map((e) => [e.kind, e.x, e.y])).toEqual([
      ['knochen', 120, 432],
      ['sofa', 216, 432],
      ['plattform', 264, 408], // Oberkante bündig mit der Zeile
      ['ziel', 360, 432],
    ])
  })
  it('kennt alle Geräte', () => {
    const l = parseLevel({ id: 1 }, [abschnitt(8, ['SWTGBKCZ'])])
    expect(l.entities.map((e) => e.kind)).toEqual([
      'waschmaschine',
      'tumbler',
      'geschirrspueler',
      'backofen',
      'kissen',
      'checkpoint',
      'ziel',
    ])
  })
  it('stellt den Lehrerhund auf die Unterkante seiner Zeile', () => {
    const lehrer = { name: 'hera', abschnitt: 1, spalte: 2, zeile: 8 }
    expect(parseLevel({ id: 1, lehrer }, [gut, abschnitt(4)]).lehrer).toEqual({
      name: 'hera',
      x: 504,
      y: 432,
    })
    expect(parseLevel({ id: 1 }, [gut]).lehrer).toBeUndefined()
    expect(() => parseLevel({ id: 1, lehrer }, [gut])).toThrow('Lehrer «hera» ohne Abschnitt')
  })
  it('kennt den Aufwind', () => {
    const l = parseLevel({ id: 2 }, [abschnitt(4, ['SA.Z'])])
    expect(l.entities[0]).toEqual({ id: 0, kind: 'wind', x: 72, y: 528 })
    expect(l.tiles[10]![1]).toBe('leer')
  })
  it('kennt Strömung und Schneeball', () => {
    const l = parseLevel({ id: 3 }, [abschnitt(5, ['SR..Z', '>><<#'])])
    expect(l.tiles[10]).toEqual(['strom_vor', 'strom_vor', 'strom_zurueck', 'strom_zurueck', 'boden'])
    expect(l.entities[0]).toEqual({ id: 0, kind: 'schneeball', x: 72, y: 480 })
  })
  it('hängt Abschnitte aneinander, mit eindeutigen ids und Hinweisen je Abschnitt', () => {
    const l = parseLevel(
      { id: 0, hints: [{ abschnitt: 1, spalte: 2.5, textKey: 'tippen', waitForTap: true }] },
      [abschnitt(5, ['S..o.']), abschnitt(4, ['.oZ.'])],
    )
    expect(l.width).toBe(9)
    expect(l.entities.map((e) => [e.id, e.x])).toEqual([
      [0, 168],
      [1, 312],
      [2, 360],
    ])
    expect(l.hints).toEqual([{ fromX: 360, textKey: 'tippen', waitForTap: true }])
  })
  it('meldet die falsche Zeilenzahl mit Abschnitt', () => {
    expect(() => parseLevel({ id: 1 }, [gut, gut.slice(1)])).toThrow(/Abschnitt 2: 10 Zeilen/)
  })
  it('meldet ungleiche Breite mit Abschnitt und Zeile', () => {
    const schief = gut.with(4, leer(7))
    expect(() => parseLevel({ id: 1 }, [gut, schief])).toThrow(/Abschnitt 2, Zeile 5: 7 Zeichen statt 8/)
  })
  it('meldet unbekannte Zeichen mit Abschnitt und Zeile', () => {
    expect(() => parseLevel({ id: 1 }, [gut.with(2, '...x....')])).toThrow(/Abschnitt 1, Zeile 3: .*«x»/)
  })
  it('verlangt genau einen Start und ein Ziel', () => {
    expect(() => parseLevel({ id: 1 }, [gut, gut])).toThrow(/2 Starts/)
    expect(() => parseLevel({ id: 1 }, [abschnitt(3, ['S..'])])).toThrow(/0 Ziele/)
  })
  it('meldet Hinweise ohne Abschnitt', () => {
    const hints = [{ abschnitt: 3, spalte: 0, textKey: 'tippen', waitForTap: false }]
    expect(() => parseLevel({ id: 1, hints }, [gut])).toThrow(/tippen/)
  })
})
