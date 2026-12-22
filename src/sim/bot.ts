// Lösungs-Bot: beweist, dass Levels und Kissen schaffbar sind, und liefert Tastenbänder zum Abspielen.
// Beam Search über `step`. Ein Band enthält je Tick, ob die Taste gedrückt ist; ein Tipp ist der Wechsel auf true.
import type { EntityState, LevelDef, SimState } from '../shared/types'
import { HZ, TILE } from './constants'
import { continueRun, createSim, step } from './sim'

export interface BotZiel {
  /** Dieses Kissen holen und danach den nächsten Menschen erreichen. Beginnt beim Menschen vor dem Kissen. */
  pillowId?: number
  /** Ab diesem Checkpoint (EntityDef.id) statt vom Start, wie nach einem Sturz. */
  fromCheckpoint?: number
  noHit: boolean
  /** So viele Ticks darf jeder Tipp zu früh oder zu spät kommen, ohne dass etwas passiert. */
  slack: number
}

const ENTSCHEID_TICKS = 4
/** Meist reicht ein schmaler Strahl; erst wenn er scheitert, rechnet der Bot breiter. */
const VERSUCHE = [
  { breite: 24, knochen: 20 },
  { breite: 24, knochen: 0 },
  { breite: 120, knochen: 20 },
]
/** Nach Kissen sucht er ohne Blick auf Knochen, denn die locken oft vom Kissen weg. */
const VERSUCHE_KISSEN = [
  { breite: 120, knochen: 0 },
  { breite: 480, knochen: 0 },
]
/** So weit hinter dem Kissen gilt es als verpasst. */
const VERPASST = 60

interface Versuch {
  breite: number
  /** So viele px Vorsprung ist ein Knochen wert. */
  knochen: number
}
interface Knoten {
  /** Wie geplant; bei slack > 0 dazu alle Tipps zu früh und zu spät. */
  laeufe: readonly SimState[]
  down: boolean
  wert: number
  tipps: number
  /** Tasten des geplanten Laufs seit `eltern` */
  tasten: readonly boolean[]
  eltern: Knoten | null
}

export function amCheckpoint(level: LevelDef, id: number): SimState {
  const frisch = createSim(level)
  const ort = level.entities.find((e) => e.id === id && e.kind === 'checkpoint')
  if (!ort) throw new Error(`Kein Checkpoint mit id ${id}`)
  // Auch frühere Menschen haben schon geschmust.
  const entities = frisch.entities.map((e): EntityState =>
    e.kind === 'checkpoint' && e.x <= ort.x ? { ...e, phase: 'aktiv' } : e,
  )
  const s = continueRun({ ...frisch, entities, checkpointId: id }, level)
  return { ...s, helped: false, noHit: true, player: { ...s.player, invulnerable: 0 } }
}

function anfang(level: LevelDef, goal: BotZiel): SimState {
  let ab = goal.fromCheckpoint
  if (ab === undefined && goal.pillowId !== undefined) {
    const kissen = level.entities.find((e) => e.id === goal.pillowId && e.kind === 'kissen')
    if (!kissen) throw new Error(`Kein Kissen mit id ${goal.pillowId}`)
    ab = level.entities.filter((e) => e.kind === 'checkpoint' && e.x < kissen.x).at(-1)?.id
  }
  return ab === undefined ? createSim(level) : amCheckpoint(level, ab)
}

/** Lässt einen Lauf n Ticks laufen; null, sobald er für das Ziel nicht mehr taugt. */
function spiele(
  s: SimState,
  level: LevelDef,
  noHit: boolean,
  down: boolean,
  vorher: boolean,
  n: number,
): SimState | null {
  let pressed = down && !vorher
  for (let i = 0; i < n; i++) {
    s = step(s, level, { down, pressed })
    pressed = false
    if (s.status === 'leer' || (noHit && !s.noHit)) return null
    for (const e of s.events) if (e.type === 'sturz') return null
  }
  return s
}

