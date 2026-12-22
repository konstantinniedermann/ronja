// Wo die Anzeige oben steht. Dazwischen liegt die Leiste für Hinweise: rechts von Ronja, die bei 30 % der Breite läuft.
import type { Ansicht } from './ansicht'

export interface Notch {
  oben: number
  rechts: number
  links: number
}
export interface HudMasse {
  /** Vergrösserung auf kleinen Bildschirmen */
  k: number
  /** Mitte der Anzeige */
  y: number
  /** linke Kante je Pille */
  pillen: [number, number, number]
  knopf: { x: number; y: number; r: number }
  leiste: { links: number; rechts: number; oben: number; hoehe: number }
  /** Fläche der drei Pillen */
  anzeige: { links: number; rechts: number; unten: number }
}

/** Breite der Pillen für Herzen, Knochen und Kissen */
export const PILLEN = [134, 130, 144] as const
/** Kleinste Tippfläche in CSS-Pixeln (Spec §9) plus Reserve */
const KNOPF_CSS = 52
const LUFT = 14

/** Alles in Weltpixeln ab Bildecke. */
export function hudMasse(a: Ansicht, notch: Notch): HudMasse {
  const k = Math.min(1.5, Math.max(1, 0.72 / a.css))
  const oben = notch.oben / a.css
  const y = oben + 12 + 24 * k
  const links = Math.max(a.rand, notch.links / a.css) + 14
  const [h, n, p] = PILLEN
  const pillen: HudMasse['pillen'] = [links, links + (h + 10) * k, links + (h + n + 20) * k]
  const d = Math.max(56, KNOPF_CSS / a.css)
  const rechts = a.breite - Math.max(a.rand, notch.rechts / a.css) - 12
  const knopf = { x: rechts - d / 2, y: Math.max(y, oben + 8 + d / 2), r: d / 2 }
  return {
    k,
    y,
    pillen,
    knopf,
    leiste: {
      links: pillen[2] + p * k + LUFT,
      rechts: knopf.x - knopf.r - LUFT,
      oben: oben + 8,
      hoehe: 72,
    },
    anzeige: { links, rechts: pillen[2] + p * k, unten: y + 24 * k },
  }
}

/** Halbe Breite und Höhe über den Füssen, in Weltpixeln. Ronjas Haarspitzen (100) dürfen streifen, sonst zuckt die Anzeige. */
const RONJA = { halb: 45, hoch: 92 }
const KISSEN = { halb: 26, hoch: 50 }
/** Weiter weg sammelt sie ein Kissen gerade nicht ein. */
const NAH = 260
interface Ort {
  x: number
  y: number
}

/** Steht Ronja oder ein Kissen in ihrer Nähe vor der Anzeige? Alle Orte in Weltpixeln ab Bildecke. */
export function vorAnzeige(
  { anzeige }: HudMasse,
  ronja: Ort,
  kissen: readonly Ort[],
  vergroessert = 1,
): boolean {
  const davor = ({ x, y }: Ort, m: typeof RONJA) =>
    x + m.halb * vergroessert > anzeige.links &&
    x - m.halb * vergroessert < anzeige.rechts &&
    y - m.hoch * vergroessert < anzeige.unten
  return davor(ronja, RONJA) || kissen.some((k) => Math.abs(k.x - ronja.x) < NAH && davor(k, KISSEN))
}
