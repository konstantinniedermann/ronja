// Wer einen hohen Weg verfehlt, landet sicher und hat danach Zeit, sich umzusehen.
import { expect, it } from 'vitest'
import { level4 as ganz } from '../../src/levels/level4'
import type { LevelDef, SimState } from '../../src/shared/types'
import { HZ, SEGEL_TICKS, SPIN_TICKS, TILE } from '../../src/sim/constants'
import { createSim, step } from '../../src/sim/sim'
import { LANGE, hoheFlaechen } from './level4-hilfen'

/** So lange nach einer Landung trifft Ronja kein Gerät, wenn sie nichts tut. */
const RUHE = HZ
/** So lange nach einer Landung läuft sie mindestens, bis eine Lücke kommt. */
const LANDEZEIT = 30
/** Kurz, voller Sprung, Pirouette, bis zum Ende der Segelzeit */
const HALTEN = [2, 12, 25, 45, SPIN_TICKS + SEGEL_TICKS + 40]
/** Stand der Klappen, Öfen und Waschmaschinen beim Loslaufen */
const TAKTE = [0, 30, 60, 90]

const flaechen = hoheFlaechen()

it('findet die hohen Flächen', () => expect(flaechen.length).toBeGreaterThanOrEqual(10))

it.each(flaechen.map((f) => [f.von, f.bis, f.r] as const))(
  'von Spalte %i bis %i, Zeile %i, landet Ronja ohne Tipp und mit einem Tipp in Ruhe',
  (von, bis, zeile) => {
    // Nur was in Reichweite steht, damit es schnell geht. Ein Gerät auf der Fläche selbst ist schon k.o.
    const entities = ganz.entities.filter(
      (e) =>
        e.x > (von - 5) * TILE &&
        e.x < (bis + 45) * TILE &&
        !(e.y === zeile * TILE && e.x < (bis + 1) * TILE),
    )
    const level: LevelDef = { ...ganz, entities }
    const takte = entities.some((e) => ['geschirrspueler', 'backofen', 'waschmaschine'].includes(e.kind))
      ? TAKTE
      : [0]
    const fehler = new Set<string>()
    /** Spielt bis zur Ruhe weiter; `halten` 0 heisst ohne Tipp. */
    const pruefe = (anfang: SimState, halten: number, wo: string) => {
      let s = anfang
      let gelandet = -1
      let boden = 0
      for (let i = 0; i < 900; i++) {
        const warOben = !s.player.onGround
        s = step(s, level, { down: i < halten, pressed: halten > 0 && i === 0 })
        if (s.player.onGround) {
          if (warOben) gelandet = i
          boden = i
        }
        const art = s.events.find((e) => e.type === 'sturz' || e.type === 'treffer')?.type
        if (art) {
          const rest = (art === 'sturz' ? boden : i) - gelandet
          if (gelandet < 0 || rest < (art === 'sturz' ? LANDEZEIT : RUHE))
            fehler.add(`${art} ${gelandet < 0 ? 'im Flug' : `nach ${rest} Ticks`}, ${wo}`)
          return
        }
        if (s.status === 'schmust' || (gelandet >= 0 && s.player.onGround && i - gelandet >= RUHE)) return
      }
      throw new Error(`kommt nie zur Ruhe, ${wo}`)
    }
    for (const takt of takte) {
      const s0 = createSim(level)
      let s: SimState = {
        ...s0,
        player: { ...s0.player, x: von * TILE + 1, y: zeile * TILE },
        entities: s0.entities.map((e) => ({ ...e, timer: e.kind === 'waschmaschine' ? takt % 90 : takt })),
      }
      pruefe(s, 0, `ohne Tipp, Takt ${takt}`)
      // Tipps auf der Fläche und im Fall danach, bis sie zum ersten Mal unten ist.
      for (let i = 0; i < 400 && (s.player.y <= zeile * TILE || !s.player.onGround); i++) {
        for (const halten of HALTEN)
          pruefe(s, halten, `Tipp bei ${(s.player.x / TILE).toFixed(1)}, ${halten} Ticks, Takt ${takt}`)
        s = step(s, level, { down: false, pressed: false })
        if (s.events.some((e) => e.type === 'treffer' || e.type === 'sturz')) break
      }
    }
    expect([...fehler].slice(0, 12)).toEqual([])
  },
  LANGE,
)