function suche(level: LevelDef, goal: BotZiel, { breite, knochen }: Versuch): boolean[] | null {
  const { slack, noHit, pillowId } = goal
  // Alle Läufe bekommen dieselben Tasten; wer vorher länger wartet, tippt später.
  const warten = slack > 0 ? [slack, 0, 2 * slack] : [0]
  const kissen = level.entities.findIndex((e) => e.id === pillowId)
  const s0 = anfang(level, goal)
  const laeufe0 = warten.map((n) => spiele(s0, level, noHit, false, false, n))
  if (laeufe0.includes(null)) return null

  const hat = (s: SimState) => kissen < 0 || !s.entities[kissen]!.alive
  const fertig = (s: SimState) =>
    s.status === 'ziel' || (kissen >= 0 && hat(s) && s.status === 'schmust' && s.hugTicks > 0)

  /** `extra`: zusätzliche Ticks je Lauf; gibt nach einem Wartepunkt den Versatz zurück. */
  const weiter = (k: Knoten, down: boolean, ticks: number, extra?: readonly number[]): Knoten | null => {
    const laeufe: SimState[] = []
    for (let i = 0; i < k.laeufe.length; i++) {
      const s = spiele(k.laeufe[i]!, level, noHit, down, k.down, ticks + (extra?.[i] ?? 0))
      if (!s) return null
      if (kissen >= 0 && !hat(s) && s.player.x > level.entities[kissen]!.x + VERPASST) return null
      laeufe.push(s)
    }
    const s = laeufe[0]!
    const tipps = k.tipps + (down && !k.down ? 1 : 0)
    return {
      laeufe,
      down,
      tipps,
      wert:
        Math.min(...laeufe.map((l) => l.player.x)) -
        2 * tipps +
        knochen * s.bones +
        (kissen >= 0 && hat(s) ? 1000 : 0),
      tasten: Array<boolean>(ticks + (extra?.[0] ?? 0)).fill(down),
      eltern: k,
    }
  }
  const schluessel = ({ laeufe, down }: Knoten): number => {
    const s = laeufe[0]!
    const p = s.player
    // Blieb ein verschobener Lauf an einer Wand hängen, ist das ein anderer Zustand.
    let z = Math.min(...laeufe.map((l) => Math.round((l.player.x - p.x) / 32))) + 1000
    z = z * 4096 + Math.round(p.x / 8)
    z = z * 256 + Math.round(p.y / 8) + 100
    z = z * 64 + Math.round(p.vy / 60) + 32
    return z * 16 + (s.pillows % 4) * 4 + (s.spinUsed ? 2 : 0) + (down ? 1 : 0)
  }

  const wurzel: Knoten = {
    laeufe: laeufe0 as SimState[],
    down: false,
    wert: 0,
    tipps: 0,
    tasten: Array<boolean>(warten[0]!).fill(false),
    eltern: null,
  }
  const maxRunden = Math.ceil((((level.width * TILE) / level.speed) * HZ * 2) / ENTSCHEID_TICKS)
  let strahl = [wurzel]
  for (let runde = 0; runde < maxRunden && strahl.length > 0; runde++) {
    const neu = new Map<number, Knoten>()
    const nimm = (k: Knoten | null) => {
      if (!k) return
      const z = schluessel(k)
      const da = neu.get(z)
      if (!da || da.wert < k.wert) neu.set(z, k)
    }
    for (const k of strahl) {
      const wartend = k.laeufe.filter((s) => s.status === 'wartet').length
      if (wartend === k.laeufe.length && !k.down) {
        // Der Tipp am Wartepunkt ist die neue Null: Danach gilt der Versatz von vorn.
        nimm(weiter(k, true, 1, warten))
        continue
      }
      nimm(weiter(k, false, ENTSCHEID_TICKS))
      const schmust = k.laeufe.every((s) => s.status === 'schmust' && s.hugTicks > ENTSCHEID_TICKS)
      if (wartend === 0 && !schmust) nimm(weiter(k, true, ENTSCHEID_TICKS))
    }
    strahl = [...neu.values()].sort((a, b) => b.wert - a.wert)
    const ende = strahl.find((k) => k.laeufe.every(fertig))
    if (ende) {
      const teile: (readonly boolean[])[] = []
      for (let k: Knoten | null = ende; k; k = k.eltern) teile.push(k.tasten)
      return teile.reverse().flat()
    }
    strahl.length = Math.min(strahl.length, breite)
  }
  return null
}

/** Taste je Tick ab Start (oder Checkpoint) bis zum Ziel, oder null, wenn der Bot keinen Weg findet. */
export function solve(level: LevelDef, goal: BotZiel): boolean[] | null {
  for (const versuch of goal.pillowId === undefined ? VERSUCHE : VERSUCHE_KISSEN) {
    const band = suche(level, goal, versuch)
    if (band) return band
  }
  return null
}

/** Fehlerfreies Band vom Start bis zum Ziel, zum Abspielen im echten Spiel. */
export function vollesBand(level: LevelDef, slack = 2): boolean[] {
  const band = solve(level, { noHit: true, slack })
  if (!band) throw new Error(`Level ${level.id}: kein fehlerfreier Weg gefunden`)
  return band
}

/** Spielt ein Band ab; `jeTick` sieht jeden Zustand. */
export function spieleBand(
  level: LevelDef,
  band: readonly boolean[],
  start: SimState = createSim(level),
  jeTick?: (s: SimState) => void,
): SimState {
  let s = start
  band.forEach((down, i) => {
    s = step(s, level, { down, pressed: down && !band[i - 1] })
    jeTick?.(s)
  })
  return s
}
