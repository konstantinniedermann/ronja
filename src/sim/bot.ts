// Lösungs-Bot: beweist, dass Levels und Kissen schaffbar sind, und liefert Tastenbänder zum Abspielen.
// Beam Search über `step`. Ein Band enthält je Tick, ob die Taste gedrückt ist; ein Tipp ist der Wechsel auf true.
import type { EntityState, Faehigkeit, LevelDef, SimEvent, SimState } from '../shared/types'
import { DT, GRAVITY, HZ, TILE, WAND_FALL } from './constants'
import { schubAuf, untergrund } from './player'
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
/**
 * Meist reicht ein schmaler Strahl; erst wenn er scheitert, rechnet der Bot breiter. Der Pflichtweg kommt ohne
 * Segeln und Wandsprung aus. Darum sucht er zuerst ohne: Sonst füllen lauter Varianten derselben Stelle den Strahl.
 */
const VERSUCHE: readonly Versuch[] = [
  { breite: 24, knochen: 20 },
  { breite: 24, knochen: 0 },
  { breite: 120, knochen: 20 },
  { breite: 120, knochen: 0, mit: ['segeln'] },
  { breite: 120, knochen: 0, mit: ['wandsprung'] },
  { breite: 480, knochen: 0, mit: ['segeln', 'wandsprung'] },
]
/** Nach Kissen sucht er ohne Blick auf Knochen, denn die locken oft vom Kissen weg. */
const VERSUCHE_KISSEN: readonly Versuch[] = [
  { breite: 120, knochen: 0 },
  { breite: 120, knochen: 0, mit: ['segeln'] },
  { breite: 120, knochen: 0, mit: ['wandsprung'] },
  { breite: 480, knochen: 0 },
  { breite: 480, knochen: 0, mit: ['segeln'] },
  { breite: 480, knochen: 0, mit: ['segeln', 'wandsprung'] },
]
/** So weit hinter dem Kissen gilt es als verpasst. */
const VERPASST = 60

/** Ein Tipp, wie ihn die drei Läufe (geplant, zu früh, zu spät) erleben. */
export interface BotTipp {
  /** Ort des geplanten Laufs in px */
  x: number
  /** Abstand jedes Laufs zum geplanten, in Ticks Laufweg */
  versatz: readonly number[]
  /** Ein Lauf stand an einer Wand oder am Wartepunkt: Dort ist jeder Tipp derselbe, egal wann er kommt. */
  steht: boolean
}
export interface BotLoesung {
  band: boolean[]
  tipps: BotTipp[]
}

