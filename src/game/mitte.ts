// Mittlere Ebene aus mehreren Bildern nebeneinander.
import { EBENE_BREITE } from './ferne'

export interface Stueck {
  /** Nummer in der Bildfolge */
  nr: number
  /** linke Kante in Gerätepixeln */
  x: number
  breite: number
}

/**
 * Welche Bilder von der linken Bildkante an zu sehen sind. `links`: Verschiebung in Bildpixeln der Ebene,
 * `skala`: Gerätepixel je Bildpixel. Alle Kanten liegen auf ganzen Gerätepixeln, damit keine Fuge entsteht.
 */
export function stuecke(links: number, sicht: number, skala: number, bilder: number): Stueck[] {
  const breite = Math.round(EBENE_BREITE * skala)
  const versatz = Math.round((links * breite) / EBENE_BREITE)
  const liste: Stueck[] = []
  for (let k = Math.floor(versatz / breite); k * breite - versatz < sicht; k++)
    liste.push({ nr: ((k % bilder) + bilder) % bilder, x: k * breite - versatz, breite })
  return liste
}
