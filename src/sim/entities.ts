// Geräte, Plattformen und Berührungen.
// EntityState.phase für die Darstellung: Geschirrspüler 'aktiv' = Klappe offen, Backofen 'warnung' = glüht,
// 'aktiv' = Hitzestoss, Waschmaschine 'aktiv' = hüpft, Tumbler 'aktiv' = rollt, Checkpoint und Ziel
// 'aktiv' = schon geschmust. alive = false: k.o. oder eingesammelt.
import type {
  EntityDef,
  EntityKind,
  EntityState,
  LevelDef,
  SimEvent,
  SimState,
  TileKind,
} from '../shared/types'
import {
  BLASE_AB,
  BOUNCE_ENEMY_VY,
  BOUNCE_SOFA_VY,
  DT,
  HUG_TICKS,
  HZ,
  INVULNERABLE_TICKS,
  KLAPPE_LAENGE,
  KLAPPE_OFFEN,
  KLAPPE_ZU,
  MAX_HEARTS,
  OFEN_AN,
  OFEN_AUS,
  OFEN_REICHWEITE,
  OFEN_WARNUNG,
  PLATTFORM_TAKT,
  PLATTFORM_WEG,
  RETTUNG_MELDET,
  RETTUNG_VY,
  ROWS,
  SCHNEEBALL_ABSTAND,
  SCHNEEBALL_STEIGT,
  SCHNEEBALL_TEMPO,
  SCHNEEBALL_WEG,
  SEGEL_TICKS,
  SIZE,
  TILE,
  TUMBLER_VX,
  TUMBLER_WECKT,
  VIEW_MAX_WIDTH,
  WASCHMASCHINE_FLUG,
  WASCHMASCHINE_HUEPFT,
  WASCHMASCHINE_TAKT,
} from './constants'

/** Nur was im Bild sein kann, bewegt sich. So trifft Ronja jedes Gerät immer im gleichen Takt an. */
const AKTIV_VORNE = VIEW_MAX_WIDTH
const AKTIV_HINTEN = 480
/** Weiter weg kann nichts Ronja berühren (halbe Breiten plus Hitzestoss). */
const BERUEHRT = 180
/** Im Fallen gilt auch das als «von oben», wenn die Füsse höchstens so weit unter der Oberkante sind. */
const VON_OBEN = 20
/** Flach und bodennah, damit ein Sprung sicher darüber geht. */
const KLAPPE_HOCH = 12
const HITZE_HOCH = 48
/** Nach dem Schmusen ist Ronja immer kurz unverwundbar, länger, wenn ein Gerät so nah steht. */
const SCHUTZ_TICKS = 45
const SCHUTZ_NAEHE = 320

const [RB, RH] = SIZE.ronja

/** Ausserhalb links und rechts steht eine Wand, oben und unten ist nichts. */
export function kachel(level: LevelDef, r: number, c: number): TileKind {
  if (c < 0 || c >= level.width) return 'boden'
  return level.tiles[r]?.[c] ?? 'leer'
}
export const fest = (k: TileKind) =>
  k === 'boden' || k === 'eis' || k === 'strom_vor' || k === 'strom_zurueck'

export const nah = (e: { x: number }, x: number, abstand: number) => Math.abs(e.x - x) < abstand

const ruht = (d: EntityDef): EntityState => ({
  id: d.id,
  kind: d.kind,
  x: d.x,
  y: d.y,
  alive: true,
  vx: 0,
  vy: 0,
  timer: 0,
  phase: 'ruhe',
})

export const neueObjekte = (level: LevelDef): EntityState[] => level.entities.map(ruht)

/** Nach einem Sturz: Besiegtes und Gesammeltes bleibt weg, der Rest steht wieder am Startplatz. */
export const zurueckgesetzt = (objekte: readonly EntityState[], level: LevelDef): EntityState[] =>
  objekte.map((e, i) =>
    !e.alive || e.kind === 'checkpoint' || e.kind === 'ziel' ? e : ruht(level.entities[i]!),
  )

// Gerundete Tabelle, damit jeder Browser exakt gleich rechnet.
const PENDEL = Array.from(
  { length: PLATTFORM_TAKT },
  (_, t) => Math.round(Math.sin((t / PLATTFORM_TAKT) * 2 * Math.PI) * PLATTFORM_WEG * 100) / 100,
)
export const plattformX = (def: EntityDef, timer: number) => def.x + PENDEL[timer % PLATTFORM_TAKT]!

