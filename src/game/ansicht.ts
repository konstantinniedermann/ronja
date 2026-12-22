// Wie viel Welt auf den Bildschirm passt und wie fein sie gezeichnet wird.
import { ROWS, TILE, VIEW_HEIGHT, VIEW_MAX_WIDTH, VIEW_MIN_WIDTH } from '../sim/constants'

/** Die Grafik hat 2 Bildpixel je Weltpixel, feiner zeichnen bringt nichts. */
const FEINSTE = 2
/** Ist das Bild höher als nötig, geht so viel davon unter den Boden, der Rest in den Himmel. */
const ANTEIL_UNTEN = 0.35

export interface Ansicht {
  /** sichtbare Welt in px */
  breite: number
  hoehe: number
  /** Unterkante des Bildes in Weltkoordinaten */
  unten: number
  /** auf sehr breiten Bildschirmen: Streifen links und rechts ausserhalb des Spielfelds */
  rand: number
  /** Bildpixel je Weltpixel */
  zoom: number
  /** CSS-Pixel je Weltpixel */
  css: number
}

export function berechneAnsicht(cssBreite: number, cssHoehe: number, dichte: number, stufe = 1): Ansicht {
  const seiten = Math.max(1, cssBreite) / Math.max(1, cssHoehe)
  const breite = Math.max(VIEW_MIN_WIDTH, VIEW_HEIGHT * seiten)
  const hoehe = breite / seiten
  const css = cssHoehe / hoehe
  return {
    breite,
    hoehe,
    unten: ROWS * TILE + (hoehe - VIEW_HEIGHT) * ANTEIL_UNTEN,
    rand: Math.max(0, (breite - VIEW_MAX_WIDTH) / 2),
    zoom: Math.min(css * dichte, FEINSTE) * stufe,
    css,
  }
}
