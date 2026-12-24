// Testlevel mit allen Elementen des Ausbaus und Tastenfolgen, die sie vorführen. Die Welt ist frei wählbar:
// Strömungskacheln gibt es nur am Bach, Laub im Wald, Flocken in den Bergen.
import { parseLevel } from '../../src/levels/parser'
import type { LevelDef, SimEvent, SimState, WorldId } from '../../src/shared/types'
import { continueRun, createSim, step } from '../../src/sim/sim'

/** Hund, Strömung vor und zurück, dann beide Kanten aneinander. */
const STROM = [
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '...................ooo........................',
  '..S...........................................',
  '##########>>>>>>>>###<<<<<<<<###>>>>>><<<<<###',
  '##############################################',
]
/** Eine Säule und zwei nebeneinander, darüber ein hoher Weg mit Kissen. */
const WIND = [
  '..................................',
  '..................................',
  '..................................',
  '................oooo..............',
  '...................K..............',
  '..............========............',
  '..................................',
  '..................................',
  '......A..A...............A........',
  '##################################',
  '##################################',
]
/** Unten offener Schacht, 3 Kacheln breit. */
const SCHACHT = [
  '..............................',
  '.........#....................',
  '.........#.....K..............',
  '.........#...####.............',
  '.........#...####.............',
  '.........#...####.............',
  '.........#...####.............',
  '.............####.............',
  '.............####.............',
  '##############################',
  '##############################',
]
const ABGRUND = [
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '..............................',
  '....C...............K.........',
  '############....##############',
  '############....##############',
]
/** Der Schneeball rollt los, an der Stufe holt er Ronja ein, wenn sie stehen bleibt. */
const SCHNEEBALL = [
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '..............................................',
  '...........................#####..............',
  '...C.....R.................#####........Z.....',
  '##############################################',
  '##############################################',
]

const LEHRER: Partial<Record<WorldId, string>> = { wald: 'gaius', bach: 'yuki', berge: 'ivy' }
const baue = (world: WorldId, abschnitte: string[][]): LevelDef => ({
  ...parseLevel(
    { id: 4, lehrer: { name: LEHRER[world] ?? 'tschiggi', abschnitt: 0, spalte: 7, zeile: 8 } },
    abschnitte,
  ),
  world,
})
/** Alles hintereinander, gespielt mit `ALLES`. */
export const ausbaulevel = (world: WorldId): LevelDef =>
  baue(world, [STROM, WIND, SCHACHT, ABGRUND, SCHNEEBALL])
/**
 * Ohne einen Tipp: drei Stürze in den Abgrund, «Nochmal!» bringt die Rettungsblase, sie federt Ronja hinüber,
 * platzt beim Menschen, und an der Stufe holt der Schneeball sie ein.
 */
export const rettungslevel = (world: WorldId): LevelDef => baue(world, [STROM, ABGRUND, SCHNEEBALL])

/** Wann gedrückt wird und wie viele Ticks lang; ein Griff beginnt frühestens nach dem vorigen. */
type Griff = [wann: (s: SimState) => boolean, ticks: number]
const K = 48
const spalte =
  (c: number): Griff[0] =>
  (s) =>
    s.player.x >= c * K
/** Erst nach kurzem Rutschen, damit die Pose zu sehen ist. */
const anWand: Griff[0] = (s) => s.wand && s.player.animTick >= 7
const sinkt: Griff[0] = (s) => s.player.vy > -200 && !s.player.onGround
/** Nach der Pirouette halten heisst segeln. */
const fliege = (c: number, ticks: number): Griff[] => [
  [spalte(c), 14],
  [sinkt, ticks],
]
const VOR_WIND = 46
const VOR_SCHACHT = VOR_WIND + 34
const VOR_ABGRUND = VOR_SCHACHT + 30
const VOR_BALL = VOR_ABGRUND + 30

/** Alles einmal: Strom, Segeln im Aufwind, Wandsprünge, über den Abgrund, vor dem Schneeball davon, Ziel. */
export const ALLES: Griff[] = [
  [spalte(16), 8],
  ...fliege(VOR_WIND + 4, 75),
  [spalte(VOR_SCHACHT + 11), 14],
  [anWand, 8],
  [anWand, 8],
  [spalte(VOR_ABGRUND + 11), 14],
  [spalte(VOR_BALL + 25), 14],
]

export interface Vorfuehrung {
  band: boolean[]
  /** Zustand nach jedem Tick */
  verlauf: SimState[]
  /** Tick des n-ten Ereignisses dieser Art */
  tick(art: SimEvent['type'], n?: number): number
}

/** Rechnet die Griffe in eine feste Tastenfolge um, bis zum Ziel oder nach `ticks`. Ohne Herz geht es mit «Nochmal!» weiter. */
export function fuehreVor(level: LevelDef, griffe: Griff[], ticks = 2400): Vorfuehrung {
  const band: boolean[] = []
  const verlauf: SimState[] = []
  let s = createSim(level)
  let nr = 0
  let rest = 0
  let vorher = false
  while (band.length < ticks && s.status !== 'ziel') {
    // Zwischen zwei Griffen ist die Taste mindestens einen Tick lang los.
    if (rest === 0 && !vorher && griffe[nr]?.[0](s)) rest = griffe[nr++]![1]
    const down = rest > 0
    if (down) rest--
    s = step(s.status === 'leer' ? continueRun(s, level) : s, level, { down, pressed: down && !vorher })
    vorher = down
    band.push(down)
    verlauf.push(s)
  }
  return {
    band,
    verlauf,
    tick(art, n = 1) {
      const da = verlauf.filter((z) => z.events.some((e) => e.type === art))
      if (!da[n - 1]) throw new Error(`Kein ${n}. Ereignis «${art}» in der Vorführung`)
      return da[n - 1]!.tick
    },
  }
}
