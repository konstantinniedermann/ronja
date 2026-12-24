import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import type { EntityKind, LevelDef, LevelId, SimState } from '../../src/shared/types'
import { amCheckpoint, loese, solve, spieleBand, vollesBand, type BotTipp } from '../../src/sim/bot'
import { LEVEL_VORGABEN, ROWS, SIZE, TILE } from '../../src/sim/constants'
import { fest, kachel } from '../../src/sim/entities'
import { createSim, step } from '../../src/sim/sim'
import { HINWEISE } from '../../src/ui/texte'

/** Reichlich, weil GitHub-Rechner und ausgelastete Rechner einige Male langsamer sind. */
const LANGE = 400_000
/**
 * Spalten, in denen Ronja nicht weiterkommt. Verglichen wird der Boden, auf dem sie läuft, nicht die oberste Kachel:
 * Unter einer hängenden Wand geht sie durch, wenn eine Kachel frei ist. Sonst muss sie auf höchstens 2 Kacheln
 * hinauf, und davor wie darüber braucht sie Platz für den Sprung. Geprüft wird jeder Boden, auch der auf Dächern.
 */
export function sackgassen(level: LevelDef): number[] {
  const zu = (r: number, c: number) => fest(kachel(level, r, c))
  const kommtWeiter = (boden: number, c: number) => {
    let oben = boden
    while (oben > 0 && zu(oben - 1, c)) oben--
    if (oben === boden) return true
    if (boden - oben > 2) return false
    // Ronja ist breiter als eine Kachel: In eine schmale Kerbe fällt sie nicht, und an der Wand steht sie über zwei Spalten.
    if (zu(boden - 1, c - 2)) return true
    for (let r = oben - 1; r < boden - 1; r++) if (zu(r, c - 1) || zu(r, c - 2)) return false
    return true
  }
  const gefunden: number[] = []
  for (let c = 1; c < level.width; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (!zu(r, c - 1) || zu(r - 1, c - 1) || kommtWeiter(r, c)) continue
      gefunden.push(c)
      break
    }
  }
  return gefunden
}

const hatStrom = (l: LevelDef) =>
  l.tiles.some((z) => z.some((k) => k === 'strom_vor' || k === 'strom_zurueck'))

/**
 * Gegenprobe zum Versatz des Bots, ohne dessen Messung: Vor jedem Stromabschnitt des Bandes warten alle weiteren
 * Tasten `slack` Ticks oder kommen so viel früher, bis Ronja dahinter wieder auf normalem Boden steht.
 */
export function stromGegenprobe(
  level: LevelDef,
  band: readonly boolean[],
  start: SimState,
  slack: number,
): { abschnitte: number; fehler: string[] } {
  /** zustaende[i] ist der Zustand vor Taste i. */
  const zustaende = [start]
  spieleBand(level, band, start, (s) => zustaende.push(s))
  const amBoden = (s: SimState) => s.status === 'laeuft' && s.player.onGround
  const imStrom = (s: SimState) => amBoden(s) && s.schub !== 1
  const fehler: string[] = []
  let abschnitte = 0
  for (let i = 0; i < zustaende.length; i++) {
    if (!imStrom(zustaende[i]!)) continue
    abschnitte++
    // Beginn am Boden, ohne Taste in den nächsten Ticks: Sonst schnitte «zu früh» einen Tipp ab.
    let ab = i
    while (
      ab > 0 &&
      !(amBoden(zustaende[ab]!) && !band.slice(Math.max(0, ab - 1), ab + slack).includes(true))
    )
      ab--
    while (i < zustaende.length - 1 && !(amBoden(zustaende[i]!) && zustaende[i]!.schub === 1)) i++
    const ende = zustaende[i]!.player.x
    for (const n of [-slack, slack]) {
      const rest = n < 0 ? band.slice(ab - n) : [...Array<boolean>(n).fill(false), ...band.slice(ab)]
      let s = zustaende[ab]!
      for (let k = 0; k < rest.length; k++) {
        s = step(s, level, { down: rest[k]!, pressed: rest[k]! && !rest[k - 1] })
        if (!s.noHit) {
          fehler.push(`Strom ab Spalte ${Math.floor(zustaende[ab]!.player.x / TILE)}, Versatz ${n}`)
          break
        }
        if (s.status !== 'laeuft' || (amBoden(s) && s.schub === 1 && s.player.x >= ende)) break
      }
    }
  }
  return { abschnitte, fehler }
}

/**
 * Alle Zusagen, die für jedes Level gelten. Grosse Levels prüft Vitest in drei Dateien gleichzeitig:
 * 'start' ist der Aufbau und der ganze Lauf, 'abschnitte' sind die Läufe ab Checkpoint, 'kissen' die Kissen.
 */
export function pruefeLevel(id: LevelId, teil: 'alles' | 'start' | 'abschnitte' | 'kissen' = 'alles'): void {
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

  if (teil === 'alles' || teil === 'start')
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
        expect(sackgassen(level)).toEqual([])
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
          if (hatStrom(level)) {
            const { abschnitte, fehler } = stromGegenprobe(pflicht, loesung!.band, createSim(pflicht), slack)
            expect(abschnitte, 'Stromabschnitte auf dem Pflichtweg').toBeGreaterThan(0)
            expect(fehler).toEqual([])
          }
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

  if (teil === 'alles' || teil === 'abschnitte')
    describe(`Level ${id} in Abschnitten`, () => {
      it.each(checkpoints.map((c, i) => [i + 1, c.id]))(
        'ist ab Checkpoint %i fehlerfrei zu schaffen',
        (_, fromCheckpoint) => {
          const loesung = loese(pflicht, { noHit: true, slack, fromCheckpoint })
          expect(loesung).not.toBeNull()
          pruefeVersatz(loesung!.tipps)
          const start = amCheckpoint(pflicht, fromCheckpoint)
          const ende = spieleBand(pflicht, loesung!.band, start)
          expect([ende.status, ende.noHit]).toEqual(['ziel', true])
          if (hatStrom(level))
            expect(stromGegenprobe(pflicht, loesung!.band, start, slack).fehler).toEqual([])
        },
        LANGE,
      )
    })

  if (teil === 'alles' || teil === 'kissen')
    describe(`Kissen in Level ${id}`, () => {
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