function rollt(e: EntityState, level: LevelDef): EntityState {
  const x = e.x + TUMBLER_VX * DT
  const c = Math.floor((x - SIZE.tumbler[0] / 2) / TILE)
  const r = Math.round(e.y / TILE)
  const boden = kachel(level, r, c)
  const frei = !fest(kachel(level, r - 1, c)) && (fest(boden) || boden === 'einweg')
  if (frei) return { ...e, x, vx: TUMBLER_VX, timer: e.timer + 1, phase: 'aktiv' }
  return e.vx === 0 ? e : { ...e, vx: 0 }
}

/** Oberkante des Bodens in Spalte c für etwas, das auf Höhe y rollt; unendlich, wo keiner ist. */
function bodenOben(level: LevelDef, c: number, y: number): number {
  let r = Math.ceil(y / TILE)
  if (fest(kachel(level, r - 1, c))) {
    for (r--; fest(kachel(level, r - 1, c)) && r > 0;) r--
    return r * TILE
  }
  for (; r < ROWS; r++) {
    const k = kachel(level, r, c)
    if (k === 'wasser') return Infinity
    if (fest(k) || k === 'einweg') return r * TILE
  }
  return Infinity
}

/** Rollt Ronja nach, auf dem höchsten Boden unter seiner Breite; wo keiner ist, geradeaus. */
function verfolgt(e: EntityState, def: EntityDef, level: LevelDef): EntityState {
  const vx = level.speed * SCHNEEBALL_TEMPO
  const x = e.x + vx * DT
  const halb = SIZE.schneeball[0] / 2
  let ziel = Infinity
  for (let c = Math.floor((x - halb) / TILE), ende = Math.ceil((x + halb) / TILE); c < ende; c++)
    ziel = Math.min(ziel, bodenOben(level, c, e.y))
  if (ziel === Infinity) ziel = e.y
  const y = e.y + Math.max(-SCHNEEBALL_STEIGT, Math.min(SCHNEEBALL_STEIGT, ziel - e.y))
  return { ...e, x, y, vx, timer: e.timer + 1, phase: 'aktiv', alive: x - def.x < SCHNEEBALL_WEG }
}

function bewegt(e: EntityState, def: EntityDef, level: LevelDef, ronjaX: number): EntityState {
  switch (e.kind) {
    case 'waschmaschine': {
      const timer = (e.timer + 1) % WASCHMASCHINE_TAKT
      const t = (timer - (WASCHMASCHINE_TAKT - WASCHMASCHINE_FLUG)) / WASCHMASCHINE_FLUG
      const y = t > 0 ? def.y - 4 * WASCHMASCHINE_HUEPFT * t * (1 - t) : def.y
      return { ...e, timer, y, vy: (y - e.y) * HZ, phase: t >= 0 ? 'aktiv' : 'ruhe' }
    }
    case 'tumbler':
      return e.phase === 'aktiv' || nah(e, ronjaX, TUMBLER_WECKT) ? rollt(e, level) : e
    case 'geschirrspueler': {
      const timer = (e.timer + 1) % (KLAPPE_ZU + KLAPPE_OFFEN)
      return { ...e, timer, phase: timer < KLAPPE_ZU ? 'ruhe' : 'aktiv' }
    }
    case 'backofen': {
      const timer = (e.timer + 1) % (OFEN_AUS + OFEN_AN)
      return {
        ...e,
        timer,
        phase: timer < OFEN_AUS - OFEN_WARNUNG ? 'ruhe' : timer < OFEN_AUS ? 'warnung' : 'aktiv',
      }
    }
    case 'plattform': {
      const timer = (e.timer + 1) % PLATTFORM_TAKT
      const x = plattformX(def, timer)
      return { ...e, timer, x, vx: (x - e.x) * HZ }
    }
    case 'schneeball':
      return e.phase === 'aktiv' || ronjaX >= e.x + SCHNEEBALL_ABSTAND ? verfolgt(e, def, level) : e
    default:
      return e
  }
}

/** Bewegt alles in Reichweite; Unverändertes bleibt dasselbe Objekt. Ein Schneeball meldet, dass er losrollt. */
export function bewegeObjekte(
  alt: EntityState[],
  level: LevelDef,
  ronjaX: number,
  events: SimEvent[],
): EntityState[] {
  let neu: EntityState[] | null = null
  for (let i = 0; i < alt.length; i++) {
    const e = alt[i]!
    const dx = e.x - ronjaX
    if (!e.alive || dx > AKTIV_VORNE) continue
    const rollt = e.kind === 'schneeball' && e.phase === 'aktiv'
    if (dx < -AKTIV_HINTEN && !rollt) continue
    const b = bewegt(e, level.entities[i]!, level, ronjaX)
    if (b === e) continue
    ;(neu ??= alt.slice())[i] = b
    if (e.kind === 'schneeball' && !rollt) events.push({ type: 'schneeball', x: e.x, y: e.y, id: e.id })
  }
  return neu ?? alt
}

