// Punktetexte bleiben unter der Anzeige oben, auch wenn Ronja ganz hoch springt.
export interface Textkasten {
  /** Mitte */
  x: number
  y: number
  width: number
  height: number
}

/**
 * Neue Höhen der Texte, keiner ragt über `grenze`. Wer dadurch auf einem anderen läge, rückt darunter;
 * alle übrigen bleiben, wo sie sind.
 */
export function haltUnter(texte: readonly Textkasten[], grenze: number): number[] {
  const hoehen = texte.map((t) => t.y)
  const gehalten: number[] = []
  const vonOben = texte.map((_, i) => i).sort((a, b) => texte[a]!.y - texte[b]!.y)
  for (const i of vonOben) {
    const t = texte[i]!
    let y = Math.max(t.y, grenze + t.height / 2)
    for (const k of gehalten) {
      const o = texte[k]!
      const abstand = (o.height + t.height) / 2
      if (Math.abs(o.x - t.x) < (o.width + t.width) / 2 && Math.abs(hoehen[k]! - y) < abstand)
        y = hoehen[k]! + abstand
    }
    if (y > t.y) gehalten.push(i)
    hoehen[i] = y
  }
  return hoehen
}
