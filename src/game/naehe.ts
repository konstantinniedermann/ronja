// Fahrt der Kamera auf die Umarmung im Finale. Vergrössert wird das ganze Weltbild um einen festen Punkt.
export interface Naehe {
  /** Vergrösserung, 1 = ganzes Bild */
  k: number
  /** linke obere Ecke des Ausschnitts in Weltpixeln ab Bildecke */
  x: number
  y: number
}

export const FERN: Naehe = { k: 1, x: 0, y: 0 }
const NAH = 1.6
/** Erst sieht man die Geräte fliehen, dann fährt die Kamera heran. Sekunden seit dem Kontakt. */
const AB = 0.35
const DAUER = 0.95

/** Punkt, der beim Vergrössern stehen bleibt, damit `mitte` am Ende so mittig liegt, wie es ohne Bildrand geht. */
const fest = (mitte: number, laenge: number): number =>
  Math.min(laenge, Math.max(0, (mitte - laenge / (2 * NAH)) / (1 - 1 / NAH)))

/** `x`, `y`: Bildmitte am Ende, in Weltpixeln ab Bildecke. `ruhig`: Schnitt statt Fahrt. */
export function naehe(
  seit: number,
  x: number,
  y: number,
  bild: { breite: number; hoehe: number },
  ruhig: boolean,
): Naehe {
  const t = ruhig ? 1 : Math.min(1, Math.max(0, (seit - AB) / DAUER))
  if (seit < 0 || t === 0) return FERN
  const k = 1 + (NAH - 1) * t * t * (3 - 2 * t)
  const weg = 1 - 1 / k
  return { k, x: fest(x, bild.breite) * weg, y: fest(y, bild.hoehe) * weg }
}
