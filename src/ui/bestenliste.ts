// Bestenliste auf dem Gerät: Resultate eintragen, Rangliste und Spitznamen. Ohne DOM und Speicher.
import { alleKissen, computeScore, stars } from '../shared/score'
import { LETZTES_LEVEL, type LevelDef, type LevelId, type RunResult } from '../shared/types'
import type { Profil, Save } from './storage'

export const NICK_MIN = 2
export const NICK_MAX = 12
const PLAETZE = 10
/** Das Tutorial (0) zählt nicht. */
export const GEWERTET: readonly LevelId[] = [1, 2, 3, 4, 5]
const ERLAUBT = /^[\p{L}\p{M}\p{N} ._'’-]+$/u

export function neuesProfil(nick = ''): Profil {
  return { nick, unlocked: 0, stars: {}, best: {}, kissen: {}, kapitel: [], wertung: 2 }
}

export function saeubereNick(nick: string): string {
  return nick.normalize('NFC').trim()
}

/** Zwei Namen mit gleichem Schlüssel gelten als derselbe. */
export function nickSchluessel(nick: string): string {
  return saeubereNick(nick).replace(/ +/g, ' ').toUpperCase().toLowerCase()
}

export function pruefeNick(nick: string, s: Save): 'ok' | 'kurz' | 'lang' | 'vergeben' | 'zeichen' {
  const name = saeubereNick(nick)
  // Mehr als zwei Akzente übereinander sprengen die Zeile.
  if (name && (!ERLAUBT.test(name) || !/[\p{L}\p{N}]/u.test(name) || /\p{M}{3}/u.test(name.normalize('NFD'))))
    return 'zeichen'
  const laenge = [...new Intl.Segmenter('de').segment(name)].length
  if (laenge < NICK_MIN) return 'kurz'
  if (laenge > NICK_MAX) return 'lang'
  const schluessel = nickSchluessel(name)
  return s.profile.some((p) => nickSchluessel(p.nick) === schluessel) ? 'vergeben' : 'ok'
}

/**
 * Wählt den neuen Namen: Das namenlose Profil wird samt Fortschritt übernommen, sonst kommt ein
 * neues dazu. Vorher mit `pruefeNick` prüfen.
 */
export function benenne(s: Save, nick: string): Pick<Save, 'profile' | 'aktiv'> {
  const name = saeubereNick(nick)
  const namenlos = s.profile.findIndex((p) => p.nick === '')
  if (namenlos < 0) return { profile: [...s.profile, neuesProfil(name)], aktiv: s.profile.length }
  return {
    profile: s.profile.map((p, i) => (i === namenlos ? { ...p, nick: name } : p)),
    aktiv: namenlos,
  }
}

export function eintragen(
  p: Profil,
  r: RunResult,
  level: LevelDef,
  now: number,
): { profil: Profil; score: number; neuerBestwert: boolean } {
  const score = computeScore(r, level)
  const alt = p.best[r.level]
  const neuerBestwert = GEWERTET.includes(r.level) && (!alt || score > alt.score)
  const bisher = p.stars[r.level]
  const kissen = alleKissen(r, p.kissen[r.level])
  const jetzt = stars(r, kissen)
  const profil: Profil = {
    ...p,
    unlocked: Math.max(p.unlocked, Math.min(LETZTES_LEVEL, r.level + 1)) as LevelId,
    stars: {
      ...p.stars,
      [r.level]: [
        jetzt.ziel,
        jetzt.fehlerfrei || (bisher?.[1] ?? false),
        jetzt.kissen || (bisher?.[2] ?? false),
      ],
    },
    kissen: kissen.length > 0 ? { ...p.kissen, [r.level]: kissen } : p.kissen,
    best: neuerBestwert ? { ...p.best, [r.level]: { score, at: now } } : p.best,
  }
  return { profil, score, neuerBestwert }
}

/** Bei Gleichstand liegt vorn, wer den Stand früher erreicht hat. */
export function rangliste(
  s: Save,
  ansicht: LevelId | 'gesamt',
): { rang: number; nick: string; score: number; aktiv: boolean }[] {
  const levels = ansicht === 'gesamt' ? GEWERTET : GEWERTET.filter((id) => id === ansicht)
  return s.profile
    .flatMap((p, i) => {
      const werte = levels.flatMap((id) => p.best[id] ?? [])
      if (!p.nick || werte.length === 0) return []
      return {
        nick: p.nick,
        score: werte.reduce((summe, w) => summe + w.score, 0),
        at: Math.max(...werte.map((w) => w.at)),
        aktiv: i === s.aktiv,
      }
    })
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, PLAETZE)
    .map(({ nick, score, aktiv }, i) => ({ rang: i + 1, nick, score, aktiv }))
}

/** Sterne und Punkte aus allen gewerteten Levels, für den Schluss des Spiels */
export function bilanz(p: Profil): { sterne: { hat: number; von: number }; punkte: number } {
  return {
    sterne: {
      hat: GEWERTET.flatMap((id) => p.stars[id] ?? []).filter(Boolean).length,
      von: GEWERTET.length * 3,
    },
    punkte: GEWERTET.reduce<number>((summe, id) => summe + (p.best[id]?.score ?? 0), 0),
  }
}
