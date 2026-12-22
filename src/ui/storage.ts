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

let stand: Save | undefined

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

function lade(): Save {
  try {
    return leseStand(JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null'))
  } catch {
    return leer()
  }
}

export const storage = {
  /** Kopie des Stands; geändert wird nur über `update`. */
  get(): Save {
    stand ??= lade()
    return structuredClone(stand)
  },
  update(p: Partial<Save>): void {
    stand = structuredClone({ ...this.get(), ...p })
    try {
      localStorage.setItem(SCHLUESSEL, JSON.stringify(stand))
    } catch {
      // Privater Modus oder Speicher voll: Der Fortschritt gilt für diese Sitzung.
    }
  },
}
