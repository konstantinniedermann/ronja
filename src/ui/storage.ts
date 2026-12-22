// Spielstand auf dem Gerät. Ist localStorage gesperrt oder voll, gilt der Stand im RAM.
import type { LevelId } from '../shared/types'
import { neuesProfil, nickSchluessel, saeubereNick } from './bestenliste'

export interface Profil {
  nick: string
  unlocked: LevelId
  stars: Partial<Record<LevelId, [boolean, boolean, boolean]>>
  best: Partial<Record<LevelId, { score: number; at: number }>>
}
export interface Save {
  version: 1
  profile: Profil[]
  aktiv: number
  sound: boolean
  storySeen: boolean
}

const SCHLUESSEL = 'ronja'
const LEVELS: readonly LevelId[] = [0, 1, 2, 3, 4, 5]

/** Der letzte bekannte Stand. Er gilt nur, wenn das Lesen oder das letzte Schreiben scheiterte. */
let stand: Save | undefined
let ungesichert = false
/** Wer in diesem Tab spielt. Der Platz zählt, wenn das Profil anderswo umbenannt wurde: Profile fallen nie weg. */
let spieler: { name: string; platz: number } | undefined
let erbeten = false

type Felder = Record<string, unknown>
const istObjekt = (w: unknown): w is Felder => typeof w === 'object' && w !== null && !Array.isArray(w)
const istZahl = (w: unknown): w is number => typeof w === 'number' && Number.isFinite(w) && w >= 0

function leer(): Save {
  return { version: 1, profile: [neuesProfil()], aktiv: 0, sound: true, storySeen: false }
}

function leseProfil(roh: Felder): Profil {
  const p = neuesProfil(typeof roh.nick === 'string' ? saeubereNick(roh.nick) : '')
  if (LEVELS.includes(roh.unlocked as LevelId)) p.unlocked = roh.unlocked as LevelId
  for (const id of LEVELS) {
    const sterne = istObjekt(roh.stars) ? roh.stars[id] : undefined
    if (Array.isArray(sterne)) p.stars[id] = [sterne[0] === true, sterne[1] === true, sterne[2] === true]
    const best = istObjekt(roh.best) ? roh.best[id] : undefined
    // Das Tutorial hat keinen Bestwert.
    if (id > 0 && istObjekt(best) && istZahl(best.score) && istZahl(best.at))
      p.best[id] = { score: best.score, at: best.at }
  }
  return p
}

/** Prüft die Form Feld für Feld; was nicht passt, bekommt den Standardwert. */
function leseStand(roh: unknown): Save {
  const s = leer()
  if (!istObjekt(roh) || roh.version !== 1) return s
  if (typeof roh.sound === 'boolean') s.sound = roh.sound
  if (typeof roh.storySeen === 'boolean') s.storySeen = roh.storySeen
  const profile = new Map<string, Profil>()
  let aktiv: string | undefined
  for (const [i, eintrag] of (Array.isArray(roh.profile) ? roh.profile : []).entries()) {
    if (!istObjekt(eintrag)) continue
    const p = leseProfil(eintrag)
    const name = nickSchluessel(p.nick)
    if (!profile.has(name)) profile.set(name, p)
    if (i === roh.aktiv) aktiv = name
  }
  if (profile.size === 0) return s
  s.profile = [...profile.values()]
  s.aktiv = Math.max(
    0,
    [...profile.keys()].findIndex((name) => name === aktiv),
  )
  return s
}

/**
 * Der Stand vom Gerät. Andere Tabs schreiben auch, darum jedes Mal frisch; nur wer spielt, merkt sich
 * jeder Tab selbst, bis er neu lädt. Sonst bekäme ein Lauf den Namen, der inzwischen anderswo gewählt wurde.
 */
function lies(): Save {
  if (stand && ungesichert) return stand
  let text: string | null
  try {
    text = localStorage.getItem(SCHLUESSEL)
  } catch {
    return (stand ??= leer())
  }
  try {
    stand = leseStand(JSON.parse(text ?? 'null'))
  } catch {
    stand = leer()
  }
  if (spieler) {
    const { name, platz } = spieler
    const hier = stand.profile.findIndex((p) => nickSchluessel(p.nick) === name)
    if (hier >= 0) stand.aktiv = hier
    else if (platz < stand.profile.length) stand.aktiv = platz
  }
  merkeSpieler(stand)
  return stand
}

function merkeSpieler(s: Save): void {
  spieler = { name: nickSchluessel(s.profile[s.aktiv]?.nick ?? ''), platz: s.aktiv }
}

/** Bittet den Browser, den Spielstand nicht von selbst zu löschen. Kann er es nicht, bleibt alles wie bisher. */
async function erbitteDauer(): Promise<void> {
  if (erbeten) return
  erbeten = true
  try {
    await navigator.storage.persist()
  } catch {
    // fehlt oder abgelehnt
  }
}

export const storage = {
  /** Kopie des Stands; geändert wird nur über `update`. */
  get(): Save {
    return structuredClone(lies())
  },
  update(p: Partial<Save>): void {
    stand = structuredClone({ ...lies(), ...p })
    merkeSpieler(stand)
    try {
      localStorage.setItem(SCHLUESSEL, JSON.stringify(stand))
      ungesichert = false
    } catch {
      // Privater Modus oder Speicher voll: Der Fortschritt gilt für diese Sitzung.
      ungesichert = true
      return
    }
    if (p.profile?.some((profil) => Object.keys(profil.stars).length > 0)) void erbitteDauer()
  },
}
