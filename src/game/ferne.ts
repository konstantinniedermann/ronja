// Ausschnitt der hintersten Ebene. Zeigt sie etwas Einmaliges, darf es nie zweimal im Bild stehen.
import type { WorldId } from '../shared/types'
import type { Ansicht } from './ansicht'

/** Masse jeder Ebene in Bildpixeln; waagrecht wiederholt sie sich. */
export const EBENE_BREITE = 2048
const EBENE_HOEHE = 1024

/** Was es in der Ferne nur einmal gibt: linke und rechte Kante in Bildpixeln der Ebene. */
const EINMALIG: Partial<Record<WorldId, { von: number; bis: number }>> = {
  garten: { von: 630, bis: 1460 }, // Haus
  dorf: { von: 503, bis: 797 }, // Kirche
}
/** Tempo der Ferne gegenüber der Kamera, mit etwas Einmaligem höchstens `RUHIG`. */
const TIEFE = 0.12
const RUHIG = 0.055
/** Abstand zur nächsten Wiederholung in Bildpixeln */
const LUFT = 8

/** Vergrösserung über die Bildhöhe hinaus: Die Ferne füllt die Breite, sonst stünde am Rand ihre Wiederholung. */
export const ferneZoom = (a: Ansicht): number =>
  Math.max(1, a.breite / ((EBENE_BREITE * a.hoehe) / EBENE_HOEHE))

/**
 * Linke Kante des Ausschnitts in Bildpixeln der Ebene, wenn die Kamera bei `kamX` steht.
 * Mit etwas Einmaligem beginnt er gleich nach dessen Wiederholung links und zieht nur so schnell, dass er am
 * Levelende noch vor der Wiederholung rechts steht: So kommt es im ganzen Level genau einmal vor.
 */
export function ferneLinks(welt: WorldId, kamX: number, a: Ansicht, breiteWelt: number): number {
  const skala = ferneSkala(a)
  const ding = EINMALIG[welt]
  if (!ding) return (kamX * TIEFE) / skala
  const ab = ding.bis - EBENE_BREITE + LUFT
  const raum = ding.von + EBENE_BREITE - LUFT - a.breite / skala - ab
  const weg = Math.max(1, breiteWelt - a.breite)
  return ab + kamX * Math.min(RUHIG / skala, raum / weg)
}
/** Weltpixel je Bildpixel der Ebene. */
export const ferneSkala = (a: Ansicht): number => (a.hoehe / EBENE_HOEHE) * ferneZoom(a)
