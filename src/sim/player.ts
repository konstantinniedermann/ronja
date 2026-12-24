// Ronjas Bewegung: Springen, Pirouette, Schwerkraft, Gelände. Verändert nur den übergebenen Entwurf.
import type { EntityState, Input, LevelDef, SimEvent, SimState } from '../shared/types'
import { beruehrt, fest, kachel, nah, neuerFlug, plattformX } from './entities'
import {
  BUFFER_TICKS,
  COYOTE_EIS,
  COYOTE_TICKS,
  DT,
  GRAVITY,
  JUMP_CUT_VY,
  JUMP_MIN_HEIGHT,
  JUMP_VY,
  MAX_FALL,
  ROWS,
  SEGEL_FALL,
  SEGEL_TICKS,
  SIZE,
  SPIN_GRAVITY,
  SPIN_TICKS,
  SPIN_VY,
  TILE,
  WIND_KRAFT,
  WIND_STEIGT,
} from './constants'

type Player = SimState['player']
type Koerper = Pick<Player, 'x' | 'y' | 'vx' | 'vy' | 'onGround'>
type Untergrund = 'luft' | 'fest' | 'eis'

const HALB = SIZE.ronja[0] / 2
const HOCH = SIZE.ronja[1]
const FALL = GRAVITY * DT

/** Erst ab diesem vy ist die Mindesthöhe erreicht und Loslassen kappt den Sprung. */
const KAPPEN_AB = (() => {
  let vy = JUMP_VY
  for (let h = 0; h < JUMP_MIN_HEIGHT; h -= vy * DT) vy += FALL
  return vy
})()

const links = (x: number) => Math.floor((x - HALB) / TILE)
const rechts = (x: number) => Math.ceil((x + HALB) / TILE) - 1

/** Was die Füsse in Zeile r trägt. Eis nur, wenn nichts Griffiges dabei ist. */
function untergrund(level: LevelDef, x: number, r: number): Untergrund {
  let u: Untergrund = 'luft'
  for (let c = links(x), ende = rechts(x); c <= ende; c++) {
    const k = kachel(level, r, c)
    if (k === 'boden' || k === 'einweg') return 'fest'
    if (k === 'eis') u = 'eis'
  }
  return u
}

const ueberPlattform = (x: number, px: number) => Math.abs(x - px) < HALB + SIZE.plattform[0] / 2

/** Ein Tick Bewegung um dx und vy. `vor`: so viele Ticks sind die Plattformen dem Zustand voraus. */
function bewege(
  p: Koerper,
  dx: number,
  level: LevelDef,
  objekte: readonly EntityState[],
  plattformen: readonly number[],
  vor: number,
): Untergrund {
  p.vx = level.speed
  p.x += dx
  const c = rechts(p.x)
  for (let r = Math.floor((p.y - HOCH) / TILE), ende = Math.ceil(p.y / TILE) - 1; r <= ende; r++) {
    if (fest(kachel(level, r, c))) {
      p.x = c * TILE - HALB
      p.vx = 0
      break
    }
  }

  const vorher = p.y
  p.y += p.vy * DT
  p.onGround = false
  if (p.vy < 0) {
    const r = Math.floor((p.y - HOCH) / TILE)
    for (let k = links(p.x), ende = rechts(p.x); k <= ende; k++) {
      if (fest(kachel(level, r, k))) {
        p.y = (r + 1) * TILE + HOCH
        p.vy = 0
        break
      }
    }
    return 'luft'
  }

  let u: Untergrund = 'luft'
  let oben = Infinity
  const r = Math.floor(p.y / TILE)
  if (vorher <= r * TILE) {
    u = untergrund(level, p.x, r)
    if (u !== 'luft') oben = r * TILE
  }
  for (const i of plattformen) {
    const y = objekte[i]!.y - SIZE.plattform[1]
    if (y >= oben || vorher > y || p.y < y) continue
    const x = vor === 0 ? objekte[i]!.x : plattformX(level.entities[i]!, objekte[i]!.timer + vor)
    if (ueberPlattform(p.x, x)) {
      oben = y
      u = 'fest'
    }
  }
  if (u !== 'luft') {
    p.y = oben
    p.vy = 0
    p.onGround = true
  }
  return u
}

const schwerkraft = (p: Koerper, faktor: number) => {
  p.vy = Math.min(p.vy + FALL * faktor, MAX_FALL)
}

/** Setzt Ronja so bald auf, dass ein Tipp jetzt den nächsten Sprung meint? Das Sofa zählt als Landung. */
function landetBald(n: SimState, level: LevelDef, plattformen: readonly number[]): boolean {
  const { x, y, vx, vy, onGround } = n.player
  const probe: Koerper = { x, y, vx, vy, onGround }
  for (let i = 0; i <= BUFFER_TICKS; i++) {
    const vorher = probe.y
    schwerkraft(probe, i < n.spinTicks ? SPIN_GRAVITY : 1)
    if (bewege(probe, level.speed * DT, level, n.entities, plattformen, i) !== 'luft') return true
    if (probe.vy <= 0) continue
    for (const e of n.entities) {
      if (e.kind !== 'sofa' || !nah(e, probe.x, SIZE.sofa[0] / 2 + HALB)) continue
      const oben = e.y - SIZE.sofa[1]
      if (vorher <= oben && probe.y > oben) return true
    }
  }
  return false
}

