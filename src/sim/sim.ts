// Ablauf eines Laufs. Rein: gleiche Eingaben ergeben immer denselben Zustand.
import type { Input, LevelDef, PlayerAnim, RunResult, SimState } from '../shared/types'
import {
  BUFFER_TICKS,
  COYOTE_TICKS,
  HUG_TICKS,
  INVULNERABLE_TICKS,
  MAX_HEARTS,
  SEGEL_TICKS,
  TICK_MS,
} from './constants'
import {
  bewegeObjekte,
  neueObjekte,
  neuerFlug,
  nachRechts,
  pruefeBlase,
  rette,
  sammle,
  schutzNachSchmusen,
  stosse,
  verliereHerz,
  zurueckgesetzt,
} from './entities'
import { abgestuerzt, bewegeRonja } from './player'

/** So lange zeigt Ronja nach einem Treffer den Schreck. */
const SCHRECK_TICKS = 20
/** In so vielen Ticks springt sie beim Schmusen in die Arme. */
const ARME_TICKS = 12

export function createSim(level: LevelDef): SimState {
  return {
    tick: 0,
    timeMs: 0,
    status: 'laeuft',
    player: {
      x: level.start.x,
      y: level.start.y,
      vx: level.speed,
      vy: 0,
      onGround: true,
      anim: 'lauf',
      animTick: 0,
      invulnerable: 0,
    },
    entities: neueObjekte(level),
    hearts: MAX_HEARTS,
    bones: 0,
    pillows: 0,
    kos: 0,
    chain: 0,
    serie: 0,
    noHit: true,
    helped: false,
    events: [],
    spinUsed: false,
    spinTicks: 0,
    coyote: COYOTE_TICKS,
    buffer: 0,
    ownJump: false,
    hugTicks: 0,
    checkpointId: null,
    hintsDone: [],
    kissen: [],
    segelRest: SEGEL_TICKS,
    gesegelt: false,
    richtung: 1,
    wand: false,
    wandRest: 0,
    wurfX: 0,
    wuerfe: 0,
    schub: 1,
    patzer: 0,
    blase: false,
    rettungStill: 0,
  }
}

/** Zurück an den letzten Checkpoint. Hinweise danach kommen wieder, sonst fehlt die Hilfe beim zweiten Versuch. */
function zumCheckpoint(n: SimState, level: LevelDef): void {
  const ort = level.entities.find((e) => e.id === n.checkpointId) ?? level.start
  n.player = {
    x: ort.x,
    y: ort.y,
    vx: level.speed,
    vy: 0,
    onGround: true,
    anim: 'lauf',
    animTick: 0,
    invulnerable: INVULNERABLE_TICKS,
  }
  n.entities = zurueckgesetzt(n.entities, level)
  n.status = 'laeuft'
  n.chain = 0
  n.spinUsed = false
  n.spinTicks = 0
  n.coyote = COYOTE_TICKS
  n.buffer = 0
  n.ownJump = false
  neuerFlug(n)
  nachRechts(n)
  n.schub = 1
  n.wurfX = 0
  n.wuerfe = 0
  n.hintsDone = n.hintsDone.filter((i) => level.hints[i]!.fromX <= ort.x)
}

function zeige(n: SimState, anim: PlayerAnim): void {
  const p = n.player
  p.animTick = p.anim === anim ? p.animTick + 1 : 0
  p.anim = anim
}

function laufAnim(n: SimState, wirbelt: boolean, getroffen: boolean, segelt: boolean): PlayerAnim {
  const p = n.player
  if (wirbelt) return 'pirouette'
  if (getroffen || (p.anim === 'treffer' && p.animTick < SCHRECK_TICKS - 1)) return 'treffer'
  // Nach Landung oder Abprall in diesem Tick ist die Pirouette wieder frei und das Segeln vorbei.
  if (segelt && n.spinUsed) return 'segeln'
  if (n.wand) return 'wand'
  if (!p.onGround) return p.vy < 0 ? 'sprung' : 'fall'
  return p.vx === 0 ? 'sitz' : 'lauf'
}