const GERAETE: ReadonlySet<EntityKind> = new Set<EntityKind>([
  'waschmaschine',
  'tumbler',
  'geschirrspueler',
  'backofen',
])

const melde = (n: SimState, type: SimEvent['type'], id?: number) =>
  n.events.push({ type, x: n.player.x, y: n.player.y, ...(id === undefined ? {} : { id }) })

function ersetze(n: SimState, i: number, aenderung: Partial<EntityState>): void {
  n.entities = n.entities.slice()
  n.entities[i] = { ...n.entities[i]!, ...aenderung }
}

/** Überlappt Ronja das Rechteck [l, r] × [o, u]? */
const trifft = (p: SimState['player'], l: number, r: number, o: number, u: number) =>
  p.x + RB / 2 > l && p.x - RB / 2 < r && p.y > o && p.y - RH < u

export const beruehrt = (p: SimState['player'], e: EntityState) => {
  const [b, h] = SIZE[e.kind]
  return trifft(p, e.x - b / 2, e.x + b / 2, e.y - h, e.y)
}

/** Landung, Abprall und Neustart füllen die Segelzeit. */
export function neuerFlug(n: SimState): void {
  n.segelRest = SEGEL_TICKS
  n.gesegelt = false
}

/** Landung, Sofa, Mensch und Neustart: Ronja läuft wieder nach rechts und ist von der Wand weg. */
export function nachRechts(n: SimState): void {
  n.richtung = 1
  n.wand = false
  n.wandRest = 0
}

/** Mit der Rettungsblase kostet nichts mehr ein Herz. */
export function verliereHerz(n: SimState): void {
  if (n.blase) return
  n.hearts--
  n.patzer++
  n.noHit = false
}

/** Nach zu vielen Patzern im selben Abschnitt kommt die Blase, aber nie, solange kein Herz mehr da ist. */
export function pruefeBlase(n: SimState): void {
  if (n.blase || n.patzer < BLASE_AB || n.hearts <= 0) return
  n.blase = true
  n.helped = true
  melde(n, 'blase')
}

/** Nummer eines Kissens von links, ab 0. */
export const kissenNummer = (level: LevelDef, i: number): number => {
  const { x } = level.entities[i]!
  return level.entities.filter((e, k) => e.kind === 'kissen' && (e.x < x || (e.x === x && k < i))).length
}

/**
 * Knochen, Kissen, Checkpoint, Ziel. Liefert true, sobald geschmust wird; dann zählt in diesem Tick kein Treffer.
 * Menschen fangen Ronja in jeder Höhe auf: Niemand soll sie überspringen.
 */
export function sammle(n: SimState, level: LevelDef): boolean {
  const p = n.player
  let schmust = false
  for (let i = 0; i < n.entities.length; i++) {
    const e = n.entities[i]!
    if (!e.alive || !nah(e, p.x, BERUEHRT)) continue
    if (e.kind === 'knochen' || e.kind === 'kissen') {
      if (!beruehrt(p, e)) continue
      if (e.kind === 'knochen') n.bones++
      else {
        n.pillows++
        n.kissen = [...n.kissen, kissenNummer(level, i)]
      }
      melde(n, e.kind, e.id)
      ersetze(n, i, { alive: false })
    } else if (e.kind === 'checkpoint' || e.kind === 'ziel') {
      const halb = SIZE[e.kind][0] / 2
      if (e.phase === 'aktiv' || !trifft(p, e.x - halb, e.x + halb, -Infinity, level.entities[i]!.y)) continue
      if (e.kind === 'checkpoint') {
        n.checkpointId = e.id
        n.hearts = Math.min(MAX_HEARTS, n.hearts + 1)
        n.patzer = 0
        n.blase = false
      }
      melde(n, e.kind, e.id)
      ersetze(n, i, { phase: 'aktiv' })
      schmust = true
    }
  }
  if (schmust) {
    n.status = 'schmust'
    n.hugTicks = HUG_TICKS
  }
  return schmust
}

/** Höhe für den Abprall: auf die Oberkante, aber nie mit dem Kopf in die Decke. */
function angehoben(level: LevelDef, x: number, y: number, oben: number): number {
  if (y <= oben) return y
  const r = Math.floor((oben - RH) / TILE)
  for (let c = Math.floor((x - RB / 2) / TILE), ende = Math.ceil((x + RB / 2) / TILE) - 1; c <= ende; c++) {
    if (fest(kachel(level, r, c))) return Math.min(y, (r + 1) * TILE + RH)
  }
  return oben
}