const melde = (n: SimState, type: SimEvent['type']) => n.events.push({ type, x: n.player.x, y: n.player.y })

function eingabe(
  n: SimState,
  level: LevelDef,
  input: Input,
  hatGewartet: boolean,
  plattformen: readonly number[],
): void {
  const p = n.player
  if ((input.pressed || n.buffer > 0) && (p.onGround || n.coyote > 0)) {
    p.vy = JUMP_VY
    p.onGround = false
    n.ownJump = true
    n.spinUsed = false
    n.spinTicks = 0
    n.coyote = 0
    n.buffer = 0
    melde(n, 'sprung')
  } else if (input.pressed) {
    if (!n.spinUsed && (hatGewartet || !landetBald(n, level, plattformen))) {
      p.vy = Math.min(p.vy, SPIN_VY)
      n.spinUsed = true
      n.spinTicks = SPIN_TICKS
      n.ownJump = false
      n.buffer = 0
      melde(n, 'pirouette')
    } else {
      n.buffer = BUFFER_TICKS
    }
  }
  // Mit der Rettungsblase geht jeder Sprung auf volle Höhe, sonst hinge an Stufen fest, wer nur kurz tippt.
  if (!input.down && !n.blase && n.ownJump && p.vy >= KAPPEN_AB && p.vy < JUMP_CUT_VY) p.vy = JUMP_CUT_VY
}

/**
 * Nach der Pirouette trägt die gehaltene Taste. Ersetzt dann die Schwerkraft und liefert true.
 * Ein gemerkter Tipp geht vor: Er meint den nächsten Sprung, und Segeln verzögerte die Landung, bis er verfällt.
 */
function segle(n: SimState, level: LevelDef, input: Input): boolean {
  const p = n.player
  if (!input.down || n.buffer > 0 || !n.spinUsed || n.spinTicks > 0 || p.onGround) return false
  if (!level.kann.includes('segeln')) return false
  if (n.entities.some((e) => e.kind === 'wind' && beruehrt(p, e))) {
    n.segelRest = SEGEL_TICKS
    p.vy =
      p.vy < WIND_STEIGT
        ? Math.min(p.vy + FALL, WIND_STEIGT)
        : Math.max(Math.min(p.vy, SEGEL_FALL) - WIND_KRAFT * DT, WIND_STEIGT)
  } else {
    if (p.vy + FALL <= 0 || n.segelRest === 0) return false
    n.segelRest--
    p.vy = Math.min(p.vy + FALL, SEGEL_FALL)
  }
  if (!n.gesegelt) melde(n, 'segeln')
  n.gesegelt = true
  return true
}

/**
 * Eingabe → Schwerkraft → Bewegung. Liefert true, wenn Ronja segelt.
 * `alt` ist der Zustand davor, n.entities ist bereits bewegt.
 */
export function bewegeRonja(
  n: SimState,
  alt: SimState,
  level: LevelDef,
  input: Input,
  hatGewartet: boolean,
): boolean {
  const p = n.player
  const warAmBoden = p.onGround
  const plattformen: number[] = []
  for (let i = 0; i < n.entities.length; i++) {
    if (n.entities[i]!.kind === 'plattform' && nah(n.entities[i]!, p.x, 300)) plattformen.push(i)
  }

  let dx = level.speed * DT
  if (warAmBoden && untergrund(level, p.x, p.y / TILE) === 'luft') {
    for (const i of plattformen) {
      const davor = alt.entities[i]!
      if (davor.y - SIZE.plattform[1] === p.y && ueberPlattform(p.x, davor.x)) {
        dx += n.entities[i]!.x - davor.x
        break
      }
    }
  }

  eingabe(n, level, input, hatGewartet, plattformen)
  const segelt = segle(n, level, input)
  if (!segelt) schwerkraft(p, n.spinTicks > 0 ? SPIN_GRAVITY : 1)
  const u = bewege(p, dx, level, n.entities, plattformen, 0)

  if (u !== 'luft') {
    n.coyote = u === 'eis' ? COYOTE_EIS : COYOTE_TICKS
    n.chain = 0
    n.spinTicks = 0
    n.spinUsed = false
    n.ownJump = false
    neuerFlug(n)
    if (!warAmBoden) melde(n, 'landung')
  } else {
    if (!warAmBoden && n.coyote > 0) n.coyote--
    if (!input.pressed && n.buffer > 0) n.buffer--
  }
  return segelt
}

/** So tief darf Ronja ins Wasser tauchen, damit die Nachsicht nach der Kante auch am Ufer gilt. */
const WASSER_TIEFE = 16

export function abgestuerzt(p: Koerper, level: LevelDef): boolean {
  if (p.y - HOCH > ROWS * TILE) return true
  const r = Math.floor((p.y - WASSER_TIEFE) / TILE)
  for (let c = links(p.x), ende = rechts(p.x); c <= ende; c++) {
    if (kachel(level, r, c) === 'wasser') return true
  }
  return false
}
