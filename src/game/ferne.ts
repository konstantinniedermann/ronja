// Ausschnitt der hintersten Ebene. Zeigt sie etwas Einmaliges, darf es nie zweimal im Bild stehen.
import type { WorldId } from '../shared/types'
import type { Ansicht } from './ansicht'

/** Masse jeder Ebene in Bildpixeln; waagrecht wiederholt sie sich. */
export const EBENE_BREITE = 2048
const EBENE_HOEHE = 1024

/**
 * Beginn (Anteil der Bildbreite) und Tempo, so gewählt, dass das Haus im Garten und die Kirche im Dorf über das
 * ganze Level höchstens einmal zu sehen sind.
 */
const FERNE: Partial<Record<WorldId, { ab: number; tiefe: number }>> = {
  garten: { ab: -0.25, tiefe: 0.055 },
  dorf: { ab: -0.6, tiefe: 0.045 },
}
const SONST = { ab: 0, tiefe: 0.12 }

/** Vergrösserung über die Bildhöhe hinaus: Die Ferne füllt die Breite, sonst stünde am Rand ihre Wiederholung. */
export const ferneZoom = (a: Ansicht): number =>
  Math.max(1, a.breite / ((EBENE_BREITE * a.hoehe) / EBENE_HOEHE))

/** Linke Kante des Ausschnitts in Bildpixeln der Ebene, wenn die Kamera bei `kamX` steht. */
export function ferneLinks(welt: WorldId, kamX: number, a: Ansicht): number {
  const { ab, tiefe } = FERNE[welt] ?? SONST
  return (kamX * tiefe) / ferneSkala(a) + ab * EBENE_BREITE
}
/** Weltpixel je Bildpixel der Ebene. */
export const ferneSkala = (a: Ansicht): number => (a.hoehe / EBENE_HOEHE) * ferneZoom(a)