interface Versuch {
  breite: number
  /** So viele px Vorsprung ist ein Knochen wert. */
  knochen: number
  /** Fähigkeiten, die der Weg benutzen darf. */
  mit?: readonly Faehigkeit[]
}
/** Ab dem ersten Wandsprung bis zur Landung: Wert, Ort und Höhe beim Abstossen. */
interface Klettern {
  wert: number
  x: number
  y: number
}
interface Knoten {
  /** Wie geplant; bei slack > 0 dazu alle Tipps zu früh und zu spät. */
  laeufe: readonly SimState[]
  down: boolean
  wert: number
  /** Klettern zwischen Wänden kostet Zeit und führt nach links. Beides wird erlassen, wenn es etwas bringt. */
  klettert: Klettern | null
  erlassen: number
  tipps: number
  /** nur wenn dieser Knoten mit einem neuen Tipp beginnt */
  tipp: BotTipp | null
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

/** Lässt einen Lauf n Ticks laufen; null, sobald er für das Ziel nicht mehr taugt oder etwas Verbotenes tut. */
function spiele(
  s: SimState,
  level: LevelDef,
  noHit: boolean,
  erlaubt: (e: SimEvent) => boolean,
  down: boolean,
  vorher: boolean,
  n: number,
): SimState | null {
  let pressed = down && !vorher
  for (let i = 0; i < n; i++) {
    s = step(s, level, { down, pressed })
    pressed = false
    if (s.status === 'leer' || (noHit && !s.noHit)) return null
    for (const e of s.events) if (!erlaubt(e)) return null
  }
  return s
}

/** Ticks, die ein Lauf von a bis b braucht, wenn unterwegs Strömung liegt. */
export function laufzeit(level: LevelDef, a: SimState, b: SimState): number {
  const proTick = level.speed / HZ
  if (!a.player.onGround || !b.player.onGround) {
    return (((b.player.x - a.player.x) / proTick) * a.richtung) / ((a.schub + b.schub) / 2)
  }
  const [von, bis] = a.player.x < b.player.x ? [a, b] : [b, a]
  let x = von.player.x
  let schub = von.schub
  let ticks = 0
  const oben = Math.min(a.player.y, b.player.y) / TILE
  const unten = Math.max(a.player.y, b.player.y) / TILE
  while (x < bis.player.x) {
    const schritt = Math.min(proTick * schub, bis.player.x - x)
    ticks += schritt / (proTick * schub)
    x += schritt
    // An einer Stufe liegt unter dem höheren Boden nur Füllung; der untere zählt erst, wo der obere fehlt.
    const u = untergrund(level, x, oben)
    schub = schubAuf(u === 'luft' ? untergrund(level, x, unten) : u)
  }
  return von === a ? ticks : -ticks
}

function suche(level: LevelDef, goal: BotZiel, { breite, knochen, mit = [] }: Versuch): BotLoesung | null {
  const { slack, noHit, pillowId } = goal
  const segeln = mit.includes('segeln')
  const klettern = mit.includes('wandsprung')
  let abgestossen = false
  const erlaubt = ({ type }: SimEvent): boolean => {
    if (type === 'wandsprung') abgestossen = true
    return type !== 'sturz' && (segeln || type !== 'segeln') && (klettern || type !== 'wandsprung')
  }
  // Alle Läufe bekommen dieselben Tasten; wer vorher länger wartet, tippt später.
  const warten = slack > 0 ? [slack, 0, 2 * slack] : [0]
  const kissen = level.entities.findIndex((e) => e.id === pillowId)
  const s0 = anfang(level, goal)
  const laeufe0 = warten.map((n) => spiele(s0, level, noHit, erlaubt, false, false, n))
  if (laeufe0.includes(null)) return null

  const hat = (s: SimState) => kissen < 0 || !s.entities[kissen]!.alive
  const fertig = (s: SimState) =>
    s.status === 'ziel' || (kissen >= 0 && hat(s) && s.status === 'schmust' && s.hugTicks > 0)

  const proTick = level.speed / HZ
  const mitStrom = level.tiles.some((zeile) => zeile.some((k) => k === 'strom_vor' || k === 'strom_zurueck'))
  const baelle = level.entities.flatMap((e, i) => (e.kind === 'schneeball' ? [i] : []))

  /** An derselben Wand zählt nicht der Ort, sondern wie weit der Lauf im Steigen oder Rutschen ist. */
  const anWand = (s: SimState) => !s.player.onGround && s.player.vx === 0 && s.status === 'laeuft'
  const wandzeit = (a: SimState, b: SimState): number =>
    a.wand && b.wand
      ? (b.player.y - a.player.y) / (WAND_FALL * DT)
      : !a.wand && !b.wand
        ? (b.player.vy - a.player.vy) / (GRAVITY * DT)
        : 0
  /** So viele Ticks ist jeder Lauf dem geplanten voraus. */
  const vorsprung = (k: Knoten): number[] => {
    const a = k.laeufe[0]!
    return k.laeufe.map((b) => {
      if (a === b) return 0
      if (klettern && anWand(a) && anWand(b) && a.player.x === b.player.x) return wandzeit(a, b)
      if (mitStrom) return laufzeit(level, a, b)
      return ((b.player.x - a.player.x) / proTick) * a.richtung
    })
  }
  const tippAus = (k: Knoten): BotTipp => ({
    x: k.laeufe[0]!.player.x,
    versatz: vorsprung(k),
    steht: k.laeufe.some((s) => s.status === 'wartet' || (s.player.vx === 0 && s.player.onGround)),
  })

  /** `extra`: zusätzliche Ticks je Lauf, um den Versatz herzustellen. */
  const weiter = (k: Knoten, down: boolean, ticks: number, extra?: readonly number[]): Knoten | null => {
    const davor = k.laeufe[0]!
    abgestossen = false
    const laeufe: SimState[] = []
    for (let i = 0; i < k.laeufe.length; i++) {
      const s = spiele(k.laeufe[i]!, level, noHit, erlaubt, down, k.down, ticks + (extra?.[i] ?? 0))
      if (!s) return null
      if (kissen >= 0 && !hat(s) && s.player.x > level.entities[kissen]!.x + VERPASST) return null
      laeufe.push(s)
    }
    const s = laeufe[0]!
    const tipps = k.tipps + (down && !k.down ? 1 : 0)
    // Verglichen wird bei gleicher Zeit: Wer länger wartete, ist nicht weiter.
    let wert =
      Math.min(...laeufe.map((l) => l.player.x)) -
      proTick * s.tick -
      2 * tipps +
      knochen * s.bones +
      (kissen >= 0 && hat(s) ? 1000 : 0)
    let { klettert, erlassen } = k
    if (klettern) {
      if (!klettert && abgestossen) klettert = { wert: k.wert, x: davor.player.x, y: davor.player.y }
      wert += erlassen
      if (klettert) {
        // Der tiefste Lauf zählt, sonst gewinnen Wege, die nur im geplanten Takt gelingen.
        const tief = Math.max(...laeufe.map((l) => l.player.y))
        // Höhe ist der Fortschritt, bis sie wieder steht. Danach gilt der Erlass nur, wenn sie darüber kam.
        const bisher = klettert.wert + (klettert.y - tief) / 2
        if (laeufe.some((l) => !l.player.onGround)) wert = Math.max(wert, bisher)
        else {
          if (tief < klettert.y || laeufe.every((l) => l.player.x > klettert!.x)) {
            erlassen += Math.max(0, klettert.wert - wert)
            wert = Math.max(wert, klettert.wert)
          }
          klettert = null
        }
      }
    }
    return {
      laeufe,
      down,
      klettert,
      erlassen,
      tipps,
      tipp: down && !k.down ? tippAus(k) : null,
      wert,
      tasten: Array<boolean>(ticks + (extra?.[0] ?? 0)).fill(down),
      eltern: k,
    }
  }
  /**
   * Ein neuer Tipp. An Wänden und Stufen holen die Läufe einander ein; darum warten sie vor jedem Tipp so lange,
   * bis der frühe und der späte wieder um slack auseinanderliegen.
   */
  const tippe = (k: Knoten): Knoten | null => {
    let bereit = k
    // Mehrmals, weil bewegte Plattformen die Läufe beim Warten verschieden weit tragen.
    for (let i = 0; i < 6; i++) {
      if (bereit.laeufe.some((s) => s.status !== 'laeuft')) return null
      const genau = bereit.laeufe.some((s) => s.schub !== 1)
      const fehlt = vorsprung(bereit).map((v, i) => {
        const f = warten[i]! - warten[0]! - v
        // In der Strömung liegen die Läufe um Bruchteile eines Ticks daneben: lieber etwas weiter als zu knapp.
        return !genau ? f : i === 1 ? Math.floor(f + 1e-6) : Math.ceil(f - 1e-6)
      })
      const wenigste = Math.min(...fehlt)
      const extra = fehlt.map((v) => Math.round(v - wenigste))
      if (extra.every((n) => n === 0)) break
      const gewartet = weiter(bereit, false, 0, extra)
      if (!gewartet) return null
      bereit = gewartet
    }
    if (bereit.laeufe.some((s) => s.status !== 'laeuft')) return null
    return weiter(bereit, true, ENTSCHEID_TICKS)
  }
  const schluessel = ({ laeufe, down }: Knoten): number | string => {
    const s = laeufe[0]!
    const p = s.player
    // Blieb ein verschobener Lauf an einer Wand hängen, ist das ein anderer Zustand.
    let z = Math.min(...laeufe.map((l) => Math.round((l.player.x - p.x) / 32))) + 1000
    z = z * 4096 + Math.round(p.x / 8)
    z = z * 256 + Math.round(p.y / 8) + 100
    z = z * 64 + Math.round(p.vy / 60) + 32
    // Wer noch segeln oder sich gleich vom Wind tragen lassen kann, ist nicht dort, wo er scheint.
    if (segeln) z = z * 32 + (s.spinUsed ? Math.ceil(s.segelRest / 4) + (s.spinTicks > 0 ? 16 : 0) : 0)
    // Das Tempo in der Luft und der Vorsprung auf den Schneeball sieht man dem Ort nicht an.
    if (mitStrom) z = z * 3 + (s.schub > 1 ? 2 : s.schub < 1 ? 1 : 0)
    for (const i of baelle) {
      const e = s.entities[i]!
      if (!e.alive || e.phase !== 'aktiv') continue
      z = z * 32 + Math.max(0, Math.min(31, Math.round((p.x - e.x) / 16)))
      break
    }
    z = z * 16 + (s.pillows % 4) * 4 + (s.spinUsed ? 2 : 0) + (down ? 1 : 0)
    if (!klettern) return z
    // An der Wand haben alle Läufe denselben Ort, unterscheiden sich aber in Höhe und Richtung.
    return laeufe.reduce((t, l) => `${t} ${l.richtung * (Math.round((l.player.y - p.y) / 12) + 100)}`, `${z}`)
  }

  const wurzel: Knoten = {
    laeufe: laeufe0 as SimState[],
    down: false,
    wert: 0,
    klettert: null,
    erlassen: 0,
    tipps: 0,
    tipp: null,
    tasten: Array<boolean>(warten[0]!).fill(false),
    eltern: null,
  }
  const maxRunden = Math.ceil((((level.width * TILE) / level.speed) * HZ * 2) / ENTSCHEID_TICKS)
  // Zwischen zwei Wänden kommt sonst derselbe Zustand immer wieder und füllt den Strahl.
  const gesehen = new Set<number | string>()
  let strahl = [wurzel]
  for (let runde = 0; runde < maxRunden && strahl.length > 0; runde++) {
    const neu = new Map<number | string, Knoten>()
    const nimm = (k: Knoten | null) => {
      if (!k) return
      const z = schluessel(k)
      if (k.klettert && gesehen.has(z)) return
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
      nimm(k.down ? weiter(k, true, ENTSCHEID_TICKS) : tippe(k))
    }
    strahl = [...neu.values()].sort((a, b) => b.wert - a.wert)
    const ende = strahl.find((k) => k.laeufe.every(fertig))
    if (ende) {
      const teile: (readonly boolean[])[] = []
      const tipps: BotTipp[] = []
      for (let k: Knoten | null = ende; k; k = k.eltern) {
        teile.push(k.tasten)
        if (k.tipp) tipps.push(k.tipp)
      }
      return { band: teile.reverse().flat(), tipps: tipps.reverse() }
    }
    strahl.length = Math.min(strahl.length, breite)
    for (const k of strahl) if (k.klettert) gesehen.add(schluessel(k))
  }
  return null
}

/** Wie `solve`, dazu jeder Tipp mit seinem Versatz. */
export function loese(level: LevelDef, goal: BotZiel): BotLoesung | null {
  for (const versuch of goal.pillowId === undefined ? VERSUCHE : VERSUCHE_KISSEN) {
    if (versuch.mit?.some((f) => !level.kann.includes(f))) continue
    const loesung = suche(level, goal, versuch)
    if (loesung) return loesung
  }
  return null
}

/** Taste je Tick ab Start (oder Checkpoint) bis zum Ziel, oder null, wenn der Bot keinen Weg findet. */
export const solve = (level: LevelDef, goal: BotZiel): boolean[] | null => loese(level, goal)?.band ?? null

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
