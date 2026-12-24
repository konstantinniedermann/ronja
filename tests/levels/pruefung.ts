import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { EntityKind, LevelDef, LevelId } from '../../src/shared/types'
import { amCheckpoint, loese, solve, spieleBand, vollesBand, type BotTipp } from '../../src/sim/bot'
import { LEVEL_VORGABEN, ROWS, SIZE, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'
import { HINWEISE } from '../../src/ui/texte'

/** Reichlich, weil GitHub-Rechner und ausgelastete Rechner einige Male langsamer sind. */
const LANGE = 400_000
const fest = (l: LevelDef, r: number, c: number) => l.tiles[r]![c] === 'boden' || l.tiles[r]![c] === 'eis'
/** Zeile der obersten festen Kachel, ROWS bei einem Abgrund. */
const oben = (l: LevelDef, c: number) => {
  for (let r = 0; r < ROWS; r++) if (fest(l, r, c)) return r
  return ROWS
}

/**
 * Alle Zusagen, die für jedes Level gelten. Grosse Levels prüft Vitest in zwei Dateien gleichzeitig:
 * 'start' ist der Aufbau und der ganze Lauf, 'abschnitte' sind die Läufe ab Checkpoint und die Kissen.
 */
export function pruefeLevel(id: LevelId, teil: 'alles' | 'start' | 'abschnitte' = 'alles'): void {
  const level = LEVELS[id]
  /** Der Pflichtweg muss ohne Fähigkeiten zu schaffen sein. */
  const pflicht: LevelDef = { ...level, kann: [] }
  const vorgabe = LEVEL_VORGABEN[id]!
  const slack = id < 2 ? 4 : 2
  const alle = (...arten: EntityKind[]) => level.entities.filter((e) => arten.includes(e.kind))
  const checkpoints = alle('checkpoint')
  const geraete = alle('waschmaschine', 'tumbler', 'geschirrspueler', 'backofen')

  /** Jeder Tipp wurde wirklich um slack zu früh und zu spät geprüft (auf ganze Ticks gerundet). */
  const pruefeVersatz = (tipps: BotTipp[]) => {
    for (const t of tipps) {
      if (t.steht) continue
      expect(t.versatz[1], `zu früh bei Spalte ${t.x / TILE}`).toBeLessThanOrEqual(1 - slack)
      expect(t.versatz[2], `zu spät bei Spalte ${t.x / TILE}`).toBeGreaterThanOrEqual(slack - 1)
    }
    expect(tipps.filter((t) => t.steht).length).toBeLessThanOrEqual(tipps.length / 2)
  }

  if (teil !== 'abschnitte')
    describe(`Level ${id}`, () => {
      it('hält die Vorgaben ein', () => {
        expect(level.id).toBe(id)
        expect(level.world).toBe(vorgabe.world)
        expect(level.speed).toBe(vorgabe.speed)
        expect(level.width).toBe(vorgabe.width)
        expect(checkpoints).toHaveLength(vorgabe.checkpoints)
        expect(alle('kissen')).toHaveLength(3)
        expect(alle('ziel')).toHaveLength(1)
      })

      it('hat zu jedem Hinweis einen Text', () => {
        for (const h of level.hints) expect(HINWEISE[h.textKey], h.textKey).toBeTruthy()
      })

      it('gibt Menschen festen Boden, freien Platz und keinen Weg darunter', () => {
        for (const e of alle('checkpoint', 'ziel')) {
          const halb = SIZE[e.kind][0] / 2 + SIZE.ronja[0] / 2
          for (let c = Math.floor((e.x - halb) / TILE); c < Math.ceil((e.x + halb) / TILE); c++)
            for (let r = 0; r < ROWS; r++)
              expect(level.tiles[r]![c], `${e.kind}, Spalte ${c}, Zeile ${r}`).toBe(
                r * TILE < e.y ? 'leer' : 'boden',
              )
        }
      })

      it('stellt kein Gerät in den Schutz nach dem Schmusen', () => {
        for (const c of checkpoints)
          for (const g of geraete)
            expect(g.x < c.x || g.x - c.x > 320, `${g.kind} in Spalte ${g.x / TILE}`).toBe(true)
      })

      it('hat keine Sackgassen: Stufen höchstens 2 Kacheln, tiefere Gruben sind Abgrund', () => {
        for (let c = 1; c < level.width; c++) {
          const vorher = oben(level, c - 1)
          if (vorher < ROWS) expect(vorher - oben(level, c), `Spalte ${c}`).toBeLessThanOrEqual(2)
        }
      })

      it('landet nach jedem Sofa auch ohne Tippen sicher', () => {
        for (const sofa of alle('sofa'))
          for (let dx = -60; dx <= 60; dx += 12) {
            const s0 = createSim(level)
            let s = {
              ...s0,
              coyote: 0,
              player: {
                ...s0.player,
                x: sofa.x + dx,
                y: sofa.y - SIZE.sofa[1] - 1,
                vy: 300,
                onGround: false,
              },
            }
            let gestuerzt = false
            for (let i = 0; i < 400 && !gestuerzt && !s.player.onGround; i++) {
              s = step(s, level, { down: false, pressed: false })
              gestuerzt = s.events.some((e) => e.type === 'sturz')
            }
            expect(gestuerzt, `Sofa in Spalte ${sofa.x / TILE}, Versatz ${dx}`).toBe(false)
          }
      })

      it(
        'ist fehlerfrei zu schaffen',
        () => {
          const loesung = loese(pflicht, { noHit: true, slack })
          expect(loesung).not.toBeNull()
          pruefeVersatz(loesung!.tipps)
          const ende = spieleBand(pflicht, loesung!.band)
          expect([ende.status, ende.noHit, ende.hearts]).toEqual(['ziel', true, 3])
        },
        LANGE,
      )

      // Dieses Band spielt der E2E-Lauf im Browser ab.
      it.runIf(level.kann.length > 0)(
        'hat auch mit seinen Fähigkeiten ein fehlerfreies Band',
        () => {
          const ende = spieleBand(level, vollesBand(level))
          expect([ende.status, ende.noHit]).toEqual(['ziel', true])
        },
        LANGE,
      )
    })

  if (teil !== 'start')
    describe(`Level ${id} in Abschnitten`, () => {
      it.each(checkpoints.map((c, i) => [i + 1, c.id]))(
        'ist ab Checkpoint %i fehlerfrei zu schaffen',
        (_, fromCheckpoint) => {
          const loesung = loese(pflicht, { noHit: true, slack, fromCheckpoint })
          expect(loesung).not.toBeNull()
          pruefeVersatz(loesung!.tipps)
          const ende = spieleBand(pflicht, loesung!.band, amCheckpoint(pflicht, fromCheckpoint))
          expect([ende.status, ende.noHit]).toEqual(['ziel', true])
        },
        LANGE,
      )

      it.each(alle('kissen').map((k, i) => [i + 1, k.id]))(
        'Kissen %i ist zu holen, ohne danach ein Herz zu verlieren',
        (_, pillowId) => {
          const band = solve(level, { noHit: true, slack: 0, pillowId })
          expect(band).not.toBeNull()
          const kissen = level.entities.find((e) => e.id === pillowId)!
          const davor = checkpoints.filter((c) => c.x < kissen.x).at(-1)
          const geholt: (number | undefined)[] = []
          const ende = spieleBand(level, band!, davor && amCheckpoint(level, davor.id), (s) =>
            geholt.push(...s.events.filter((e) => e.type === 'kissen').map((e) => e.id)),
          )
          expect(geholt).toContain(pillowId)
          expect(ende.noHit).toBe(true)
          expect(['schmust', 'ziel']).toContain(ende.status)
        },
        LANGE,
      )
    })
}