function pralltAb(n: SimState, level: LevelDef, oben: number, vy: number): void {
  const p = n.player
  p.y = angehoben(level, p.x, p.y, oben)
  p.vy = Math.min(p.vy, vy)
  p.onGround = false
  n.ownJump = false
  n.spinUsed = false
  n.coyote = 0
  n.buffer = 0
  n.wand = false
  n.wandRest = 0
  neuerFlug(n)
}

/** Die Rettungsblase federt Ronja aus Abgrund oder Wasser zurück. */
export function rette(n: SimState): void {
  if (n.rettungStill === 0) {
    melde(n, 'gerettet')
    n.rettungStill = RETTUNG_MELDET
  }
  // Unter der letzten Zeile gibt es keine Wände: Dort liefe sie unter den Boden und käme nie mehr hoch.
  n.player.y = Math.min(n.player.y, ROWS * TILE + RH - 1)
  n.player.vy = RETTUNG_VY
  n.player.onGround = false
  n.ownJump = false
  n.spinUsed = false
  n.spinTicks = 0
  n.coyote = 0
  n.buffer = 0
  n.chain = 0
  neuerFlug(n)
  nachRechts(n)
}

/** Geräte und Sofa. Ein k.o. im selben Tick geht einem Treffer vor. Liefert true bei einem Treffer. */
export function stosse(n: SimState, alt: SimState, level: LevelDef, warUnverwundbar: boolean): boolean {
  const p = n.player
  // Stand vor allen Abprallern, damit die Reihenfolge der Objekte egal ist.
  const vorher = { ...p }
  const faellt = p.vy > 0
  const wirbelt = n.spinTicks > 0
  // Vor der Bewegung; am Boden zählt nur, wer wirklich von oben kommt.
  const vonOben = (obenVorher: number) =>
    alt.player.y <= obenVorher + (faellt && !vorher.onGround ? VON_OBEN : 0)
  let getroffen = false
  let ko = false
  for (let i = 0; i < n.entities.length; i++) {
    const e = n.entities[i]!
    if (!e.alive || !nah(e, p.x, BERUEHRT)) continue
    if (e.kind === 'sofa') {
      const oben = e.y - SIZE.sofa[1]
      if (faellt && beruehrt(vorher, e) && vonOben(oben)) {
        pralltAb(n, level, oben, BOUNCE_SOFA_VY)
        n.spinTicks = 0
        nachRechts(n)
        melde(n, 'sofa', e.id)
      }
      continue
    }
    if (e.kind === 'schneeball') {
      // Nichts besiegt ihn. Er zerplatzt bei jeder Berührung, damit er nie zweimal trifft.
      if (e.phase === 'aktiv' && beruehrt(vorher, e)) {
        ersetze(n, i, { alive: false, vx: 0 })
        getroffen = true
      }
      continue
    }
    if (!GERAETE.has(e.kind)) continue

    const [b, h] = SIZE[e.kind]
    const koerper = beruehrt(vorher, e)
    const offen = e.phase === 'aktiv'
    const klappe =
      e.kind === 'geschirrspueler' &&
      offen &&
      trifft(vorher, e.x - b / 2 - KLAPPE_LAENGE, e.x - b / 2, e.y - KLAPPE_HOCH, e.y)
    const hitze =
      e.kind === 'backofen' &&
      offen &&
      trifft(vorher, e.x - b / 2 - OFEN_REICHWEITE, e.x - b / 2, e.y - HITZE_HOCH, e.y)
    if (!koerper && !klappe && !hitze) continue

    const draufgesprungen = koerper && vonOben(alt.entities[i]!.y - h)
    if (draufgesprungen || (wirbelt && (koerper || klappe))) {
      ko = true
      n.kos++
      n.chain++
      n.serie += n.chain - 1
      ersetze(n, i, { alive: false, vx: 0, vy: 0 })
      melde(n, 'ko', e.id)
      if (draufgesprungen) pralltAb(n, level, e.y - h, BOUNCE_ENEMY_VY)
    } else if (!wirbelt) {
      getroffen = true
    }
  }
  if (!getroffen || ko || warUnverwundbar) return false
  verliereHerz(n)
  p.invulnerable = INVULNERABLE_TICKS
  melde(n, 'treffer')
  pruefeBlase(n)
  return true
}

export const schutzNachSchmusen = (n: SimState): number =>
  n.entities.some((e) => e.alive && GERAETE.has(e.kind) && nah(e, n.player.x, SCHUTZ_NAEHE))
    ? INVULNERABLE_TICKS
    : SCHUTZ_TICKS