function schmuse(n: SimState, level: LevelDef, input: Input): void {
  const p = n.player
  const wo = level.entities[n.entities.findIndex((e) => e.kind === 'ziel' && e.phase === 'aktiv')]
  const ort = wo ?? level.entities.find((e) => e.id === n.checkpointId)!
  const rest = Math.max(1, n.hugTicks - (HUG_TICKS - ARME_TICKS))
  p.x += (ort.x - p.x) / rest
  p.y += (ort.y - p.y) / rest
  // Ein Tipp kurz vor Schluss zählt wie einer kurz vor der Landung.
  n.buffer = input.pressed ? BUFFER_TICKS : Math.max(0, n.buffer - 1)
  n.hugTicks--
  zeige(n, 'schmusen')
  if (n.hugTicks > 0) return
  n.status = wo ? 'ziel' : 'laeuft'
  if (!wo) p.invulnerable = Math.max(p.invulnerable, schutzNachSchmusen(n))
}

function pruefeHinweise(n: SimState, level: LevelDef): void {
  for (let i = 0; i < level.hints.length; i++) {
    const h = level.hints[i]!
    if (n.player.x < h.fromX || n.hintsDone.includes(i)) continue
    n.hintsDone = [...n.hintsDone, i]
    if (!h.waitForTap) continue
    n.status = 'wartet'
    // Wer wartet, muss mit dem Tipp auch etwas auslösen können.
    n.spinUsed = false
    // Der nächste kommt erst nach dem Tipp.
    return
  }
}

/** Ein Tick (1/60 s). Verändert die Eingabe nie; unveränderte Objekte werden geteilt. */
export function step(s: SimState, level: LevelDef, input: Input): SimState {
  if (s.status === 'leer' || s.status === 'ziel') return s.events.length ? { ...s, events: [] } : s

  const n: SimState = { ...s, tick: s.tick + 1, player: { ...s.player }, events: [] }
  if (s.status === 'schmust') {
    schmuse(n, level, input)
    return n
  }
  const hatGewartet = s.status === 'wartet'
  if (hatGewartet) {
    if (!input.pressed) {
      if (n.player.onGround) zeige(n, 'sitz')
      return n
    }
    n.status = 'laeuft'
  }

  n.timeMs += TICK_MS
  if (n.rettungStill > 0) n.rettungStill--
  n.entities = bewegeObjekte(s.entities, level, s.player.x, n.events)
  const segelt = bewegeRonja(n, s, level, input, hatGewartet)

  const p = n.player
  if (sammle(n, level)) {
    p.vx = 0
    p.vy = 0
    p.onGround = true
    n.chain = 0
    n.spinTicks = 0
    n.spinUsed = false
    n.ownJump = false
    neuerFlug(n)
    nachRechts(n)
    n.schub = 1
    n.coyote = COYOTE_TICKS
    n.buffer = 0
    zeige(n, 'schmusen')
    return n
  }

  const gestuerzt = abgestuerzt(p, level)
  if (gestuerzt && !n.blase) {
    verliereHerz(n)
    n.events.push({ type: 'sturz', x: p.x, y: p.y })
    if (n.hearts > 0) {
      zumCheckpoint(n, level)
      pruefeBlase(n)
      return n
    }
  } else {
    // Steigt sie schon, ist sie bereits gerettet und nur noch nicht ganz draussen.
    if (gestuerzt && p.vy >= 0) rette(n)
    const wirbelt = n.spinTicks > 0
    const getroffen = stosse(n, s, level, s.player.invulnerable > 0)
    zeige(n, laufAnim(n, wirbelt, getroffen, segelt))
    if (s.player.invulnerable > 0) p.invulnerable--
    if (n.spinTicks > 0) n.spinTicks--
  }

  if (n.hearts <= 0) {
    n.status = 'leer'
    n.events.push({ type: 'leer', x: p.x, y: p.y })
  } else {
    pruefeHinweise(n, level)
  }
  return n
}

/** «Nochmal!»: am letzten Checkpoint mit vollen Herzen weiter, Herz- und Fehlerfrei-Bonus entfallen. */
export function continueRun(s: SimState, level: LevelDef): SimState {
  const n: SimState = { ...s, hearts: MAX_HEARTS, helped: true, noHit: false, hugTicks: 0, events: [] }
  zumCheckpoint(n, level)
  pruefeBlase(n)
  return n
}

export function toResult(s: SimState, level: LevelDef): RunResult {
  return {
    level: level.id,
    timeMs: Math.round(s.timeMs),
    bones: s.bones,
    pillows: s.pillows,
    kissen: s.kissen,
    kos: s.kos,
    serie: s.serie,
    hearts: s.hearts,
    noHit: s.noHit,
    helped: s.helped,
  }
}
