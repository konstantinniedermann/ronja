// Spielstand auf dem Gerät. Ist localStorage gesperrt oder voll, gilt der Stand im RAM.
import type { LevelId } from '../shared/types'
import { GEWERTET, neuesProfil, nickSchluessel, saeubereNick } from './bestenliste'

export type Bestwerte = Partial<Record<LevelId, { score: number; at: number }>>
export interface Profil {
  nick: string
  unlocked: LevelId
  stars: Partial<Record<LevelId, [boolean, boolean, boolean]>>
  best: Bestwerte
  /** Nummern der je gefundenen Kissen, 0 bis 2 von links */
  kissen: Partial<Record<LevelId, number[]>>
  /** Levels, deren Kapitelbild schon zu sehen war */
  kapitel: LevelId[]
  /** Fassung der Levels, für die `best` gilt. Fehlt sie, stammt der Stand aus der ersten. */
  wertung: 2
  /** Bestwerte der ersten Fassung. Sie bleiben nur aufbewahrt. */
  bestAlt?: Bestwerte
}
export interface Save {
  version: 1
  profile: Profil[]
  aktiv: number
  musik: boolean
  geraeusche: boolean
  storySeen: boolean
}

const SCHLUESSEL = 'ronja'
const LEVELS: readonly LevelId[] = [0, 1, 2, 3, 4, 5]
const KISSEN: readonly number[] = [0, 1, 2]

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
  return { version: 1, profile: [neuesProfil()], aktiv: 0, musik: true, geraeusche: true, storySeen: false }
}

function leseBestwerte(roh: unknown): Bestwerte {
  const werte: Bestwerte = {}
  if (!istObjekt(roh)) return werte
  for (const id of GEWERTET) {
    const w = roh[id]
    if (istObjekt(w) && istZahl(w.score) && istZahl(w.at)) werte[id] = { score: w.score, at: w.at }
  }
  return werte
}

/**
 * Ohne `wertung` hat die erste Fassung geschrieben: vor dem Ausbau oder in einem Tab, der noch offen ist.
 * Sie streicht beim Speichern alle neuen Felder; was dieser Tab davon noch weiss (`gemerkt`), gilt weiter.
 */
function leseProfil(roh: Felder, gemerkt?: Profil): Profil {
  const p = neuesProfil(typeof roh.nick === 'string' ? saeubereNick(roh.nick) : '')
  const neu = roh.wertung === p.wertung
  const vorher = neu ? undefined : gemerkt
  if (LEVELS.includes(roh.unlocked as LevelId)) p.unlocked = roh.unlocked as LevelId
  for (const id of LEVELS) {
    const sterne = istObjekt(roh.stars) ? roh.stars[id] : undefined
    if (Array.isArray(sterne)) p.stars[id] = [sterne[0] === true, sterne[1] === true, sterne[2] === true]
    const liste = istObjekt(roh.kissen) ? roh.kissen[id] : undefined
    const kissen = KISSEN.filter(
      (nr) =>
        // Den Stern gab es früher ohne Nummern: Wer ihn hat, hat alle drei.
        p.stars[id]?.[2] || (Array.isArray(liste) && liste.includes(nr)) || vorher?.kissen[id]?.includes(nr),
    )
    if (kissen.length > 0) p.kissen[id] = kissen
  }
  const best = leseBestwerte(roh.best)
  const bestAlt = neu ? leseBestwerte(roh.bestAlt) : (vorher?.bestAlt ?? best)
  p.best = neu ? best : (vorher?.best ?? {})
  if (Object.keys(bestAlt).length > 0) p.bestAlt = bestAlt
  const kapitel = Array.isArray(roh.kapitel) ? roh.kapitel : (vorher?.kapitel ?? [])
  p.kapitel = GEWERTET.filter((id) => kapitel.includes(id))
  return p
}

/** Dasselbe Profil im gemerkten Stand; das namenlose kann inzwischen anderswo einen Namen bekommen haben. */
function findeProfil(s: Save | undefined, nick: unknown, platz: number): Profil | undefined {
  const name = nickSchluessel(typeof nick === 'string' ? nick : '')
  const dort = s?.profile[platz]
  return s?.profile.find((p) => nickSchluessel(p.nick) === name) ?? (dort?.nick === '' ? dort : undefined)
}

/** Prüft die Form Feld für Feld; was nicht passt, bekommt den Standardwert. */
function leseStand(roh: unknown, gemerkt?: Save): Save {
  const s = leer()
  if (!istObjekt(roh) || roh.version !== 1) return s
  // Früher gab es nur einen Schalter für beides.
  for (const ton of ['musik', 'geraeusche'] as const)
    s[ton] = [roh[ton], roh.sound].find((w) => typeof w === 'boolean') ?? true
  if (typeof roh.storySeen === 'boolean') s.storySeen = roh.storySeen
  const profile = new Map<string, Profil>()
  let aktiv: string | undefined
  for (const [i, eintrag] of (Array.isArray(roh.profile) ? roh.profile : []).entries()) {
    if (!istObjekt(eintrag)) continue
    const p = leseProfil(eintrag, findeProfil(gemerkt, eintrag.nick, i))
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
    stand = leseStand(JSON.parse(text ?? 'null'), stand)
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
      // `sound` ist nur für noch offene Tabs der ersten Fassung: Sonst schalteten sie den Ton wieder ein.
      const sound = stand.musik || stand.geraeusche
      localStorage.setItem(SCHLUESSEL, JSON.stringify({ ...stand, sound }))
      ungesichert = false
    } catch {
      // Privater Modus oder Speicher voll: Der Fortschritt gilt für diese Sitzung.
      ungesichert = true
      return
    }
    if (p.profile?.some((profil) => Object.keys(profil.stars).length > 0)) void erbitteDauer()
  },
}
